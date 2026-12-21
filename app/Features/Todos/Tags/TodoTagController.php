<?php

namespace App\Features\Todos\Tags;

use App\Http\Controllers\Controller;
use App\Models\TodoTag;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TodoTagController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $userId = $request->user()->user_id;

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:40',
                Rule::unique('todo_tags', 'name')->where('user_id', $userId),
            ],
            'color' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
        ]);

        $tag = TodoTag::create([
            'user_id' => $userId,
            'name' => trim($validated['name']),
            'color' => $validated['color'] ?? '#6366f1',
        ]);

        return response()->json([
            'success' => true,
            'tag' => $tag,
        ]);
    }

    public function update(Request $request, TodoTag $todoTag): JsonResponse
    {
        $userId = $request->user()->user_id;
        abort_unless($todoTag->user_id === $userId, 403);

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:40',
                Rule::unique('todo_tags', 'name')
                    ->where('user_id', $userId)
                    ->ignore($todoTag->id),
            ],
            'color' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
        ]);

        $todoTag->update([
            'name' => trim($validated['name']),
            'color' => $validated['color'] ?? $todoTag->color,
        ]);

        return response()->json([
            'success' => true,
            'tag' => $todoTag->fresh(),
        ]);
    }

    public function destroy(Request $request, TodoTag $todoTag): JsonResponse
    {
        abort_unless($todoTag->user_id === $request->user()->user_id, 403);

        $todoTag->delete();

        return response()->json(['success' => true]);
    }
}
