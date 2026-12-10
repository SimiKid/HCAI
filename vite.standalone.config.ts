import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// The hand-in build: a folder that works when index.html is opened from disk.
// Script and styles go into index.html, because browsers do not load separate
// module files from file://. The photos stay as files next to it, on relative paths.
// The presentation page is left out: it frames the app and needs a real origin.
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: './',
  build: { outDir: 'charles', emptyOutDir: true },
})
