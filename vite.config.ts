import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

import electron from 'vite-plugin-electron/simple';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    electron({
      main: {
        entry: 'electron/main.ts',
      },
      preload: {
        input: path.join(__dirname, 'electron/preload.ts'),
      },
      renderer: {},
    }),
  ],
  optimizeDeps: {
    exclude: [
      'lucide-react',
      '@mediapipe/face_mesh',
      '@mediapipe/camera_utils',
      '@mediapipe/drawing_utils'
    ],
  },
  build: {
    rollupOptions: {
      external: [
        '@mediapipe/face_mesh',
        '@mediapipe/camera_utils',
        '@mediapipe/drawing_utils'
      ]
    }
  }
});