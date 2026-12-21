<?php

namespace App\Features\Todos\Board;

use App\Http\Controllers\Controller;
use App\Models\Todo;
use App\Models\TodoList;
use App\Models\TodoProject;
use App\Models\TodoTag;
use App\Models\TodoWorkspace;
use Illuminate\Http\Request;
use Illuminate\View\View;

class ShowTodoBoardController extends Controller
{
    public function __invoke(Request $request): View
    {
        $user = $request->user();
        $workspaces = TodoWorkspace::where('user_id', $user->user_id)
            ->with(['projects' => function ($query): void {
                $query->withCount([
                    'todos as pending_count' => function ($todoQuery): void {
                        $todoQuery->where('status', '!=', 'done');
                    },
                ])->withCount('todos')->orderBy('name');
            }])
            ->orderByDesc('is_default')
            ->orderBy('name')
            ->get();

        $defaultWorkspace = $workspaces->firstWhere('is_default', true);

        if (! $defaultWorkspace) {
            $defaultWorkspace = TodoWorkspace::create([
                'user_id' => $user->user_id,
                'name' => 'Personal',
                'is_default' => true,
            ]);
            $defaultWorkspace->setRelation('projects', collect());
            $workspaces->prepend($defaultWorkspace);
        }

        $currentWorkspace = $workspaces->firstWhere('id', $request->integer('workspace_id')) ?? $defaultWorkspace;
        $currentProject = null;

        if ($request->filled('project_id')) {
            $currentProject = TodoProject::where('user_id', $user->user_id)
                ->withCount([
                    'todos as pending_count' => function ($query): void {
                        $query->where('status', '!=', 'done');
                    },
                ])
                ->find($request->integer('project_id'));

            if ($currentProject) {
                $currentWorkspace = $workspaces->firstWhere('id', $currentProject->workspace_id) ?? $currentWorkspace;
            }
        }

        $projects = $currentWorkspace->projects;
        $currentProject = $projects->firstWhere('id', $currentProject?->id);
        $todoLists = collect();

        if ($currentProject) {
            TodoList::ensureSystemLists($user, $currentProject);
            $todoLists = TodoList::where('user_id', $user->user_id)
                ->where('todo_project_id', $currentProject->id)
                ->orderBy('position')
                ->orderBy('id')
                ->get();
        }

        $tags = TodoTag::where('user_id', $user->user_id)
            ->orderBy('name')
            ->get();

        $query = Todo::where('user_id', $user->user_id)
            ->with(['project', 'todoList', 'tags', 'items' => function ($q): void {
                $q->latest();
            }]);

        $currentProjectId = $request->integer('project_id');
        $currentProject = $projects->firstWhere('id', $currentProjectId);

        if ($currentProject) {
            $query->where('todo_project_id', $currentProject->id);
        } else {
            $query->whereRaw('1 = 0');
        }

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        $todos = $query->orderByDesc('is_pinned')
            ->orderBy('position')
            ->orderByRaw("CASE WHEN status = 'done' THEN 2 ELSE 1 END")
            ->latest()
            ->get();
        $activeTodo = $currentProject
            ? $todos->firstWhere('id', $request->integer('active'))
            : null;

        return view('todos.index', [
            'workspaces' => $workspaces,
            'currentWorkspace' => $currentWorkspace,
            'currentWorkspaceId' => $currentWorkspace->id,
            'projects' => $projects,
            'todoLists' => $todoLists,
            'tags' => $tags,
            'todos' => $todos,
            'activeTodo' => $activeTodo,
            'currentProjectId' => $currentProject?->id,
            'currentProject' => $currentProject,
            'detailOnly' => false,
        ]);
    }
}
