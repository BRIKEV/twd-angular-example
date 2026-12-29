import { Routes } from '@angular/router';
import { HomeComponent } from './home/home.component';
import { TodosComponent } from './todos/todos.component';
import { PlanComponent } from './plan/plan.component';
import { NotFoundComponent } from './not-found/not-found.component';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'TWD + Angular' },
  { path: 'todos', component: TodosComponent, title: 'Todos | TWD + Angular' },
  { path: 'plan', component: PlanComponent, title: 'Plan a todo | TWD + Angular' },
  { path: '**', component: NotFoundComponent, title: 'Page not found | TWD + Angular' },
];
