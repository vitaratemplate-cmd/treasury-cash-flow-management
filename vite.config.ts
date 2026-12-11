import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import path from 'node:path'

// Read dependencies from package.json so optimizeDeps stays in sync automatically
const pkg = JSON.parse(readFileSync('./package.json', 'utf-8'))

// Add package names here if any dep ever misbehaves when pre-bundled
const EXCLUDE_DEPS: string[] = []

const deps = Object.keys(pkg.dependencies || {}).filter(
  (d) => !EXCLUDE_DEPS.includes(d)
)

// Pre-warm files created while the dev server is running (e.g. newly generated pages)
function warmNewFiles(): Plugin {
  return {
    name: 'warm-new-files',
    configureServer(server) {
      server.watcher.on('add', (file) => {
        if (!/\.(tsx?|jsx?)$/.test(file)) return
        const root = server.config.root
        if (!file.startsWith(path.join(root, 'src'))) return
        const url = '/' + path.relative(root, file).replace(/\\/g, '/')
        server.warmupRequest(url)
      })
    },
  }
}

// Backend target. Defaults to port 5000; override with API_TARGET when that port is taken.
const API_TARGET = process.env.API_TARGET || 'http://localhost:5000'

export default defineConfig({
  plugins: [react(), warmNewFiles()],
  optimizeDeps: {
    include: deps,
  },
  server: {
    warmup: {
      clientFiles: ['./src/**/*.{ts,tsx}'],
    },
    proxy: {
      '/api': {
        target: API_TARGET,
        changeOrigin: true,
      },
      '/uploads': {
        target: API_TARGET,
        changeOrigin: true,
      },
    },
  },
})
