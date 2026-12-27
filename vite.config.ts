import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import http from 'http'
import https from 'https'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { spawn } from 'child_process'
import { URL } from 'url'
import type { Connect } from 'vite'

function probeLocalPort(port: number, probePath: string): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: probePath,
        method: 'GET',
        timeout: 1200,
      },
      (res) => {
        res.resume()
        resolve((res.statusCode || 500) < 500)
      }
    )
    req.on('timeout', () => {
      req.destroy()
      resolve(false)
    })
    req.on('error', () => resolve(false))
    req.end()
  })
}

function detectKokoroInstall(): { installed: boolean; pinokioExe: string | null; kokoroDir: string | null } {
  const pinokioApiDir = path.join(os.homedir(), 'pinokio', 'api')
  let kokoroDir: string | null = null
  try {
    if (fs.existsSync(pinokioApiDir)) {
      const entries = fs.readdirSync(pinokioApiDir, { withFileTypes: true })
      const found = entries.find((e) => e.isDirectory() && /kokoro/i.test(e.name))
      if (found) kokoroDir = path.join(pinokioApiDir, found.name)
    }
  } catch {
    // ignore fs permission errors
  }

  const candidates =
    process.platform === 'win32'
      ? [
          path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Pinokio', 'Pinokio.exe'),
          path.join(process.env.ProgramFiles || '', 'Pinokio', 'Pinokio.exe'),
        ]
      : process.platform === 'darwin'
      ? ['/Applications/Pinokio.app']
      : []

  const pinokioExe = candidates.find((p) => p && fs.existsSync(p)) || null
  return { installed: Boolean(kokoroDir || pinokioExe), pinokioExe, kokoroDir }
}

async function getKokoroStatus() {
  const [fastapiUp, gradioUp] = await Promise.all([
    probeLocalPort(8880, '/v1/models'),
    probeLocalPort(7860, '/'),
  ])
  if (fastapiUp) {
    return { status: 'running', engine: 'fastapi', url: 'http://localhost:8880/v1/audio/speech' }
  }
  if (gradioUp) {
    return { status: 'running', engine: 'gradio', url: 'http://127.0.0.1:7860' }
  }
  const { installed, kokoroDir } = detectKokoroInstall()
  if (installed && kokoroDir) {
    return { status: 'stopped', installed: true, engine: 'pinokio' }
  }
  return { status: 'not_installed', installed: false }
}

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
    },
    {
      name: 'kokoro-launcher-middleware',
      configureServer(server) {
        server.middlewares.use('/api/tts/kokoro', ((req: Connect.IncomingMessage, res, _next) => {
          const urlPath = (req.url || '/').split('?')[0]
          const sendJson = (code: number, payload: Record<string, unknown>) => {
            res.writeHead(code, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify(payload))
          }

          if (urlPath === '/status' && req.method === 'GET') {
            getKokoroStatus()
              .then((info) => sendJson(200, info))
              .catch((err) => sendJson(500, { status: 'error', message: String(err?.message || err) }))
            return
          }

          if (urlPath === '/start' && req.method === 'POST') {
            getKokoroStatus()
              .then((info) => {
                if (info.status === 'running') {
                  sendJson(200, info)
                  return
                }
                const { pinokioExe, kokoroDir } = detectKokoroInstall()
                if (pinokioExe && kokoroDir) {
                  const child = spawn(pinokioExe, [], { detached: true, stdio: 'ignore' })
                  child.unref()
                  sendJson(200, {
                    status: 'starting',
                    engine: 'pinokio',
                    message: 'Launching Pinokio — open your Kokoro app inside Pinokio, then click Re-check.',
                  })
                  return
                }
                sendJson(200, {
                  status: 'not_installed',
                  installed: false,
                  message: 'Kokoro TTS is not installed on this machine yet.',
                })
              })
              .catch((err) => sendJson(500, { status: 'error', message: String(err?.message || err) }))
            return
          }

          sendJson(404, { error: 'Unknown Kokoro route' })
        }) as Connect.NextHandleFunction)
      }
    }
  ]
})
