import { lire } from './db'

let ctx: AudioContext | null = null
/** Petits sons fabriqués sur place : aucun fichier à charger. [fréquence, départ, durée] */
const NOTES = { juste: [[659, 0, 0.09], [988, 0.08, 0.16]], faux: [[233, 0, 0.16]], fin: [[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.12], [1047, 0.3, 0.32]] } as const
export async function jouer(quoi: keyof typeof NOTES) {
  if (!(await lire('sons', true))) return
  navigator.vibrate?.(quoi === 'faux' ? 40 : quoi === 'fin' ? [12, 60, 12] : 12)
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') await ctx.resume()
    for (const [f, t, d] of NOTES[quoi]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), a = ctx.currentTime + t
      o.type = quoi === 'faux' ? 'triangle' : 'sine'; o.frequency.value = f
      g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.09, a + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, a + d)
      o.connect(g).connect(ctx.destination); o.start(a); o.stop(a + d + 0.02)
    }
  } catch { /* pas de son : tant pis, le verdict est à l'écran */ }
}
