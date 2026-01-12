import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

// Alias node-fetch to whatwg-fetch for browser compatibility
const alias = {
  'node-fetch': 'whatwg-fetch',
  '@generator': resolve(__dirname, '../src/deepseek/generator.ts')
};

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias
  },
  server: {
    fs: {
      // Allow importing workspace TS modules (e.g., src/deepseek/generator.ts)
      allow: [resolve(__dirname, '..')]
    }
  }
});
