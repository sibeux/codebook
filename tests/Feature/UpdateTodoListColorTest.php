<?php

namespace Tests\Feature;

use App\Models\TodoList;
use App\Models\TodoProject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UpdateTodoListColorTest extends TestCase
{
    use RefreshDatabase;

    private function makeUser(string $email = 'dev@sibeux.my.id'): User
    {
        return User::create([
            'email' => $email,
            'name' => 'Dev User',
            'password' => bcrypt('password'),
            'role' => 'user',
        ]);
    }

    public function test_user_can_update_list_color_without_changing_name(): void
    {
        $user = $this->makeUser();
        $project = TodoProject::create([
            'user_id' => $user->user_id,
            'name' => 'Color Project',
        ]);
        TodoList::ensureSystemLists($user, $project);
        $list = TodoList::where('todo_project_id', $project->id)
            ->where('system_status', 'todo')
            ->firstOrFail();

        $this->actingAs($user)
            ->putJson(route('todos.lists.update', $list), [
                'color' => '#ec4899',
            ])
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('list.name', $list->name)
            ->assertJsonPath('list.color', '#ec4899');

        $this->assertDatabaseHas('todo_lists', [
            'id' => $list->id,
            'name' => $list->name,
            'color' => '#ec4899',
        ]);
    }

    public function test_user_can_update_list_name_and_color_together(): void
    {
        $user = $this->makeUser();
        $project = TodoProject::create([
            'user_id' => $user->user_id,
            'name' => 'Rename And Color Project',
        ]);
        TodoList::ensureSystemLists($user, $project);
        $list = TodoList::where('todo_project_id', $project->id)
            ->where('system_status', 'todo')
            ->firstOrFail();

        $this->actingAs($user)
            ->putJson(route('todos.lists.update', $list), [
                'name' => 'Backlog',
                'color' => '#06b6d4',
            ])
            ->assertOk()
            ->assertJsonPath('list.name', 'Backlog')
            ->assertJsonPath('list.color', '#06b6d4');

        $this->assertDatabaseHas('todo_lists', [
            'id' => $list->id,
            'name' => 'Backlog',
            'color' => '#06b6d4',
        ]);
    }

    public function test_update_list_rejects_invalid_color_and_empty_payload(): void
    {
        $user = $this->makeUser();
        $project = TodoProject::create([
            'user_id' => $user->user_id,
            'name' => 'Validation Project',
        ]);
        TodoList::ensureSystemLists($user, $project);
        $list = TodoList::where('todo_project_id', $project->id)
            ->where('system_status', 'todo')
            ->firstOrFail();

        $this->actingAs($user)
            ->putJson(route('todos.lists.update', $list), [
                'color' => 'red',
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['color']);

        $this->actingAs($user)
            ->putJson(route('todos.lists.update', $list), [])
            ->assertUnprocessable();
    }

    public function test_another_user_cannot_update_list_color(): void
    {
        $owner = $this->makeUser('owner@sibeux.my.id');
        $other = $this->makeUser('other@sibeux.my.id');
        $project = TodoProject::create([
            'user_id' => $owner->user_id,
            'name' => 'Owner Color Project',
        ]);
        TodoList::ensureSystemLists($owner, $project);
        $list = TodoList::where('todo_project_id', $project->id)
            ->where('system_status', 'todo')
            ->firstOrFail();

        $this->actingAs($other)
            ->putJson(route('todos.lists.update', $list), [
                'color' => '#10b981',
            ])
            ->assertForbidden();
    }

    public function test_board_renders_edit_list_color_controls(): void
    {
        $user = $this->makeUser();
        $project = TodoProject::create([
            'user_id' => $user->user_id,
            'name' => 'Color UI Project',
        ]);
        TodoList::ensureSystemLists($user, $project);
        $list = TodoList::where('todo_project_id', $project->id)
            ->where('system_status', 'todo')
            ->firstOrFail();

        $response = $this->actingAs($user)->get(route('todos.index', [
            'workspace_id' => $project->workspace_id,
            'project_id' => $project->id,
        ]));

        $response->assertOk();
        $response->assertSee('data-color="'.$list->color.'"', false);
        $response->assertSee('openEditListModal(', false);
        $response->assertSee('Edit list / color');
    }
}
