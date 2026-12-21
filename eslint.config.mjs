import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['dist/', 'out/', 'coverage/', 'licensing/dist/', '.license-test/']),
  { files: ['src/**/*.ts', 'src/**/*.tsx', 'licensing/**/*.{ts,tsx}'], extends: [tseslint.configs.recommended] },
);
