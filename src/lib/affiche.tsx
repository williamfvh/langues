import { lire, type Langue } from './db'
import { LECONS } from './espagnol'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { jouer } from './sons'
import { prochainBloc, prochaineEs, SEANCES_EN } from './parcours'
import { useTheme } from './ui'

/** Huit paysages dessinés en aplats, comme les affiches de voyage. La nuit est calculée à partir des couleurs du jour. */
type P = (hex: string) => string
interface Scene { lieu: string; ciel: [string, string]; encre: string; soleil: [number, number, number]; dessin: (c: P, nuit: boolean) => React.ReactNode }

const melange: P = (h) => '#' + [1, 3, 5].map((i, k) => Math.round(parseInt(h.slice(i, i + 2), 16) * [0.3, 0.36, 0.56][k] + [8, 12, 34][k]).toString(16).padStart(2, '0')).join('')
/** Ciel de nuit : bleu profond, avec un horizon teinté par le lieu. */
const CIEL_NUIT = ['#0f1540', '#0f1540']
const HORIZON: Record<Langue, string[]> = { es: ['#4a3a86', '#2f4f9a', '#6a3a80', '#5a4596'], en: ['#2c5a96', '#54458c', '#5a3f92', '#743c70'] }
const LUEUR = '#ffd873'
const r = (x: number, y: number, w: number, h: number, f: string, k?: string | number) => <rect key={k} x={x} y={y} width={w} height={h} fill={f} />
const d = (path: string, f: string, k?: string | number) => <path key={k} d={path} fill={f} />

function Maison({ x, y, w, h, c, nuit }: { x: number; y: number; w: number; h: number; c: P; nuit: boolean }) {
  return <>
    {r(x, y, w, h, c('#fffaf0'))}{r(x + w * .68, y, w * .32, h, c('#e2cfe0'))}
    {d(`M${x - 2} ${y}L${x + w * .34} ${y - 9}L${x + w * .68} ${y}Z`, c('#e0552f'))}{d(`M${x + w * .34} ${y - 9}L${x + w * .9} ${y - 9}L${x + w + 2} ${y}L${x + w * .68} ${y}Z`, c('#b93c22'))}
    {[.16, .42].map((k) => r(x + w * k, y + 7, 4, 7, nuit ? LUEUR : '#2f6d9e', k))}{h > 28 && r(x + w * .29, y + 21, 4, 7, nuit ? LUEUR : '#2f6d9e')}
  </>
}
function Moulin({ x, y, s, c }: { x: number; y: number; s: number; c: P }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}>
    {d('M-13 0L-10-44H10L13 0Z', c('#fffaf0'))}{d('M3 0L3-44H10L13 0Z', c('#dcc7d2'))}{d('M-12-43L0-60L12-43Z', c('#3a2a55'))}{r(-3, -13, 6, 13, c('#8a3b1c'))}{r(-3, -33, 5, 6, c('#3a2a55'))}
    <g transform="translate(0 -46)"><g className="ailes">{[0, 90, 180, 270].map((a) => <g key={a} transform={`rotate(${a + 20})`}><rect x="-.8" y="-37" width="1.6" height="37" fill={c('#5a2716')} /><rect x=".8" y="-36" width="7" height="27" fill={c('#fff3d9')} /><path d="M.8-27h7M.8-18h7" stroke={c('#b9793f')} strokeWidth=".8" /></g>)}</g></g>
  </g>
}
const Voile = ({ x, y, s, c, f }: { x: number; y: number; s: number; c: P; f: string }) => <g transform={`translate(${x} ${y}) scale(${s})`}>{d('M1-26C12-16 14-8 13-3H1Z', c('#ffffff'))}{d('M-1-22C-9-14-10-8-10-3H-1Z', c(f))}{d('M-13 0H16L11 6H-8Z', c('#5a2130'))}</g>
const Cypres = ({ x, y, h, c }: { x: number; y: number; h: number; c: P }) => <>{d(`M${x} ${y - h}C${x + h * .17} ${y - h * .5} ${x + h * .15} ${y} ${x} ${y}C${x - h * .15} ${y} ${x - h * .17} ${y - h * .5} ${x} ${y - h}Z`, c('#1f4f48'))}{d(`M${x} ${y - h}C${x + h * .17} ${y - h * .5} ${x + h * .15} ${y} ${x} ${y}Z`, c('#14383a'))}</>

