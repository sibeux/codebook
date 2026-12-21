<?php

namespace App\Features\Todos\Lists;

use App\Http\Controllers\Controller;
use App\Models\TodoList;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ReorderTodoListsController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $userId = $request->user()->user_id;

        $validated = $request->validate([
            'project_id' => [
                'required',
                Rule::exists('todo_projects', 'id')->where('user_id', $userId),
            ],
            'list_ids' => ['required', 'array', 'min:1'],
            'list_ids.*' => ['required', 'integer', 'distinct'],
        ]);

        $projectId = (int) $validated['project_id'];
        $orderedListIds = array_map('intval', $validated['list_ids']);

        $expectedListIds = TodoList::where('user_id', $userId)
            ->where('todo_project_id', $projectId)
            ->orderBy('position')
            ->orderBy('id')
            ->pluck('id')
            ->map(fn ($id): int => (int) $id)
            ->all();

        $sortedExpected = $expectedListIds;
        $sortedSubmitted = $orderedListIds;
        sort($sortedExpected);
        sort($sortedSubmitted);

        if ($sortedExpected !== $sortedSubmitted) {
            return response()->json([
                'message' => 'The order must include every list in this project.',
            ], 422);
        }

        DB::transaction(function () use ($orderedListIds, $projectId, $userId): void {
            foreach ($orderedListIds as $position => $listId) {
                TodoList::where('user_id', $userId)
                    ->where('todo_project_id', $projectId)
                    ->whereKey($listId)
                    ->update(['position' => $position]);
            }
        });

        return response()->json(['success' => true]);
    }
}
