import tseslint from 'typescript-eslint';
import shared from '../../eslint.config.mjs';

// ESLint resolves file globs relative to this package when invoked via pnpm --filter.
export default [
  ...shared.map((config) =>
    config.files?.includes('apps/miniapp/**/*.{ts,vue}')
      ? { ...config, files: ['**/*.{ts,vue}'] }
      : config,
  ),
  {
    ...tseslint.configs.disableTypeChecked,
    files: ['src/custom-tab-bar/index.js'],
    languageOptions: {
      ...tseslint.configs.disableTypeChecked.languageOptions,
      parserOptions: {
        ...tseslint.configs.disableTypeChecked.languageOptions.parserOptions,
        tsconfigRootDir: import.meta.dirname,
      },
      globals: { Component: 'readonly', wx: 'readonly', getCurrentPages: 'readonly' },
    },
  },
];
