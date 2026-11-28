import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app calls /api/... ; Vite forwards it to the Glyco backend (uvicorn on port 8000).
// Same origin for the browser, so it also works from a phone on the same Wi-Fi (Network URL).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const env = (globalThis as any).process?.env ?? {};
const BACKEND: string = env.GLYCO_BACKEND ?? 'http://127.0.0.1:8000';
const proxy = {
  '/api': { target: BACKEND, changeOrigin: true, rewrite: (p: string) => p.replace(/^\/api/, '') },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
});
