import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import editor from './blog-tools/editor-server';
import blog from './blog-tools/plugin';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), blog(), editor()],
  // Absolute, so assets also load from nested pages like /blog/my-post
  base: '/',
});
