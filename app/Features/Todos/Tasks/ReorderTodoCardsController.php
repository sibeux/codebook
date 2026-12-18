<?php

namespace App\Features\Todos\Tasks;

use App\Http\Controllers\Controller;
use App\Models\Todo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class ReorderTodoCardsController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'todo_ids' => ['required', 'array', 'min:1'],
            'todo_ids.*' => ['required', 'integer', 'distinct'],
            'todo_list_id' => [
                'present',
                'required',
                Rule::exists('todo_lists', 'id')
                    ->where('todo_project_id', $request->input('project_id'))
                    ->whereNull('deleted_at'),
            ],
            'project_id' => [
                'required',
                Rule::exists('todo_projects', 'id')->where('user_id', $request->user()->user_id),
            ],
            'status' => ['nullable', 'in:todo,in_progress,blocked,done'],
        ]);

        $orderedTodoIds = array_map('intval', $validated['todo_ids']);
        $listTodosQuery = Todo::where('user_id', $request->user()->user_id);

        if ($validated['todo_list_id'] === null) {
            $listTodosQuery->whereNull('todo_list_id');
        } else {
            $listTodosQuery->where('todo_list_id', $validated['todo_list_id']);
        }

        $listTodosQuery->where('todo_project_id', $validated['project_id']);

        $listTodos = $listTodosQuery->orderBy('position')
            ->orderByRaw("CASE WHEN status = 'done' THEN 2 ELSE 1 END")
            ->latest()
            ->get(['id', 'todo_project_id', 'status']);

        $visibleTodoIds = $listTodos
            ->filter(function (Todo $listTodo) use ($validated): bool {
                if (isset($validated['project_id']) && (int) $listTodo->todo_project_id !== (int) $validated['project_id']) {
                    return false;
                }

                return ! isset($validated['status']) || $listTodo->status === $validated['status'];
            })
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $expectedTodoIds = $visibleTodoIds;
        $submittedTodoIds = $orderedTodoIds;
        sort($expectedTodoIds);
        sort($submittedTodoIds);

        if ($expectedTodoIds !== $submittedTodoIds) {
            return response()->json([
                'message' => 'The order must include every visible card in this list.',
            ], 422);
        }

        $visibleTodoIdSet = array_fill_keys($visibleTodoIds, true);
        $orderedVisibleIndex = 0;
        $completeTodoOrder = $listTodos->map(function (Todo $listTodo) use ($orderedTodoIds, $visibleTodoIdSet, &$orderedVisibleIndex): int {
            if (isset($visibleTodoIdSet[$listTodo->id])) {
                return $orderedTodoIds[$orderedVisibleIndex++];
            }

            return (int) $listTodo->id;
        })->all();

        DB::transaction(function () use ($completeTodoOrder, $request, $validated): void {
            foreach ($completeTodoOrder as $position => $todoId) {
                $todoQuery = Todo::where('user_id', $request->user()->user_id)->whereKey($todoId);

                if ($validated['todo_list_id'] === null) {
                    $todoQuery->whereNull('todo_list_id');
                } else {
                    $todoQuery->where('todo_list_id', $validated['todo_list_id']);
                }

                $todoQuery->where('todo_project_id', $validated['project_id']);
                $todoQuery->update(['position' => $position]);
            }
        });

        return response()->json(['success' => true]);
    }
}
