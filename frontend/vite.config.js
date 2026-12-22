import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import { createHash } from 'node:crypto'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const env = loadEnv(mode, root, '')
  const port = process.env.PORT || env.PORT || '3000'
  const projectId = createHash('sha256').update(fileURLToPath(new URL('../', import.meta.url)).replace(/[\\/]$/, '').toLowerCase()).digest('hex').slice(0, 24)
  const proxy = { '/api': { target: `http://127.0.0.1:${port}`, changeOrigin: true } }
  return {
    plugins: [react(), {
      name: 'stockwise-development-status',
      configureServer(server) {
        server.middlewares.use('/__stockwise/status', (_req, res) => {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ service: 'stockwise-vite', projectId, backendPort: Number(port) }))
        })
      },
    }],
    envDir: root,
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy,
    },
    preview: { proxy },
  }
})
