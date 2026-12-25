import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the build works at ellaholl.com/harmonic-set-builder/ or any other path.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true },
});
