<?php

namespace App\Features\Todos\Tasks;

use App\Http\Controllers\Controller;
use App\Models\Todo;
use App\Models\TodoList;
use App\Models\TodoProject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TodoTaskController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'todo_project_id' => [
                'required',
                Rule::exists('todo_projects', 'id')->where('user_id', $request->user()->user_id),
            ],
            'priority' => ['nullable', 'in:low,medium,high,urgent'],
            'description' => ['nullable', 'string'],
            'status' => ['sometimes', 'in:todo,in_progress,blocked,done'],
            'todo_list_id' => [
                'required',
                Rule::exists('todo_lists', 'id')
                    ->where('todo_project_id', $request->input('todo_project_id'))
                    ->whereNull('deleted_at'),
            ],
            'tag_ids' => ['sometimes', 'array'],
            'tag_ids.*' => [
                'integer',
                Rule::exists('todo_tags', 'id')->where('user_id', $request->user()->user_id),
            ],
        ]);

        $project = TodoProject::where('user_id', $request->user()->user_id)->findOrFail($validated['todo_project_id']);
        TodoList::ensureSystemLists($request->user(), $project);
        $todoList = TodoList::findOrFail($validated['todo_list_id']);
        $status = $validated['status'] ?? $todoList?->system_status ?? 'todo';

        $position = (int) Todo::where('user_id', $request->user()->user_id)
            ->where('todo_project_id', $project->id)
            ->where('todo_list_id', $todoList->id)
            ->max('position') + 1;

        $todo = Todo::create([
            'user_id' => $request->user()->user_id,
            'todo_project_id' => $project->id,
            'title' => $validated['title'],
            'priority' => $validated['priority'] ?? 'medium',
            'description' => $validated['description'] ?? null,
            'status' => $status,
            'todo_list_id' => $todoList->id,
            'position' => $position,
        ]);

        if (! empty($validated['tag_ids'])) {
            $todo->tags()->sync($validated['tag_ids']);
        }

        $todo->load(['project', 'todoList', 'tags', 'items']);

        return response()->json([
            'success' => true,
            'todo' => $todo,
        ]);
    }

    public function show(Request $request, Todo $todo): RedirectResponse
    {
        abort_unless($todo->user_id === $request->user()->user_id, 403);

        return redirect()->route('todos.index', array_merge(
            [
                'workspace_id' => $todo->project->workspace_id,
                'project_id' => $todo->todo_project_id,
            ],
            $request->only(['status']),
            ['active' => $todo->id],
        ));
    }

    public function update(Request $request, Todo $todo): JsonResponse
    {
        abort_unless($todo->user_id === $request->user()->user_id, 403);

        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:255'],
            'status' => ['sometimes', 'required', 'in:todo,in_progress,blocked,done'],
            'priority' => ['sometimes', 'required', 'in:low,medium,high,urgent'],
            'is_pinned' => ['sometimes', 'boolean'],
            'todo_project_id' => [
                'sometimes',
                'required',
                Rule::exists('todo_projects', 'id')->where('user_id', $request->user()->user_id),
            ],
            'description' => ['sometimes', 'nullable', 'string'],
            'todo_list_id' => [
                'sometimes',
                'required',
                Rule::exists('todo_lists', 'id')
                    ->where('todo_project_id', $request->input('todo_project_id', $todo->todo_project_id))
                    ->whereNull('deleted_at'),
            ],
            'tag_ids' => ['sometimes', 'array'],
            'tag_ids.*' => [
                'integer',
                Rule::exists('todo_tags', 'id')->where('user_id', $request->user()->user_id),
            ],
        ]);

        $nextProjectId = $validated['todo_project_id'] ?? $todo->todo_project_id;
        $project = TodoProject::where('user_id', $request->user()->user_id)->findOrFail($nextProjectId);
        TodoList::ensureSystemLists($request->user(), $project);

        if (array_key_exists('todo_project_id', $validated) && (int) $nextProjectId !== $todo->todo_project_id) {
            $targetListId = TodoList::where('todo_project_id', $project->id)
                ->where('system_status', $validated['status'] ?? $todo->status)
                ->whereNull('deleted_at')
                ->value('id') ?? TodoList::where('todo_project_id', $project->id)
                ->whereNull('deleted_at')
                ->orderBy('position')
                ->value('id');
            abort_if($targetListId === null, 422, 'Create a list in the target project before moving this card.');
            $validated['todo_list_id'] = $targetListId;
        }

        $nextTodoListId = $validated['todo_list_id'] ?? $todo->todo_list_id;
        $todoListChanged = array_key_exists('todo_list_id', $validated)
            && (int) $nextTodoListId !== $todo->todo_list_id;

        if ($todoListChanged) {
            $validated['position'] = (int) Todo::where('user_id', $request->user()->user_id)
                ->where('todo_project_id', $project->id)
                ->where('todo_list_id', $nextTodoListId)
                ->max('position') + 1;
        }

        $tagIds = array_key_exists('tag_ids', $validated) ? $validated['tag_ids'] : null;
        unset($validated['tag_ids']);

        $todo->update($validated);

        if ($tagIds !== null) {
            $todo->tags()->sync($tagIds);
        }

        $todo->load(['project', 'todoList', 'tags', 'items']);

        return response()->json([
            'success' => true,
            'todo' => $todo,
        ]);
    }

    public function destroy(Request $request, Todo $todo): JsonResponse
    {
        abort_unless($todo->user_id === $request->user()->user_id, 403);
        $todo->delete();

        return response()->json(['success' => true]);
    }
}
