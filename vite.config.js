import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const shellFiles = ['/', '/icon.svg', '/icon-192.png', '/manifest.webmanifest']

// Writes sw.js with the list of files from this build, so the app opens without a connection.
function serviceWorker() {
  return {
    name: 'gymfit-service-worker',
    apply: 'build',
    // Runs after the build is on disk, because file names can still change before that.
    writeBundle({ dir }) {
      const assets = readdirSync(join(dir, 'assets')).filter((file) => /\.(js|css)$/.test(file)).sort()
      const files = [...shellFiles, ...assets.map((file) => '/assets/' + file)]
      const template = readFileSync(new URL('./src/sw.template.js', import.meta.url), 'utf8')
      const version = createHash('sha256').update(files.join() + template).digest('hex').slice(0, 12)
      writeFileSync(join(dir, 'sw.js'), template.replace('__VERSION__', version).replace('"__FILES__"', JSON.stringify(files)))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), serviceWorker()],
})
