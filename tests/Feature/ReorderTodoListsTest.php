<?php

namespace Tests\Feature;

use App\Models\TodoList;
use App\Models\TodoProject;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReorderTodoListsTest extends TestCase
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

    public function test_user_can_reorder_lists_within_a_project(): void
    {
        $user = $this->makeUser();
        $project = TodoProject::create([
            'user_id' => $user->user_id,
            'name' => 'Reorder Lists Project',
        ]);
        TodoList::ensureSystemLists($user, $project);

        $lists = TodoList::where('user_id', $user->user_id)
            ->where('todo_project_id', $project->id)
            ->orderBy('position')
            ->orderBy('id')
            ->get();

        $newOrder = [$lists[2]->id, $lists[0]->id, $lists[3]->id, $lists[1]->id];

        $this->actingAs($user)
            ->putJson(route('todos.lists.reorder'), [
                'project_id' => $project->id,
                'list_ids' => $newOrder,
            ])
            ->assertOk()
            ->assertJsonPath('success', true);

        foreach ($newOrder as $expectedPosition => $listId) {
            $this->assertDatabaseHas('todo_lists', [
                'id' => $listId,
                'position' => $expectedPosition,
            ]);
        }

        $response = $this->actingAs($user)->get(route('todos.index', [
            'workspace_id' => $project->workspace_id,
            'project_id' => $project->id,
        ]));

        $response->assertOk();
        $response->assertSeeInOrder([
            'data-list-id="'.$lists[2]->id.'"',
            'data-list-id="'.$lists[0]->id.'"',
            'data-list-id="'.$lists[3]->id.'"',
            'data-list-id="'.$lists[1]->id.'"',
        ], false);
    }

    public function test_reorder_lists_rejects_incomplete_or_mismatched_list_ids(): void
    {
        $user = $this->makeUser();
        $project = TodoProject::create([
            'user_id' => $user->user_id,
            'name' => 'Incomplete Order Project',
        ]);
        TodoList::ensureSystemLists($user, $project);

        $listIds = TodoList::where('user_id', $user->user_id)
            ->where('todo_project_id', $project->id)
            ->pluck('id')
            ->all();

        array_pop($listIds);

        $this->actingAs($user)
            ->putJson(route('todos.lists.reorder'), [
                'project_id' => $project->id,
                'list_ids' => $listIds,
            ])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'The order must include every list in this project.');
    }

    public function test_reorder_lists_rejects_another_users_project(): void
    {
        $owner = $this->makeUser('owner@sibeux.my.id');
        $other = $this->makeUser('other@sibeux.my.id');

        $project = TodoProject::create([
            'user_id' => $owner->user_id,
            'name' => 'Owner Project',
        ]);
        TodoList::ensureSystemLists($owner, $project);

        $listIds = TodoList::where('user_id', $owner->user_id)
            ->where('todo_project_id', $project->id)
            ->pluck('id')
            ->all();

        $this->actingAs($other)
            ->putJson(route('todos.lists.reorder'), [
                'project_id' => $project->id,
                'list_ids' => array_reverse($listIds),
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['project_id']);
    }

    public function test_board_renders_draggable_list_headers_and_reorder_route(): void
    {
        $user = $this->makeUser();
        $project = TodoProject::create([
            'user_id' => $user->user_id,
            'name' => 'Draggable Header Project',
        ]);
        TodoList::ensureSystemLists($user, $project);

        $response = $this->actingAs($user)->get(route('todos.index', [
            'workspace_id' => $project->workspace_id,
            'project_id' => $project->id,
        ]));

        $response->assertOk();
        $response->assertSee('startTodoListDrag(event,', false);
        $response->assertSee('allowTodoListDrop(event)', false);
        $response->assertSee('dropTodoList(event)', false);
        $response->assertSee(json_encode(route('todos.lists.reorder')), false);
    }
}
