<?php

namespace App\Features\Todos\Lists;

use App\Http\Controllers\Controller;
use App\Models\Todo;
use App\Models\TodoList;
use App\Models\TodoProject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TodoListController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'color' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'todo_project_id' => [
                'required',
                Rule::exists('todo_projects', 'id')->where('user_id', $request->user()->user_id),
            ],
        ]);

        $userId = $request->user()->user_id;
        $project = TodoProject::where('user_id', $userId)->findOrFail($validated['todo_project_id']);
        TodoList::ensureSystemLists($request->user(), $project);
        $position = (int) TodoList::where('todo_project_id', $project->id)->max('position') + 1;

        $todoList = TodoList::create([
            'user_id' => $userId,
            'todo_project_id' => $project->id,
            'name' => $validated['name'],
            'color' => $validated['color'] ?? '#6366f1',
            'position' => $position,
        ]);

        return response()->json(['success' => true, 'list' => $todoList]);
    }

    public function update(Request $request, TodoList $todoList): JsonResponse
    {
        abort_unless(
            $todoList->user_id === $request->user()->user_id
                && $todoList->project()->where('user_id', $request->user()->user_id)->exists(),
            403,
        );

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:80'],
            'color' => ['sometimes', 'required', 'regex:/^#[0-9A-Fa-f]{6}$/'],
        ]);

        if (empty($validated)) {
            return response()->json([
                'message' => 'Provide a list name or color to update.',
            ], 422);
        }

        $todoList->update($validated);

        return response()->json(['success' => true, 'list' => $todoList->fresh()]);
    }

    public function destroy(Request $request, TodoList $todoList): JsonResponse
    {
        abort_unless(
            $todoList->user_id === $request->user()->user_id
                && $todoList->project()->where('user_id', $request->user()->user_id)->exists(),
            403,
        );

        DB::transaction(function () use ($todoList): void {
            abort_if(
                Todo::where('todo_list_id', $todoList->id)->exists(),
                422,
                'Move or delete every card in this list before deleting it.',
            );

            $todoList->delete();
        });

        return response()->json(['success' => true]);
    }
}
