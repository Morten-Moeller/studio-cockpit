import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import { createOpenApiDocument } from '../packages/schema/src/openapi.ts';

export const OPENAPI_PATH = 'contracts/api/openapi.yaml';

export const OPENAPI_HEADER = [
  '# Generated file. Do not edit.',
  '# Source: packages/schema/src/openapi.ts',
  '# Generator: make contracts (scripts/generate-openapi.ts)',
  '',
].join('\n');

export function renderOpenApi(): string {
  return (
    OPENAPI_HEADER +
    stringify(createOpenApiDocument(), { lineWidth: 0, aliasDuplicateObjects: false })
  );
}

if (import.meta.main) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const target = join(root, OPENAPI_PATH);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, renderOpenApi());
}
