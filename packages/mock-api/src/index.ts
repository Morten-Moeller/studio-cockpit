import { http, type HttpHandler } from 'msw';
import { problemResponse } from './platform/problem.ts';

interface HandlerModule {
  handlers: HttpHandler[];
}

const modules = import.meta.glob<HandlerModule>('./*/handlers.ts', { eager: true });

const featureHandlers = Object.values(modules).flatMap((module) => module.handlers);

const notFound = http.all('/api/*', ({ request }) =>
  problemResponse(404, 'NOT_FOUND', new URL(request.url).pathname),
);

export const handlers: HttpHandler[] = [...featureHandlers, notFound];