const ES: Scene[] = [
  { lieu: 'Costa Brava', ciel: ['#ffc76b', '#ffe3ac'], encre: '#4a1530', soleil: [270, 104, 38], dessin: (c, nuit) => <>
    {d('M0 172C60 140 120 150 190 160S330 138 400 158V220H0Z', c('#e58a78'))}{d('M210 172C270 138 330 124 400 132V230H200Z', c('#c25a68'))}
    {r(0, 168, 400, 112, c('#1f7fc0'))}{d('M0 196C80 188 150 204 230 196S350 190 400 198V280H0Z', c('#1767a8'))}
    {[[238, 178, 62], [250, 186, 40], [232, 206, 80], [262, 216, 34]].map(([x, y, w]) => <rect key={y} x={x} y={y} width={w} height="3" rx="1.5" fill={c('#ffe9b8')} />)}
    {d('M0 126C42 128 84 150 132 176C156 190 168 206 176 222H0Z', c('#2f6b5c'))}{d('M0 150C40 156 80 176 118 200L128 222H0Z', c('#22524c'))}
    <Maison x={14} y={142} w={34} h={38} c={c} nuit={nuit} /><Maison x={50} y={156} w={30} h={34} c={c} nuit={nuit} /><Maison x={84} y={172} w={32} h={30} c={c} nuit={nuit} /><Maison x={4} y={178} w={38} h={36} c={c} nuit={nuit} /><Maison x={46} y={188} w={34} h={30} c={c} nuit={nuit} />
    {r(30, 108, 13, 36, c('#fffaf0'))}{r(38, 108, 5, 36, c('#e2cfe0'))}{d('M28 108L36.500 95L45 108Z', c('#e0552f'))}{r(33.5, 114, 5, 8, nuit ? LUEUR : '#7a3350')}
    {d('M0 214C70 206 150 212 204 230C160 246 80 250 0 250Z', c('#f6cf8c'))}{d('M0 238C90 246 160 238 204 230C220 252 130 268 0 270Z', c('#1a73b4'))}
    <Voile x={216} y={214} s={1.5} c={c} f="#ff7a52" /><Voile x={336} y={192} s={.8} c={c} f="#ffd873" />
  </> },
  { lieu: 'La Mancha', ciel: ['#6fc3e6', '#d9f0e6'], encre: '#0f2f57', soleil: [92, 96, 30], dessin: (c) => <>
    {d('M0 178C70 156 130 164 200 172S330 150 400 166V280H0Z', c('#c99ab8'))}{d('M0 206C90 164 190 170 260 186S360 190 400 180V280H0Z', c('#f2b23e'))}
    {d('M120 184C190 168 240 178 300 192L400 236V280H60Z', c('#e2902a'))}
    <Moulin x={336} y={186} s={.62} c={c} /><Moulin x={272} y={186} s={.9} c={c} /><Moulin x={168} y={190} s={1.45} c={c} />
    {d('M0 220C80 198 170 214 250 232S360 246 400 236V280H0Z', c('#b9581f'))}{d('M0 246C100 226 200 246 400 262V280H0Z', c('#7c3220'))}
    {[[30, 226], [58, 222], [88, 222], [250, 244], [284, 249], [320, 251]].map(([x, y]) => <g key={x}><ellipse cx={x} cy={y} rx="11" ry="8" fill={c('#4d7a4a')} /><path d={`M${x} ${y - 8}A11 8 0 0 1 ${x} ${y + 8}Z`} fill={c('#2f5a44')} /></g>)}
  </> },
  { lieu: 'Segovia', ciel: ['#ff9f8a', '#ffd9a0'], encre: '#4a123c', soleil: [306, 92, 34], dessin: (c) => <>
    {d('M0 184L60 132L104 160L168 108L232 166L284 134L400 190V280H0Z', c('#a978b8'))}{d('M168 108L232 166L200 200L186 150Z', c('#8a5ca0'))}{d('M60 132L104 160L86 190L74 160Z', c('#8a5ca0'))}
    {d('M0 210C120 184 280 190 400 204V280H0Z', c('#d9689a'))}
    {Array.from({ length: 9 }, (_, i) => { const x = i * 48 - 16; return <g key={i}>
      {d(`M${x} 146H${x + 48}V200H${x + 38}V176A14 14 0 0 0 ${x + 10} 176V200H${x}Z`, c('#f0a248'))}{d(`M${x} 200H${x + 48}V262H${x + 38}V222A14 14 0 0 0 ${x + 10} 222V262H${x}Z`, c('#e58f35'))}
      {d(`M${x + 38} 176V262H${x + 43}V176A19 19 0 0 0 ${x + 24} 157A14 14 0 0 1 ${x + 38} 176Z`, c('#b35c28'))}</g> })}
    {r(0, 140, 400, 8, c('#ffc36e'))}{r(0, 198, 400, 4, c('#ffc36e'))}
    {d('M0 250C110 236 260 262 400 244V280H0Z', c('#6b2556'))}<Cypres x={52} y={258} h={58} c={c} /><Cypres x={76} y={262} h={42} c={c} /><Cypres x={350} y={258} h={64} c={c} />
  </> },
  { lieu: 'Granada', ciel: ['#3c4fb8', '#f5a58c'], encre: '#ffffff', soleil: [80, 122, 26], dessin: (c, nuit) => <>
    {d('M0 178L58 126L96 148L160 84L214 132L262 96L330 150L400 118V240H0Z', c('#8f8ad6'))}{d('M160 84L214 132L196 140L178 124L162 138L146 120L128 130L112 132Z', c('#ffffff'))}{d('M262 96L304 130L286 134L272 122L256 134L240 116Z', c('#ffffff'))}{d('M160 84L214 132L196 140L178 124Z', c('#cfc9f5'))}{d('M58 126L82 140L64 146L48 142L36 146Z', c('#ffffff'))}
    {d('M0 210C100 168 260 176 400 214V280H0Z', c('#2e6a5a'))}
    {r(92, 170, 214, 36, c('#d9663a'))}{r(92, 196, 214, 10, c('#b84a2b'))}{r(110, 146, 38, 58, c('#e87a48'))}{r(136, 146, 12, 58, c('#b84a2b'))}{r(176, 134, 50, 70, c('#e87a48'))}{r(210, 134, 16, 70, c('#b84a2b'))}{r(258, 152, 34, 52, c('#e87a48'))}{r(281, 152, 11, 52, c('#b84a2b'))}
    {[[110, 146, 5], [176, 134, 6], [258, 152, 4]].flatMap(([x, y, n]) => Array.from({ length: n }, (_, i) => r(x + i * 8.6, y - 5, 5, 6, c('#e87a48'), `${x}${i}`)))}
    {[118, 128, 186, 198, 266, 160, 240].map((x, i) => <path key={x} d={`M${x} ${i > 4 ? 190 : 176}v-8a3 3 0 0 1 6 0v8Z`} fill={nuit ? LUEUR : '#6b1f2e'} />)}
    {d('M0 226C110 196 280 200 400 232V280H0Z', c('#1f4f48'))}{[70, 88, 150, 238, 314, 332].map((x, i) => <Cypres key={x} x={x} y={216 + (i % 2) * 6} h={36 + (i % 3) * 9} c={c} />)}
    {d('M0 252C120 232 270 240 400 256V280H0Z', c('#123735'))}
  </> },
]
const EN: Scene[] = [
  { lieu: 'Maine', ciel: ['#8fd6e8', '#fff0c2'], encre: '#0d3350', soleil: [110, 112, 30], dessin: (c, nuit) => <>
    {nuit && d('M286 101L0 60V128Z', '#ffd87355')}
    {r(0, 172, 400, 108, c('#2391b5'))}{d('M0 172C40 162 90 164 140 172Z', c('#5b8aa8'))}{d('M0 204C70 196 140 212 220 204S340 198 400 206V280H0Z', c('#17759c'))}
    {[[60, 184, 70], [84, 192, 40], [48, 214, 60]].map(([x, y, w]) => <rect key={y} x={x} y={y} width={w} height="3" rx="1.5" fill={c('#fff4cf')} />)}
    {d('M176 280C190 238 214 214 246 200L282 184H400V280Z', c('#3b4a6b'))}{d('M246 200L282 184H400V200L320 214L290 250L262 232Z', c('#5f9a6c'))}{d('M290 250L320 214L400 200V280H270Z', c('#2a3452'))}
    {d('M274 186L279 112H299L304 186Z', c('#ffffff'))}{d('M291 186V112H299L304 186Z', c('#cfd9ea'))}{d('M277.500 134L276 157H302L300.500 134Z', c('#e2432f'))}{d('M291 134V157H302L300.500 134Z', c('#b32a20'))}
    {r(275, 108, 28, 5, c('#23304e'))}{r(281, 94, 16, 14, nuit ? LUEUR : '#ffe9a6')}{d('M278 94L289 82L300 94Z', c('#e2432f'))}
    <g transform="translate(314 0)">{r(4, 166, 44, 20, c('#ffffff'))}{r(34, 166, 14, 20, c('#cfd9ea'))}{d('M0 167L12 153H42L52 167Z', c('#e2432f'))}{r(12, 172, 6, 7, nuit ? LUEUR : '#2f6d9e')}{r(23, 172, 6, 7, nuit ? LUEUR : '#2f6d9e')}</g>
    <Voile x={120} y={226} s={1.4} c={c} f="#e2432f" /><Voile x={196} y={186} s={.6} c={c} f="#ffd873" />
  </> },
  { lieu: 'San Francisco', ciel: ['#ffd0a6', '#fff1d8'], encre: '#4d1a1c', soleil: [206, 128, 40], dessin: (c) => <>
    {d('M0 190C70 150 130 162 190 178S320 146 400 172V230H0Z', c('#8fb0b8'))}{d('M250 196C300 150 350 146 400 150V240H240Z', c('#5d8c7b'))}
    {r(0, 198, 400, 82, c('#2c8ea3'))}{d('M0 226C90 218 180 234 270 224S360 224 400 228V280H0Z', c('#1f748c'))}
    {[104, 308].map((x, k) => { const s = k ? .72 : 1, b = 226 - k * 14, h = 150 * s; return <g key={x}>{r(x - 11 * s, b - h, 8 * s, h, c('#d6402b'))}{r(x + 4 * s, b - h, 8 * s, h, c('#a92c22'))}{[.06, .28, .5].map((q) => r(x - 6 * s, b - h + h * q, 12 * s, 7 * s, c('#d6402b'), q))}</g> })}
    <path d="M-20 124Q20 118 102 78Q200 232 305 104Q350 160 410 172" fill="none" stroke={c('#d6402b')} strokeWidth="3.500" />
    {Array.from({ length: 15 }, (_, i) => { const t = (i + 1) / 16, x = (1 - t) ** 2 * 102 + 2 * t * (1 - t) * 200 + t * t * 305, y = (1 - t) ** 2 * 78 + 2 * t * (1 - t) * 232 + t * t * 104; return <path key={i} d={`M${x} ${y}V${190 - (x - 102) * .05}`} stroke={c('#d6402b')} strokeWidth="1" /> })}
    {d('M-10 190L410 170V177L-10 199Z', c('#b9321f'))}
    {d('M0 214C40 202 70 212 110 208C150 200 176 214 220 210C262 204 296 212 400 202V222C300 232 200 222 0 232Z', c('#fff7ea'))}
    {d('M0 236C50 214 90 226 130 252C150 264 160 272 164 280H0Z', c('#3b6b4e'))}{d('M0 256C50 240 90 250 118 280H0Z', c('#274d40'))}<Voile x={262} y={256} s={1.2} c={c} f="#ffd873" />
  </> },
  { lieu: 'New York', ciel: ['#2c49ad', '#ff9d78'], encre: '#ffffff', soleil: [300, 146, 34], dessin: (c, nuit) => <>
    {[[0, 150, 30], [32, 130, 24], [58, 160, 30], [118, 140, 24], [176, 126, 22], [232, 146, 30], [286, 156, 26], [340, 136, 26], [368, 158, 34]].map(([x, y, w]) => r(x, y, w, 100, c('#9a6fae'), x))}
    {([[10, 176, 38], [54, 142, 30], [92, 168, 34], [208, 156, 34], [250, 176, 40], [300, 148, 28], [334, 170, 44]] as const).map(([x, y, w], k) => <g key={x}>{r(x, y, w, 90, c('#4b3f8f'))}{r(x + w * .7, y, w * .3, 90, c('#342c70'))}
      {Array.from({ length: 12 }, (_, i) => (i * 7 + k * 5) % 3 ? r(x + 5 + (i % 3) * (w * .2), y + 9 + Math.floor(i / 3) * 13, 4, 6, nuit || (i + k) % 4 ? LUEUR : '#ff9d78', i) : null)}</g>)}
    {r(134, 128, 60, 130, c('#2a2560'))}{r(142, 104, 44, 30, c('#2a2560'))}{r(150, 88, 28, 20, c('#2a2560'))}{d('M156 88L164 52L172 88Z', c('#2a2560'))}{r(163, 34, 2, 22, c('#2a2560'))}{r(176, 128, 18, 130, c('#1b1845'))}{r(173, 104, 13, 26, c('#1b1845'))}{d('M164 52L172 88H164Z', c('#1b1845'))}
    {Array.from({ length: 28 }, (_, i) => (i * 5) % 7 > 1 ? r(140 + (i % 4) * 9, 136 + Math.floor(i / 4) * 12, 4, 7, LUEUR, i) : null)}
    {r(0, 232, 400, 48, c('#27489f'))}{d('M0 246C90 238 190 254 290 244S370 244 400 248V280H0Z', c('#1b3580'))}
    {[[284, 238, 40], [276, 246, 56], [292, 256, 28], [150, 242, 30], [144, 252, 40]].map(([x, y, w]) => <rect key={`${x}${y}`} x={x} y={y} width={w} height="3" rx="1.5" fill={c('#ffc18a')} />)}<Voile x={70} y={260} s={1.1} c={c} f="#ff9d78" />
  </> },
  { lieu: 'Arizona', ciel: ['#ffb95e', '#ff8a66'], encre: '#4c0f26', soleil: [198, 142, 46], dessin: (c) => <>
    {d('M0 186H60L72 164H150L160 186H250L262 172H400V240H0Z', c('#d9566a'))}
    {d('M18 206L34 184L40 122H96L102 184L122 206Z', c('#b8352f'))}{d('M78 122H96L102 184L122 206H88Z', c('#84202f'))}{d('M264 208L284 182L290 134H346L354 180L384 208Z', c('#b8352f'))}{d('M326 134H346L354 180L384 208H338Z', c('#84202f'))}{d('M356 134H366L370 196H352Z', c('#b8352f'))}
    {[[40, 138, 40], [38, 154, 44], [289, 148, 42], [287, 164, 46]].map(([x, y, w]) => r(x, y, w, 3, c('#e0644a'), `${x}${y}`))}
    {d('M0 204C120 194 280 196 400 204V280H0Z', c('#ee7b3c'))}{d('M194 200H204L268 280H122Z', c('#5a2140'))}{[[197.500, 208, 3, 6], [196.500, 222, 4.500, 10], [195, 242, 7, 18]].map(([x, y, w, h]) => r(x, y, w, h, c('#ffe0a0'), y))}
    {d('M0 236C40 226 80 236 110 280H0Z', c('#c04a30'))}{d('M400 230C350 226 310 246 296 280H400Z', c('#c04a30'))}
    {[[48, 266, 1.200], [346, 268, 1.500]].map(([x, y, s]) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path d="M0 0V-38M0-14H-10V-26M0-10H10V-24" fill="none" stroke={c('#2f6b4f')} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></g>)}
  </> },
]
export const SCENES: Record<Langue, Scene[]> = { en: EN, es: ES }
/** Une étape tous les 3 cours d'anglais et tous les 4 points d'espagnol. */
export const parEtape: Record<Langue, number> = { en: SEANCES_EN.length / EN.length, es: LECONS.length / ES.length }
export const etape = (l: Langue, index: number) => Math.min(SCENES[l].length - 1, Math.max(0, Math.floor(index / parEtape[l])))

