import { readFileSync } from 'node:fs'
// Run a self-checking WebGL2 fixture with a temporary profile, no automation API.
import { build } from 'esbuild'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const folder = mkdtempSync(join(tmpdir(), 'tree-test-'))
const entry =
  process.env.ENTRY ||
  (process.argv.includes('--forest-export') && 'test/forest-export.js') ||
  (process.argv.includes('--rig') && 'test/rig.js') ||
  (process.argv.includes('--roundtrip') && 'test/roundtrip.js') ||
  (process.argv.includes('--whole-plants') && 'test/whole-plants.js') ||
  (process.argv.includes('--advanced') && 'test/atlas-render.js') ||
  (process.argv.includes('--conditions') && 'test/conditions.js') ||
  (process.argv.includes('--trace') && 'test/trace.js') ||
  (process.argv.includes('--lods') && 'test/lods.js') ||
  'test/render.js'
const bundle = (
  await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    define: {
      'process.env.THUMBS': JSON.stringify(process.env.THUMBS || ''),
      'process.env.EXPORT_SHARD': JSON.stringify(
        process.argv.find((arg) => arg.startsWith('--shard='))?.slice(8) ?? '1/1',
      ),
    },
  })
).outputFiles
const server = createServer(async (req, res) => {
  if (req.method === 'POST') {
    const data = []
    for await (const part of req) data.push(part)
    const msg = Buffer.concat(data).toString()
    if (req.url === '/result') {
      res.end('ok')
      console.log(msg)
      done(msg.startsWith('PASS') ? 0 : 1)
    } else if (req.url === '/progress') {
      console.log(msg)
      res.end('ok')
    } else if (/^\/[a-z0-9-]+$/.test(req.url)) {
      mkdirSync('dist/test', { recursive: true })
      writeFileSync('dist/test' + req.url + '.png', Buffer.from(msg.split(',')[1], 'base64'))
      res.end('ok')
    } else res.end()
  } else if (process.argv.includes('--editor')) {
    // The injected fixture pushes the page's charset declaration past the first 1024 bytes.
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(
      readFileSync('dist/TreeGen.html', 'utf8').replace(
        '<head>',
        () =>
          '<head><script>' +
          readFileSync(
            process.argv.includes('--studies')
              ? 'test/studies-editor.js'
              : process.argv.includes('--tools')
                ? 'test/tools-editor.js'
                : process.argv.includes('--rig')
                  ? 'test/rig-editor.js'
                  : process.argv.includes('--roblox')
                    ? 'test/roblox-editor.js'
                    : process.argv.includes('--effects')
                      ? 'test/effects-editor.js'
                      : process.argv.includes('--impostors')
                        ? 'test/impostor-editor.js'
                        : process.argv.includes('--mobile')
                          ? 'test/mobile-editor.js'
                          : process.argv.includes('--forest')
                            ? 'test/forest-editor.js'
                            : process.argv.includes('--growth')
                              ? 'test/growth-editor.js'
                              : process.argv.includes('--preview')
                                ? 'test/path-editor.js'
                                : 'test/editor.js',
            'utf8',
          ) +
          '</script>',
      ),
    )
  } else if (req.url === '/test.js') {
    res.setHeader('Content-Type', 'application/javascript')
    res.end(bundle[0].text)
  } else
    res.end(`<!doctype html><meta charset="utf-8"><script>
 const fail=e=>fetch('/result',{method:'POST',body:'FAIL '+e})
 onerror=(msg,url,line,col,error)=>fail(msg+' '+error?.stack)
 onunhandledrejection=e=>fail(e.reason?.stack||e.reason)
 console.error=(...args)=>fail(args.join(' '))
 </script><script defer src="/test.js"></script>`)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const args = [
  '--headless',
  process.argv.includes('--mobile') ? '--window-size=390,844' : '--window-size=1440,900',
  '--disable-dev-shm-usage',
  '--enable-unsafe-swiftshader',
  '--use-angle=swiftshader',
  '--no-first-run',
  '--user-data-dir=' + folder,
  'http://127.0.0.1:' + server.address().port,
]
if (process.argv.includes('--tools')) args.unshift('--enable-blink-features=WebMCP')
if (process.env.CI_NO_SANDBOX) args.unshift('--no-sandbox')
const proc = spawn(process.env.CHROME || 'chromium', args, { stdio: ['ignore', 'ignore', 'pipe'] })
let stderr = '',
  finished = false
proc.stderr.on('data', (s) => (stderr = (stderr + s).slice(-1600)))
// The full desktop fixture decodes the whole catalogue, then renders and
// exports multiple specimens using software WebGL. Shorter checks run separately.
const desktopEditor = process.argv.length === 3 && process.argv[2] === '--editor'
const timeoutMs =
  process.argv.includes('--whole-plants') || process.argv.includes('--studies')
    ? 480000
    : desktopEditor ||
        process.argv.includes('--forest') ||
        process.argv.includes('--forest-export') ||
        process.argv.includes('--effects')
      ? 300000
      : 150000
const timer = setTimeout(() => {
  console.error('WebGL fixture timed out after ' + timeoutMs / 1000 + ' seconds', process.argv.slice(2))
  done(1)
}, timeoutMs)
function done(code) {
  if (finished) return
  finished = true
  clearTimeout(timer)
  if (code) console.error(stderr)
  process.exitCode = code
  proc.kill()
  server.close()
  server.closeAllConnections()
}
proc.on('exit', () => {
  done(1)
  rmSync(folder, { force: true, recursive: true, maxRetries: 4 })
})
