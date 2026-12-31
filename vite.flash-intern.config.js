import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
  build: {
    emptyOutDir: false,
    rolldownOptions: { input: 'flash-intern.html' },
  },
})