/** L'étape en cours dans chaque langue. */
export function useEtapes(): Record<Langue, number> | undefined {
  return useLiveQuery(async () => {
    const es = prochaineEs(await lire<string[]>('leconsAcquises', [])), en = prochainBloc(await lire<string[]>('blocsAnglais', []))
    return { es: etape('es', es ? LECONS.indexOf(es.lecon) : LECONS.length), en: etape('en', en ? SEANCES_EN.indexOf(en.seance) : SEANCES_EN.length) }
  })
}

const ETOILES = Array.from({ length: 34 }, (_, i) => [(i * 149 + (i * i * 31) % 97) % 400, 14 + (i * 61 + (i * i * 17) % 53) % 112, i % 5 ? .8 : 1.4])

export function Affiche({ langue, n, titre }: { langue: Langue; n: number; titre?: string }) {
  const nuit = useTheme() === 'sombre'
  const s = SCENES[langue][n], c: P = nuit ? melange : (h) => h, id = `ciel-${langue}${n}${nuit ? 'n' : ''}`
  const [x, y, R] = s.soleil
  return (
    <svg className="affiche" viewBox="0 0 400 280" preserveAspectRatio="xMidYMax slice" role={titre ? 'img' : undefined} aria-label={titre} aria-hidden={titre ? undefined : true}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={nuit ? CIEL_NUIT[0] : s.ciel[0]} /><stop offset=".72" stopColor={nuit ? HORIZON[langue][n] : s.ciel[1]} /></linearGradient></defs>
      <rect width="400" height="280" fill={`url(#${id})`} />
      {nuit && ETOILES.map(([a, b, q], i) => <circle key={i} cx={a} cy={b} r={q} fill="#fff8e0" />)}
      <g className="astre">{nuit ? <path transform={`translate(${x} ${y - 18}) scale(${R * .7})`} d="M.3-.95A1 1 0 1 0 .95.3A.8.8 0 0 1 .3-.95Z" fill="#fff1c9" /> : <><circle cx={x} cy={y} r={R * 1.35} fill="#fff6d8" opacity=".35" /><circle cx={x} cy={y} r={R} fill="#fff6d8" /></>}</g>
      {s.dessin(c, nuit)}
    </svg>
  )
}

