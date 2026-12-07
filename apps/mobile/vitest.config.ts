import { defineConfig } from 'vitest/config';

// Unit tests cover the framework-free logic under src/lib and src/data only:
// nothing that imports react-native runs here (those modules use relative
// imports, so no `@/` alias is needed).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
