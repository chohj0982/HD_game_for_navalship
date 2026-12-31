import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { noticePlugin } from './src/steel-sky/legal/embed.js'

export default defineConfig({
  assetsInclude: ['**/*.hdr'],
  plugins: [viteSingleFile({ removeViteModuleLoader: true }), noticePlugin()],
  build: {
    emptyOutDir: false,
    rolldownOptions: { input: 'steel-sky.html' },
  },
})
