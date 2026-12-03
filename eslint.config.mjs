import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', '.loopx/**', 'miniprogram_npm/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: ['apps/admin-web/**/*.js'],
    languageOptions: {
      globals: globals.browser,
    },
  },  {
    files: ['cloudfunctions/**/*.js'],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
);