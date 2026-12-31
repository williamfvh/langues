// Sert le dossier docs/ sur le PC. Les fichiers sont relus à chaque demande : une nouvelle version est servie sans redémarrer.
import { exec } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const docs = fileURLToPath(new URL('./docs/', import.meta.url))
const port = Number(process.argv[2] ?? 4173)
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }

createServer(async (q, r) => {
  try {
    const chemin = decodeURIComponent(new URL(q.url, 'http://localhost').pathname)
    if (chemin === '/langues-ok') return r.end('langues')
    const f = normalize(join(docs, chemin === '/' ? 'index.html' : chemin))
    if (!f.startsWith(normalize(docs)) || f.endsWith(sep)) throw new Error()
    const d = await readFile(f)
    r.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(d)
  } catch { r.writeHead(404).end() }
}).on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? "\nUne ancienne fenetre noire de l'app est encore ouverte. Ferme-la, puis relance." : e.message)
  process.exit(1)
}).listen(port, 'localhost', () => {
  console.log(`\nL'app est sur http://localhost:${port}`)
  if (process.argv.includes('--ouvrir')) exec(`start "" http://localhost:${port}/`)
})
