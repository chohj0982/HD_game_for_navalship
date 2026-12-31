import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  assetsInclude: ['**/*.hdr'],
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
  build: {
    emptyOutDir: false,
    rolldownOptions: { input: 'steel-sky.html' },
  },
})
