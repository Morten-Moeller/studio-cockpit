import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import * as schemaEntry from '../packages/schema/src/index.ts';
import { createOpenApiDocument } from '../packages/schema/src/openapi.ts';
import { renderOpenApi } from './generate-openapi.ts';

type Node = Record<string, unknown>;

interface Operation {
  parameters?: { in: string; name: string }[];
  responses: Record<string, Node>;
}

const document = parse(renderOpenApi()) as {
  openapi: string;
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, Node>; responses: Record<string, Node> };
};

const COMMON_ERRORS = ['500', '503'];
const LIST_PARAMS = ['page', 'pageSize', 'direction', 'sort'];

const CATALOGUE: [string, string, string[], string[]][] = [
  ['get', '/api/status', [], ['200']],
  ['get', '/api/customers', [...LIST_PARAMS, 'q'], ['200', '400']],
  ['get', '/api/customers/{customerId}', ['customerId'], ['200', '404']],
  ['post', '/api/customers', [], ['201', '400']],
  [
    'get',
    '/api/orders',
    [...LIST_PARAMS, 'q', 'status', 'customerId', 'shootFrom', 'shootTo'],
    ['200', '400'],
  ],
  ['get', '/api/orders/{orderId}', ['orderId'], ['200', '404']],
  ['patch', '/api/orders/{orderId}', ['orderId'], ['204', '400', '404']],
  ['get', '/api/briefing-drafts', LIST_PARAMS, ['200', '400']],
  ['get', '/api/briefing-drafts/{draftId}', ['draftId'], ['200', '404']],
  ['put', '/api/briefing-drafts/{draftId}', ['draftId'], ['201', '204', '400', '409']],
  ['delete', '/api/briefing-drafts/{draftId}', ['draftId'], ['204', '404']],
  ['post', '/api/briefing-drafts/{draftId}/submit', ['draftId'], ['201', '400', '404']],
  ['get', '/api/dashboard-layouts/{breakpoint}', ['breakpoint'], ['200', '404']],
  ['put', '/api/dashboard-layouts/{breakpoint}', ['breakpoint'], ['204', '400']],
  ['get', '/api/notes', LIST_PARAMS, ['200', '400']],
  ['put', '/api/notes/{noteId}', ['noteId'], ['201', '204', '400']],
  ['delete', '/api/notes/{noteId}', ['noteId'], ['204', '404']],
  ['get', '/api/orders/{orderId}/photos', ['orderId'], ['200', '404']],
  ['post', '/api/orders/{orderId}/photos', ['orderId'], ['201', '400', '404', '409', '413', '415']],
  ['get', '/api/photos/{photoId}/content', ['photoId'], ['200', '404']],
  ['delete', '/api/photos/{photoId}', ['photoId'], ['204', '404']],
];

function walk(node: unknown, visit: (node: Node, key: string) => void, key = ''): void {
  if (Array.isArray(node)) {
    node.forEach((item) => walk(item, visit, key));
    return;
  }
  if (node !== null && typeof node === 'object') {
    visit(node as Node, key);
    for (const [childKey, child] of Object.entries(node)) {
      walk(child, visit, childKey);
    }
  }
}

function resolve(response: Node): Node {
  const ref = response.$ref;
  if (typeof ref !== 'string') {
    return response;
  }
  const name = ref.replace('#/components/responses/', '');
  return document.components.responses[name] as Node;
}

describe('generate-openapi', () => {
  it('creates an OpenAPI 3.1.0 document', () => {
    expect(document.openapi).toBe('3.1.0');
  });

  it('returns the same bytes on a second run', () => {
    const first = renderOpenApi();

    expect(renderOpenApi()).toBe(first);
    expect(first).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
  });

  it('starts with a comment that names source and generator', () => {
    const lines = renderOpenApi().split('\n');
    const header = lines.slice(
      0,
      lines.findIndex((line) => !line.startsWith('#')),
    );

    expect(header.length).toBeGreaterThan(0);
    expect(header.join('\n')).toContain('packages/schema/src/openapi.ts');
    expect(header.join('\n')).toContain('make contracts');
  });

  it('parses with yaml to the document of createOpenApiDocument', () => {
    expect(document).toEqual(JSON.parse(JSON.stringify(createOpenApiDocument())));
  });
});

describe('openapi document', () => {
  it('lists every component schema', () => {
    expect(Object.keys(document.components.schemas)).toEqual(
      expect.arrayContaining([
        'Customer',
        'Order',
        'OrderListItem',
        'Briefing',
        'BriefingDraft',
        'DashboardLayout',
        'Note',
        'Photo',
        'Problem',
        'DemoStatus',
      ]),
    );
  });

  it('lists every operation of the catalogue with its status codes', () => {
    const operations = Object.entries(document.paths).flatMap(([path, item]) =>
      Object.keys(item).map((method) => `${method} ${path}`),
    );

    expect(operations.sort()).toEqual(
      CATALOGUE.map(([method, path]) => `${method} ${path}`).sort(),
    );
    for (const [method, path, parameters, statuses] of CATALOGUE) {
      const operation = document.paths[path]?.[method] as Operation;

      expect((operation.parameters ?? []).map((parameter) => parameter.name).sort()).toEqual(
        [...parameters].sort(),
      );
      expect(Object.keys(operation.responses).sort()).toEqual(
        [...statuses, ...COMMON_ERRORS].sort(),
      );
    }
  });

  it('answers every error with problem details', () => {
    for (const item of Object.values(document.paths)) {
      for (const operation of Object.values(item)) {
        for (const [status, response] of Object.entries(operation.responses)) {
          if (Number(status) < 400) {
            continue;
          }
          const content = resolve(response).content as Record<string, { schema: Node }>;

          expect(Object.keys(content)).toEqual(['application/problem+json']);
          expect(content['application/problem+json']?.schema.$ref).toBe(
            '#/components/schemas/Problem',
          );
        }
      }
    }
  });

  it('uses camelCase properties, UPPER_SNAKE_CASE enum values, date-time for time fields and integer for amounts', () => {
    const findings: string[] = [];
    let amounts = 0;
    let times = 0;

    walk(document, (node) => {
      const properties = node.properties as Record<string, Node> | undefined;
      if (properties !== undefined && node.type === 'object') {
        for (const [name, property] of Object.entries(properties)) {
          if (!/^[a-z][a-zA-Z0-9]*$/.test(name)) {
            findings.push(`property ${name} is not camelCase`);
          }
          if (name.endsWith('At')) {
            times += 1;
            if (property.format !== 'date-time') {
              findings.push(`property ${name} has no format date-time`);
            }
          }
          if (name === 'amountMinor') {
            amounts += 1;
            if (property.type !== 'integer') {
              findings.push('property amountMinor is not an integer');
            }
          }
        }
      }
      const values = [
        ...((node.enum as unknown[] | undefined) ?? []),
        ...('const' in node ? [node.const] : []),
      ];
      for (const value of values) {
        if (typeof value !== 'string' || !/^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/.test(value)) {
          findings.push(`enum value ${String(value)} is not UPPER_SNAKE_CASE`);
        }
      }
    });

    expect(findings).toEqual([]);
    expect(times).toBeGreaterThan(0);
    expect(amounts).toBeGreaterThan(0);
  });

  it('does not export the document from the package entry', () => {
    const entry = readFileSync(
      join(import.meta.dirname, '../packages/schema/src/index.ts'),
      'utf8',
    );

    expect(entry).not.toMatch(/openapi/i);
    expect(Object.keys(schemaEntry)).not.toContain('createOpenApiDocument');
  });
});
