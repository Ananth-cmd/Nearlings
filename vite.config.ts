import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the same build works inside Capacitor (file-based webview)
// and on GitHub Pages under /<repo>/.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: true, port: 5173 },
  build: { chunkSizeWarningLimit: 1400 },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
