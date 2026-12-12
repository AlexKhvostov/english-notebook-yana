import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { readFileSync } from 'node:fs'
export default defineConfig({
  plugins: [
    vue(),
    {
      name: 'public-course-snapshot',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'course-snapshot.json',
          source: readFileSync(new URL('./content/course.json', import.meta.url), 'utf8'),
        })
      },
    },
  ],
  base: process.env.PAGES_BASE_PATH || '/',
})
