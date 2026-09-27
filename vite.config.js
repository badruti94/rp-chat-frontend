import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/health': 'http://localhost:3000',
      '/models': 'http://localhost:3000',
      '/characters': 'http://localhost:3000',
      '/chats': 'http://localhost:3000',
      '/api-docs': 'http://localhost:3000',
    },
  },
});
