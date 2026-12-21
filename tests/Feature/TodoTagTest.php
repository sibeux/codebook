<?php

namespace Tests\Feature;

use App\Models\Todo;
use App\Models\TodoList;
use App\Models\TodoProject;
use App\Models\TodoTag;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TodoTagTest extends TestCase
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

    /**
     * @return array{project: TodoProject, list: TodoList}
     */
    private function makeProjectAndList(User $user): array
    {
        $project = TodoProject::create([
            'user_id' => $user->user_id,
            'name' => 'Tag Test Project',
        ]);
        TodoList::ensureSystemLists($user, $project);
        $list = TodoList::where('todo_project_id', $project->id)
            ->where('system_status', 'todo')
            ->firstOrFail();

        return ['project' => $project, 'list' => $list];
    }

    public function test_user_can_create_update_and_delete_a_tag(): void
    {
        $user = $this->makeUser();

        $createResponse = $this->actingAs($user)->postJson(route('todos.tags.store'), [
            'name' => 'Bug',
            'color' => '#ef4444',
        ]);

        $createResponse->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('tag.name', 'Bug')
            ->assertJsonPath('tag.color', '#ef4444');

        $tagId = $createResponse->json('tag.id');
        $this->assertDatabaseHas('todo_tags', [
            'id' => $tagId,
            'user_id' => $user->user_id,
            'name' => 'Bug',
            'color' => '#ef4444',
        ]);

        $this->actingAs($user)->putJson(route('todos.tags.update', $tagId), [
            'name' => 'Critical Bug',
            'color' => '#dc2626',
        ])
            ->assertOk()
            ->assertJsonPath('tag.name', 'Critical Bug')
            ->assertJsonPath('tag.color', '#dc2626');

        $this->assertDatabaseHas('todo_tags', [
            'id' => $tagId,
            'name' => 'Critical Bug',
            'color' => '#dc2626',
        ]);

        $this->actingAs($user)->deleteJson(route('todos.tags.destroy', $tagId))
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseMissing('todo_tags', ['id' => $tagId]);
    }

    public function test_tag_validation_enforces_required_unique_name_and_hex_color(): void
    {
        $user = $this->makeUser();
        TodoTag::create([
            'user_id' => $user->user_id,
            'name' => 'Backend',
            'color' => '#6366f1',
        ]);

        $this->actingAs($user)->postJson(route('todos.tags.store'), [
            'name' => '',
            'color' => 'not-a-hex',
        ])->assertUnprocessable()->assertJsonValidationErrors(['name', 'color']);

        $this->actingAs($user)->postJson(route('todos.tags.store'), [
            'name' => 'Backend',
            'color' => '#10b981',
        ])->assertUnprocessable()->assertJsonValidationErrors(['name']);
    }

    public function test_user_can_attach_and_detach_tags_on_tasks(): void
    {
        $user = $this->makeUser();
        ['project' => $project, 'list' => $list] = $this->makeProjectAndList($user);

        $bugTag = TodoTag::create([
            'user_id' => $user->user_id,
            'name' => 'Bug',
            'color' => '#ef4444',
        ]);
        $uiTag = TodoTag::create([
            'user_id' => $user->user_id,
            'name' => 'UI',
            'color' => '#06b6d4',
        ]);

        $storeResponse = $this->actingAs($user)->postJson(route('todos.store'), [
            'title' => 'Fix navbar overlap',
            'todo_project_id' => $project->id,
            'todo_list_id' => $list->id,
            'priority' => 'high',
            'tag_ids' => [$bugTag->id, $uiTag->id],
        ]);

        $storeResponse->assertOk()
            ->assertJsonCount(2, 'todo.tags');

        $todoId = $storeResponse->json('todo.id');
        $this->assertDatabaseHas('todo_todo_tag', ['todo_id' => $todoId, 'todo_tag_id' => $bugTag->id]);
        $this->assertDatabaseHas('todo_todo_tag', ['todo_id' => $todoId, 'todo_tag_id' => $uiTag->id]);

        $this->actingAs($user)->putJson(route('todos.update', $todoId), [
            'tag_ids' => [$uiTag->id],
        ])
            ->assertOk()
            ->assertJsonCount(1, 'todo.tags')
            ->assertJsonPath('todo.tags.0.id', $uiTag->id);

        $this->assertDatabaseMissing('todo_todo_tag', ['todo_id' => $todoId, 'todo_tag_id' => $bugTag->id]);
        $this->assertDatabaseHas('todo_todo_tag', ['todo_id' => $todoId, 'todo_tag_id' => $uiTag->id]);

        $this->actingAs($user)->putJson(route('todos.update', $todoId), [
            'tag_ids' => [],
        ])
            ->assertOk()
            ->assertJsonCount(0, 'todo.tags');
    }

    public function test_deleting_tag_detaches_it_from_tasks(): void
    {
        $user = $this->makeUser();
        ['project' => $project, 'list' => $list] = $this->makeProjectAndList($user);

        $tag = TodoTag::create([
            'user_id' => $user->user_id,
            'name' => 'Feature',
            'color' => '#10b981',
        ]);
        $todo = Todo::create([
            'user_id' => $user->user_id,
            'todo_project_id' => $project->id,
            'todo_list_id' => $list->id,
            'title' => 'Add tags',
        ]);
        $todo->tags()->attach($tag->id);

        $this->actingAs($user)->deleteJson(route('todos.tags.destroy', $tag))->assertOk();

        $this->assertDatabaseMissing('todo_todo_tag', [
            'todo_id' => $todo->id,
            'todo_tag_id' => $tag->id,
        ]);
    }

    public function test_another_user_cannot_modify_delete_or_attach_foreign_tags(): void
    {
        $owner = $this->makeUser('owner@sibeux.my.id');
        $other = $this->makeUser('other@sibeux.my.id');
        ['project' => $otherProject, 'list' => $otherList] = $this->makeProjectAndList($other);

        $foreignTag = TodoTag::create([
            'user_id' => $owner->user_id,
            'name' => 'Private Tag',
            'color' => '#8b5cf6',
        ]);

        $this->actingAs($other)->putJson(route('todos.tags.update', $foreignTag), [
            'name' => 'Hacked',
        ])->assertForbidden();

        $this->actingAs($other)->deleteJson(route('todos.tags.destroy', $foreignTag))
            ->assertForbidden();

        $this->actingAs($other)->postJson(route('todos.store'), [
            'title' => 'Try foreign tag',
            'todo_project_id' => $otherProject->id,
            'todo_list_id' => $otherList->id,
            'tag_ids' => [$foreignTag->id],
        ])->assertUnprocessable()->assertJsonValidationErrors(['tag_ids.0']);
    }

    public function test_board_renders_tags_on_card_and_task_detail(): void
    {
        $user = $this->makeUser();
        ['project' => $project, 'list' => $list] = $this->makeProjectAndList($user);

        $tag = TodoTag::create([
            'user_id' => $user->user_id,
            'name' => 'Urgent UI',
            'color' => '#ec4899',
        ]);
        $todo = Todo::create([
            'user_id' => $user->user_id,
            'todo_project_id' => $project->id,
            'todo_list_id' => $list->id,
            'title' => 'Polish board tags',
        ]);
        $todo->tags()->attach($tag->id);

        $response = $this->actingAs($user)->get(route('todos.index', [
            'workspace_id' => $project->workspace_id,
            'project_id' => $project->id,
            'active' => $todo->id,
        ]));

        $response->assertOk();
        $response->assertSee('Urgent UI');
        $response->assertSee('modal-tag', false);
        $response->assertSee('ws-task-tags-row', false);
        $response->assertSee('task-card-tags', false);
    }
}
