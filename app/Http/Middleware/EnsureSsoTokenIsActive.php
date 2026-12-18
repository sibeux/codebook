<?php

namespace App\Http\Middleware;

use App\Services\CybeatSsoService;
use Closure;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

class EnsureSsoTokenIsActive
{
    public function __construct(private CybeatSsoService $ssoService) {}

    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $accessToken = $request->session()->get('sso_access_token');

        if (is_string($accessToken) && $this->hasExpiredJwt($accessToken)) {
            $refreshToken = $request->session()->get('sso_refresh_token');
            $userIdentifier = (string) ($request->user()?->getAuthIdentifier() ?? $request->session()->getId());
            $refreshResult = is_string($refreshToken) && $refreshToken !== ''
                ? $this->refreshWithLock($userIdentifier, $refreshToken)
                : ['success' => false, 'retryable' => false];

            if ($refreshResult['success']) {
                $request->session()->put([
                    'sso_access_token' => $refreshResult['access_token'],
                    'sso_refresh_token' => $refreshResult['refresh_token'],
                ]);

                return $next($request);
            }

            if ($refreshResult['retryable']) {
                return $next($request);
            }

            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->route('login');
        }

        return $next($request);
    }

    /**
     * Refresh the SSO token pair under a per-token lock so concurrent requests
     * sharing an expired token do not trigger duplicate refresh calls.
     *
     * @return array{success: bool, access_token?: string|null, refresh_token?: string|null, retryable?: bool}
     */
    private function refreshWithLock(string $userIdentifier, string $refreshToken): array
    {
        $tokenHash = hash('sha256', $userIdentifier.'|'.$refreshToken);
        $lockKey = 'sso_refresh_lock:'.$tokenHash;
        $cacheKey = 'sso_refreshed_tokens:'.$tokenHash;

        try {
            return Cache::lock($lockKey, 15)->block(10, function () use ($cacheKey, $refreshToken): array {
                $cachedTokens = $this->readCachedTokens($cacheKey);

                if ($cachedTokens !== null) {
                    return [
                        'success' => true,
                        'access_token' => $cachedTokens['access_token'],
                        'refresh_token' => $cachedTokens['refresh_token'],
                    ];
                }

                $refreshResult = $this->ssoService->refresh($refreshToken);

                if ($refreshResult['success']) {
                    Cache::put(
                        $cacheKey,
                        Crypt::encrypt([
                            'access_token' => $refreshResult['access_token'],
                            'refresh_token' => $refreshResult['refresh_token'],
                        ]),
                        now()->addSeconds(30)
                    );
                }

                return $refreshResult;
            });
        } catch (LockTimeoutException) {
            Log::warning('Timed out waiting for SSO token refresh lock.');

            return [
                'success' => false,
                'retryable' => true,
            ];
        }
    }

    /**
     * @return array{access_token: string, refresh_token: string}|null
     */
    private function readCachedTokens(string $cacheKey): ?array
    {
        $encrypted = Cache::get($cacheKey);

        if (! is_string($encrypted)) {
            return null;
        }

        try {
            $decoded = Crypt::decrypt($encrypted);
        } catch (DecryptException) {
            return null;
        }

        if (
            ! is_array($decoded)
            || ! is_string($decoded['access_token'] ?? null)
            || ! is_string($decoded['refresh_token'] ?? null)
        ) {
            return null;
        }

        return [
            'access_token' => $decoded['access_token'],
            'refresh_token' => $decoded['refresh_token'],
        ];
    }

    private function hasExpiredJwt(string $accessToken): bool
    {
        $parts = explode('.', $accessToken);

        if (count($parts) !== 3) {
            return false;
        }

        $payload = base64_decode(strtr($parts[1], '-_', '+/'), true);
        $claims = $payload === false ? null : json_decode($payload, true);

        if (! is_array($claims)) {
            return true;
        }

        return isset($claims['exp']) && is_numeric($claims['exp']) && (int) $claims['exp'] <= time();
    }
}
