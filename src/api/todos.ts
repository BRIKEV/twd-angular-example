import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:3001/api',
});

export type Priority = 'low' | 'medium' | 'high';

export interface NewTodo {
  title: string;
  description: string;
  date: string;
  priority?: Priority;
  checklist?: string[];
  reminderEmail?: string;
}

export interface Todo extends NewTodo {
  id: string;
}

export const fetchTodos = async () => {
  const response = await api.get<Todo[]>('/todos');
  return response.data;
};

export const createTodo = async (todo: NewTodo) => {
  const response = await api.post<Todo>('/todos', todo);
  return response.data;
};

export const deleteTodo = async (id: string) => {
  await api.delete(`/todos/${id}`);
};

/** The API answers 409 when another todo already has the same title. */
export const isTitleTaken = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 409;
