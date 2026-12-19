import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist/', 'out/', 'coverage/']),
  { files: ['src/**/*.ts', 'src/**/*.tsx'], extends: [tseslint.configs.recommended] },
);