/** Grande affiche en haut d'un écran : le ciel porte le titre. */
export function Heros({ langue, n, titre, sur, grand, droite }: { langue: Langue; n: number; titre: string; sur?: React.ReactNode; grand?: boolean; droite?: React.ReactNode }) {
  const nuit = useTheme() === 'sombre', s = SCENES[langue][n]
  return (
    <header className={`heros${grand ? ' grand-heros' : ''}`} style={{ background: nuit ? CIEL_NUIT[0] : s.ciel[0], color: nuit ? '#fff' : s.encre }}>
      <Affiche key={`${langue}${n}`} langue={langue} n={n} />
      <div className="heros-texte"><div className="heros-haut"><span>{sur}</span>{droite}</div><h1>{titre}</h1></div>
      <span className="lieu">{s.lieu}</span>
    </header>
  )
}

/** En-tête d'une étape du voyage. Les étapes à venir restent dans la brume. */
export function Escale({ langue, n, loin, detail }: { langue: Langue; n: number; loin: boolean; detail: string }) {
  return <div className={`escale-tete${loin ? ' loin' : ''}`}><Affiche langue={langue} n={n} /><div><h3>{SCENES[langue][n].lieu}</h3><small>{detail}</small></div></div>
}

/** Carte postale de fin de séance, oblitérée à la date du jour. */
export function Postale({ langue, n, titre, children }: { langue: Langue; n: number; titre: string; children: React.ReactNode }) {
  useEffect(() => { jouer('fin'); scrollTo(0, 0) }, [])
  const jour = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
  return (
    <div className="postale">
      <div className="postale-image"><Affiche langue={langue} n={n} titre={`Affiche : ${SCENES[langue][n].lieu}`} />
        <svg className="tampon" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /><circle cx="50" cy="50" r="33" /><text x="50" y="47">{jour.split(' ')[0]}</text><text x="50" y="65" className="petit">{jour.split(' ')[1]}</text></svg>
      </div>
      <div className="postale-texte"><p className="doux">{SCENES[langue][n].lieu}</p><h2>{titre}</h2>{children}</div>
    </div>
  )
}
