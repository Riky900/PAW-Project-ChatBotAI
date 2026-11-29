import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    setupFiles: ['./tests/setup/test-setup.js'],
    include: ['tests/**/*.test.js'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'controllers/**',
        'middlewares/**',
        'services/**',
        'models/produkModel.js',
        'routes/**',
        'utils/**',
        'app.js',
      ],
      exclude: ['routes/chat.routes.js'], // duplikat dari apiRoutes, tidak dipakai app.js
    },
  },
});
