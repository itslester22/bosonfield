import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import http from 'http'
import https from 'https'
import { URL } from 'url'
import type { Connect } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'cors-proxy-middleware',
      configureServer(server) {
        server.middlewares.use('/api/proxy', ((req: Connect.IncomingMessage, res, _next) => {
          let body = ''
          req.on('data', (chunk: Buffer) => { body += chunk.toString() })
          req.on('end', () => {
            // Path format: /api/proxy/<protocol>/<host><rest>
            // e.g. /api/proxy/http/192.168.254.108:20128/v1/chat/completions
            // req.url is relative to the mount point, so it's /<protocol>/<host><rest>
            const rawPath = req.url || '/'
            const match = rawPath.match(/^\/(https?)\/([\w\.\-:]+)(\/.*)?$/)

            if (!match) {
              console.error('[CORS Proxy] Cannot parse target from:', rawPath)
              res.writeHead(400, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: 'Invalid proxy path' }))
              return
            }

            const protocol = match[1]
            const host = match[2]
            const targetPath = match[3] || '/'
            const targetUrl = `${protocol}://${host}${targetPath}`
            console.log(`[CORS Proxy] Forwarding to: ${targetUrl}`)

            // Forward all headers except browser-specific ones
            const forwardHeaders: Record<string, string | string[]> = {}
            for (const [key, value] of Object.entries(req.headers)) {
              const k = key.toLowerCase()
              if (k === 'host' || k === 'origin' || k === 'referer') continue
              if (value !== undefined) {
                forwardHeaders[key] = value as string | string[]
              }
            }
            // Ensure correct content-length
            const bodyBuf = Buffer.from(body)
            forwardHeaders['content-length'] = bodyBuf.length.toString()

            const parsed = new URL(targetUrl)
            const isHttps = protocol === 'https'
            const options = {
              hostname: parsed.hostname,
              port: parsed.port ? parseInt(parsed.port) : (isHttps ? 443 : 80),
              path: parsed.pathname + (parsed.search || ''),
              method: req.method || 'GET',
              headers: forwardHeaders,
            }

            const transport = isHttps ? https : http
            const proxyReq = transport.request(options, (proxyRes) => {
              const responseHeaders: Record<string, string> = {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization',
              }
              if (proxyRes.headers['content-type']) {
                responseHeaders['Content-Type'] = proxyRes.headers['content-type']
              }
              if (proxyRes.headers['transfer-encoding']) {
                responseHeaders['Transfer-Encoding'] = proxyRes.headers['transfer-encoding']
              }
              res.writeHead(proxyRes.statusCode || 200, responseHeaders)
              proxyRes.pipe(res)
            })

            proxyReq.on('error', (err) => {
              console.error('[CORS Proxy] Connection error:', err.message)
              if (!res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ error: 'Proxy connection failed: ' + err.message }))
              }
            })

            if (bodyBuf.length > 0) {
              proxyReq.write(bodyBuf)
            }
            proxyReq.end()
          })
        }) as Connect.NextHandleFunction)
      }
    }
  ]
})
