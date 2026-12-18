<?php

namespace App\Features\Todos\Projects;

use App\Http\Controllers\Controller;
use App\Models\TodoList;
use App\Models\TodoProject;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TodoProjectController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'color' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'workspace_id' => [
                'required',
                Rule::exists('todo_workspaces', 'id')->where('user_id', $request->user()->user_id),
            ],
        ]);

        $project = TodoProject::create([
            'user_id' => $request->user()->user_id,
            'workspace_id' => $validated['workspace_id'],
            'name' => $validated['name'],
            'color' => $validated['color'] ?? '#6366f1',
        ]);

        TodoList::ensureSystemLists($request->user(), $project);

        return response()->json([
            'success' => true,
            'project' => $project,
        ]);
    }

    public function update(Request $request, TodoProject $project): JsonResponse
    {
        abort_unless($project->user_id === $request->user()->user_id, 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'color' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'workspace_id' => [
                'nullable',
                Rule::exists('todo_workspaces', 'id')->where('user_id', $request->user()->user_id),
            ],
        ]);

        $validated['color'] ??= $project->color;
        if (empty($validated['workspace_id'])) {
            unset($validated['workspace_id']);
        }

        $project->update($validated);

        return response()->json([
            'success' => true,
            'project' => $project->fresh()->load('workspace'),
        ]);
    }

    public function destroy(Request $request, TodoProject $project): JsonResponse
    {
        abort_unless($project->user_id === $request->user()->user_id, 403);
        abort_if($project->todos()->exists(), 422, "Delete this project's cards before deleting the project.");
        $project->delete();

        return response()->json(['success' => true]);
    }
}
