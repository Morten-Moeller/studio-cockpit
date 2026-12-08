import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const noComments = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: { comment: 'Code has no comments (AGENTS.md).' },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          context.report({ loc: comment.loc, messageId: 'comment' });
        }
      },
    };
  },
};

const textInJsx = [
  {
    selector: 'JSXText[value=/\\S/]',
    message: 'Text for users comes from the messages files through t().',
  },
  {
    selector: 'JSXElement > JSXExpressionContainer > Literal[value=/\\p{L}/u]',
    message: 'Text for users comes from the messages files through t().',
  },
  {
    selector: 'JSXElement > JSXExpressionContainer > TemplateLiteral',
    message: 'Text for users comes from the messages files through t().',
  },
  {
    selector:
      'JSXAttribute[name.name=/^(alt|title|placeholder|label|aria-label|aria-description|aria-placeholder|aria-roledescription|aria-valuetext)$/] > Literal',
    message: 'Text for users comes from the messages files through t().',
  },
];

export default defineConfig([
  globalIgnores([
    '**/dist/',
    '**/node_modules/',
    '**/playwright-report/',
    '**/test-results/',
    'apps/web/public/mockServiceWorker.js',
    '.claude/',
    'harness/',
  ]),
  {
    files: ['**/*.{js,ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.strict, tseslint.configs.stylistic],
    plugins: { local: { rules: { 'no-comments': noComments } } },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      'local/no-comments': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@studio-cockpit/web', '@studio-cockpit/web/*', '**/apps/web/**'],
              message: 'Packages do not import the application (project-rules/frontend.md).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.strict],
  },
  {
    files: ['apps/web/src/features/orders/useOrderVirtualizer.ts'],
    rules: { 'react-hooks/incompatible-library': 'off' },
  },
  {
    files: ['apps/web/src/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...textInJsx] },
  },
  {
    files: ['packages/schema/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@studio-cockpit/*', 'msw', 'msw/*', 'idb', 'react', 'react-dom'],
              message: 'The schema package depends on zod only (project-rules/backend.md).',
            },
          ],
        },
      ],
    },
  },
]);
