import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// /api/* is forwarded to the backend: same origin for the browser (no CORS, works from a phone on the LAN too)
const BACKEND_URL = 'http://127.0.0.1:8000'; // not localhost: Node may resolve it to ::1, uvicorn listens on IPv4

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: BACKEND_URL, changeOrigin: true, rewrite: (path) => path.replace(/^\/api/, '') },
    },
  },
});
