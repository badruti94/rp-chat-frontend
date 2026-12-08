import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const BE = env.RPCHAT_BE || 'http://127.0.0.1:3011';
  return {
    plugins: [react()],
    server: {
      host: true,
      port: 5173,
      proxy: {
        '/health': BE, '/auth': BE, '/models': BE,
        '/characters': BE, '/chats': BE, '/api-docs': BE,
      },
    },
  };
});
