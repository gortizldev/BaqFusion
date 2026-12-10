import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  optimizeDeps: {
    // Keep MapLibre's ?worker&url entry outside the prebundle. The optimizer
    // rewrites that worker path into .vite/deps, where the file does not exist.
    exclude: ['maplibre-gl'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5175,
    strictPort: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'ui-vendor': ['radix-ui', 'lucide-react', 'class-variance-authority'],
          'map-vendor': ['maplibre-gl', 'react-map-gl/maplibre'],
        },
      },
    },
  },
});
