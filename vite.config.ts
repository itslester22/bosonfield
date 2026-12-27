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
          if (req.method === 'OPTIONS') {
            res.writeHead(204, {
              'Access-Control-Allow-Origin': '*',
              'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
              'Access-Control-Allow-Headers': 'Content-Type, Authorization',
            })
            res.end()
            return
          }

          let body = ''
          req.on('error', (err) => {
            console.error('[CORS Proxy] Request error:', err.message)
          })
          req.on('data', (chunk: Buffer) => { body += chunk.toString() })
          req.on('end', () => {
            // Path format: /api/proxy/<protocol>/<host><rest>
            // e.g. /api/proxy/http/localhost:20128/v1/chat/completions
            // req.url is relative to the mount point, so it's /<protocol>/<host><rest>
            const rawPath = req.url || '/'
            const match = rawPath.match(/^\/(https?)\/([\w.\-:]+)(\/.*)?$/)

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
              if (k === 'host' || k === 'origin' || k === 'referer' || k === 'accept-encoding') continue
              if (value !== undefined) {
                forwardHeaders[key] = value as string | string[]
              }
            }
            forwardHeaders['accept-encoding'] = 'identity'
            const bodyBuf = Buffer.from(body)
            forwardHeaders['content-length'] = bodyBuf.length.toString()

            let parsed: URL
            try {
              parsed = new URL(targetUrl)
            } catch (err: any) {
              res.writeHead(400, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: 'Invalid target URL: ' + err.message }))
              return
            }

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
              if (proxyRes.headers['content-encoding']) {
                responseHeaders['Content-Encoding'] = proxyRes.headers['content-encoding']
              }
              if (proxyRes.headers['transfer-encoding']) {
                responseHeaders['Transfer-Encoding'] = proxyRes.headers['transfer-encoding']
              }
              proxyRes.on('error', (err) => {
                console.error('[CORS Proxy] Upstream response error:', err.message)
                if (!res.writableEnded) res.end()
              })
              res.writeHead(proxyRes.statusCode || 200, responseHeaders)
              proxyRes.pipe(res)
            })

            res.on('close', () => {
              if (!res.writableEnded) proxyReq.destroy()
            })

            proxyReq.on('error', (err) => {
              console.error('[CORS Proxy] Connection error:', err.message)
              if (!res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ error: 'Proxy connection failed: ' + err.message }))
              } else if (!res.writableEnded) {
                res.end()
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
