import { Component, OnInit, signal } from '@angular/core';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { createTodo, deleteTodo, fetchTodos, type NewTodo, type Todo } from '../../api/todos';

const EMPTY_TODO: NewTodo = { title: '', description: '', date: '' };

@Component({
  selector: 'app-todos',
  imports: [DatePipe, FormsModule, RouterLink, TitleCasePipe],
  templateUrl: './todos.component.html',
})
export class TodosComponent implements OnInit {
  protected readonly todos = signal<Todo[]>([]);
  protected readonly isLoading = signal(false);
  protected readonly listError = signal('');
  protected readonly newTodo = signal(EMPTY_TODO);
  protected readonly formError = signal('');

  async ngOnInit() {
    this.isLoading.set(true);
    await this.loadTodos();
    this.isLoading.set(false);
  }

  protected updateNewTodo(changes: Partial<NewTodo>) {
    this.newTodo.update((todo) => ({ ...todo, ...changes }));
  }

  protected async handleCreateTodo() {
    const todo = this.newTodo();
    if (!todo.title || !todo.description || !todo.date) {
      this.formError.set('Add a title, a description and a date.');
      return;
    }

    this.formError.set('');
    try {
      await createTodo(todo);
    } catch {
      this.formError.set('The todo could not be created. Try again.');
      return;
    }
    this.newTodo.set(EMPTY_TODO);
    await this.loadTodos();
  }

  protected async handleDeleteTodo(todo: Todo) {
    try {
      await deleteTodo(todo.id);
    } catch {
      this.listError.set(`"${todo.title}" could not be deleted. Try again.`);
      return;
    }
    await this.loadTodos();
  }

  private async loadTodos() {
    try {
      this.todos.set(await fetchTodos());
      this.listError.set('');
    } catch {
      this.listError.set('The todos could not be loaded. Reload the page to try again.');
    }
  }
}
