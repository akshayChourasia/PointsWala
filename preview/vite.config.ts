import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** Packs the same screens into one HTML file that can be shared as a private preview. */
export default defineConfig({
  root: path('.'),
  plugins: [react(), viteSingleFile()],
  resolve: {
    alias: {
      '@': path('../src'),
      'next/link': path('./navigation.tsx'),
      'next/navigation': path('./navigation.tsx'),
    },
  },
  // The preview always runs on sample data.
  define: { 'process.env.NEXT_PUBLIC_API_URL': "''" },
  build: { outDir: 'dist', emptyOutDir: true },
});
