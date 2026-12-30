// Dessine les icônes PNG (trois barres montantes) sans dépendance.
import { deflateSync, crc32 } from 'node:zlib'
import { writeFileSync } from 'node:fs'
const bloc = (type, data) => {
  const t = Buffer.concat([Buffer.from(type), data]), l = Buffer.alloc(4), c = Buffer.alloc(4)
  l.writeUInt32BE(data.length); c.writeUInt32BE(crc32(t))
  return Buffer.concat([l, t, c])
}
for (const n of [180, 192, 512]) {
  const px = Buffer.alloc((n * 3 + 1) * n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n
    const barre = [[.27, .56], [.44, .43], [.61, .28]].some(([g, h]) => u >= g && u < g + .12 && v >= h && v < .72)
    px.set(barre ? [255, 255, 255] : [31, 95, 115], y * (n * 3 + 1) + 1 + x * 3)
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4); ihdr.set([8, 2, 0, 0, 0], 8)
  writeFileSync(`public/icone-${n}.png`, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', ihdr), bloc('IDAT', deflateSync(px)), bloc('IEND', Buffer.alloc(0))]))
}
