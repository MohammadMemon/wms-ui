import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: process.env.HOST || '127.0.0.1',
    port: Number(process.env.PORT) || 5173,
    strictPort: true,
  },
  define: {
    __API_BASE__: JSON.stringify(
      process.env.VITE_API_BASE_URL ??
        process.env.API_BASE_URL ??
        process.env.REACT_APP_API_BASE_URL ??
        'http://127.0.0.1:8000'
    ),
  },
});
