import { defineConfig } from 'vitest/config';
export default defineConfig({ resolve: { alias: { '@': __dirname } }, test: { fileParallelism: false, testTimeout: 15_000 } });
