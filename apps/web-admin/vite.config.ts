import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 3001,
      host: true,
      allowedHosts: true,
    },
    preview: {
      port: 3003,
      host: true,
      allowedHosts: true,
    },
    define: {
      'process.env.NEXT_PUBLIC_CORE_API_URL': JSON.stringify(env.NEXT_PUBLIC_CORE_API_URL || 'http://localhost:5001'),
      'process.env.NEXT_PUBLIC_AI_API_URL': JSON.stringify(env.NEXT_PUBLIC_AI_API_URL || 'http://localhost:8000'),
      'process.env.NEXT_PUBLIC_CLIENT_URL': JSON.stringify(env.NEXT_PUBLIC_CLIENT_URL || 'http://localhost:3000'),
      'process.env.NEXT_PUBLIC_ADMIN_URL': JSON.stringify(env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:3001'),
    },
  };
});
