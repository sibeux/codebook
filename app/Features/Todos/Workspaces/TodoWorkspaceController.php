<?php

namespace App\Features\Todos\Workspaces;

use App\Http\Controllers\Controller;
use App\Models\TodoWorkspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TodoWorkspaceController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
        ]);

        $workspace = TodoWorkspace::create([
            'user_id' => $request->user()->user_id,
            'name' => $validated['name'],
        ]);

        return response()->json(['success' => true, 'workspace' => $workspace]);
    }

    public function update(Request $request, TodoWorkspace $workspace): JsonResponse
    {
        abort_unless($workspace->user_id === $request->user()->user_id, 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
        ]);

        $workspace->update($validated);

        return response()->json(['success' => true, 'workspace' => $workspace->fresh()]);
    }

    public function destroy(Request $request, TodoWorkspace $workspace): JsonResponse
    {
        abort_unless($workspace->user_id === $request->user()->user_id, 403);

        DB::transaction(function () use ($workspace): void {
            $lockedWorkspace = TodoWorkspace::query()
                ->lockForUpdate()
                ->findOrFail($workspace->getKey());

            abort_if($lockedWorkspace->is_default, 422, 'The default workspace cannot be deleted.');
            abort_if(
                $lockedWorkspace->projects()->exists(),
                422,
                'Move or delete every project in this workspace before deleting it.',
            );

            $lockedWorkspace->delete();
        });

        return response()->json(['success' => true]);
    }
}
