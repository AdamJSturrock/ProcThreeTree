// The only file served is the local, standalone Studio build. Editors are
// separate channels. Neither side accepts a script, shell command or file path.
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

async function read(req, limit) {
  let length = 0
  const body = []
  for await (const part of req) {
    if ((length += part.length) > limit) throw Error('Request too large')
    body.push(part)
  }
  return Buffer.concat(body)
}

export function bridge(html = readFileSync(new URL('../dist/TreeGen.html', import.meta.url))) {
  const channels = new Map()
  const server = createServer(async (req, res) => {
    const reply = (status, data = '', type = 'text/plain') => {
      res.writeHead(status, {
        'Content-Type': type,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
      })
      res.end(data)
    }
    const host = '127.0.0.1:' + server.address().port
    const match = /^\/(unity|unreal|godot|blender)(?:\/(call|poll|result))?(?:\?.*)?$/.exec(req.url)
    if (
      req.headers.host !== host ||
      !match ||
      (req.headers.origin && req.headers.origin !== 'http://' + host)
    )
      return reply(403)
    const [, engine, action] = match
    if (!action && req.method === 'GET') return reply(200, html, 'text/html; charset=utf-8')
    if (req.method !== 'POST' || req.headers['x-treegen'] !== '1') return reply(403)
    const channel = channels.get(engine) ?? {}
    channels.set(engine, channel)
    try {
      if (action === 'call') {
        if (req.headers.origin || req.headers['sec-fetch-site']) return reply(403)
        const { name, args = {} } = JSON.parse(await read(req, 65536))
        if (!/^treegen_[a-z_]+$/.test(name)) return reply(400, 'Unknown command')
        if (channel.job) return reply(409, 'Studio is busy')
        const job = { id: randomUUID(), name, args }
        const finish = (code, data, type) => {
          if (channel.job !== job) return
          clearTimeout(channel.timeout)
          delete channel.job
          delete channel.finish
          if (!res.destroyed) reply(code, data, type)
        }
        channel.job = job
        channel.finish = finish
        channel.timeout = setTimeout(
          () => finish(504, 'Open the matching Studio tab and try again'),
          60000,
        )
        res.on('close', () => finish(499))
        channel.wake?.()
        return
      }
      if (req.headers.origin !== 'http://' + host) return reply(403)
      if (action === 'poll') {
        if (channel.wake) return reply(409, 'Studio tab already connected')
        const wake = () => {
          if (channel.wake !== wake) return
          clearTimeout(timeout)
          delete channel.wake
          if (res.destroyed) return
          const job = channel.job
          if (!job || job.sent) return reply(204)
          job.sent = true
          reply(200, JSON.stringify(job), 'application/json')
        }
        const timeout = setTimeout(wake, 12000)
        channel.wake = wake
        res.on('close', wake)
        if (channel.job && !channel.job.sent) wake()
        return
      }
      const job = channel.job
      if (action !== 'result' || !job?.sent || req.headers['x-request'] !== job.id) return reply(404)
      const binary = job.name === 'treegen_pack' || job.name === 'treegen_nanite'
      const data = await read(req, binary ? 512 * 1024 * 1024 : 4 * 1024 * 1024)
      if (channel.job !== job) return reply(410)
      if (req.headers['x-error'] || (binary && data.toString('ascii', 0, 4) !== 'TGE1'))
        channel.finish(422, data.toString('utf8', 0, 512))
      else channel.finish(200, data, binary ? 'application/octet-stream' : 'application/json')
      return reply(204)
    } catch (error) {
      reply(400, error.message)
    }
  })
  server.on('close', () => {
    for (const channel of channels.values()) {
      channel.wake?.()
      channel.finish?.(503)
    }
  })
  return server
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  bridge().listen(47831, '127.0.0.1', () =>
    console.log('TreeGen bridge ready. Open Studio from your editor.'),
  )
}
