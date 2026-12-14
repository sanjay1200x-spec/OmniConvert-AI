import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' keeps asset paths relative so the build works on GitHub Pages
// served from https://<user>.github.io/<repo>/ instead of the domain root.
export default defineConfig({
  base: './',
  plugins: [react()],
  // dev-only: forward the OmniVoice API to the local backend (backend/ on :3001)
  // so voiceApi's relative /api calls are same-origin in development.
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      }
    }
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1500
  }
});
