import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import vue from 'eslint-plugin-vue';

export default tseslint.config(
  {
    ignores: ['**/dist/**', '**/coverage/**', '**/node_modules/**', '**/src/generated/**'],
  },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  ...vue.configs['flat/recommended'],
  prettier,
  {
    files: ['**/*.ts'],
    languageOptions: {
      globals: { ...globals.node },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/explicit-function-return-type': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
    },
  },
  {
    files: [
      'apps/pc-admin/**/*.{ts,vue}',
      'apps/miniapp/**/*.{ts,vue}',
      'apps/merchant-miniapp/**/*.{ts,vue}',
    ],
    languageOptions: {
      // getCurrentPages 是 uni-app 官方全局（类型声明见 @dcloudio/types/uni-app/page.d.ts），
      // .ts 文件由 typescript-eslint 关闭 no-undef 不受影响，.vue 文件需要显式声明。
      globals: { ...globals.browser, uni: 'readonly', getCurrentPages: 'readonly' },
      parserOptions: {
        parser: tseslint.parser,
        projectService: true,
        extraFileExtensions: ['.vue'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'vue/multi-word-component-names': 'off',
      // 商家端统一使用 uView-Plus，其 props 官方为 camelCase（如 placeholderStyle / inputAlign / customStyle），
      // 与 kebab-case 规则冲突且无法通过 ignoreCustomAttributes 枚举，故关闭。
      'vue/attribute-hyphenation': 'off',
      'vue/v-on-event-hyphenation': 'off',
    },
  },
);
