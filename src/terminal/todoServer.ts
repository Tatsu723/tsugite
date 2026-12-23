/** 「バックエンド」の章で作る ToDo の API。curl で試すために、本物の Hono と Zod で動かす */
import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { z } from 'zod';

type Todo = { id: number; title: string; done: boolean };

export function createTodoServer(): (req: Request) => Promise<Response> {
  const todos: Todo[] = [];
  const app = new Hono();
  const createTodoSchema = z.object({ title: z.string().min(1).max(100) });
  let nextId = 1;

  app.get('/', (c) => c.text('こんにちは、Hono！'));
  app.get('/api/todos', (c) => c.json(todos));
  app.get('/api/todos/:id', (c) => {
    const todo = todos.find((t) => t.id === Number(c.req.param('id')));
    return todo ? c.json(todo) : c.json({ error: '見つかりません' }, 404);
  });
  app.post('/api/todos', zValidator('json', createTodoSchema), (c) => {
    const todo: Todo = { id: nextId++, title: c.req.valid('json').title, done: false };
    todos.push(todo);
    return c.json(todo, 201);
  });
  return async (req) => app.fetch(req);
}
