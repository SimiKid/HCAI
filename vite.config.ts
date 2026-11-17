import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true },
  build: {
    rolldownOptions: {
      // the app, and the presentation page that shows it next to the design rationale
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        present: fileURLToPath(new URL('./present.html', import.meta.url)),
      },
    },
  },
  test: { environment: 'node' },
})
