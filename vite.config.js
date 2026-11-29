import { defineConfig } from 'vite';
import glsl from 'vite-plugin-glsl';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  // GitHub Pages serves this project beneath the repository name.
  // Local development and a future custom domain use the root path.
  base: process.env.GITHUB_ACTIONS === 'true' ? '/impulse-studios-portfolio/' : '/',
  build: {
    rollupOptions: {
      input: {
        main: resolve(projectRoot, 'index.html'),
        jewelry: resolve(projectRoot, 'jewelry.html'),
        services: resolve(projectRoot, 'services.html'),
      },
      output: {
        assetFileNames: (assetInfo) => {
          if (assetInfo.name.endsWith('.glb')) {
            return 'assets/[name][extname]';
          }
          return 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
  assetsInclude: ['**/*.glb', '**/*.json'],
  plugins: [glsl()],
  
  // 🔓 Allow external hosts like ngrok
  server: {
    allowedHosts: ['.ngrok-free.app']
  }
});
