import {
  type ChordId, type Degree, type Voicing,
  SEMIS, resolvePath, tonicMidi, voiceAll,
} from './theory'

export interface Note {
  midi: number
  at: number
  dur: number
  gain: number
}

export interface Phrase {
  notes: Note[]
  /** 各コード(音)の開始時刻。画面の点灯に使う */
  steps: number[]
  length: number
}

const BASS = 0.34
const UPPER = 0.17

export function chordPhrase(voicings: Voicing[], beat: number): Phrase {
  const notes: Note[] = []
  voicings.forEach((v, i) => {
    const at = i * beat
    const dur = i === voicings.length - 1 ? beat * 1.5 : beat
    notes.push({ midi: v.bass, at, dur, gain: BASS })
    for (const m of v.upper) notes.push({ midi: m, at, dur, gain: UPPER })
  })
  return { notes, steps: voicings.map((_, i) => i * beat), length: (voicings.length + 0.5) * beat }
}

export function melodyPhrase(midis: number[], beat: number): Phrase {
  return {
    notes: midis.map((midi, i) => ({ midi, at: i * beat, dur: i === midis.length - 1 ? beat * 1.8 : beat, gain: 0.4 })),
    steps: midis.map((_, i) => i * beat),
    length: (midis.length + 0.8) * beat,
  }
}

/** キーを耳に入れるための 1→4→5→1 */
export const CADENCE: ChordId[] = ['1', '4', '5', '1']
export const cadenceVoicings = (key: number) => voiceAll(key, CADENCE)
export const cadencePhrase = (key: number, beat: number) => chordPhrase(cadenceVoicings(key), beat * 0.5)

/** 同じキーが続くときの短い基準音。1のコードだけ */
export const homePhrase = (key: number, beat: number) => chordPhrase(cadenceVoicings(key).slice(-1), beat * 0.5)

/** コードの土台だけ。小さいスピーカーでも聴こえるよう1オクターブ上を重ねる */
export function bassPhrase(key: number, ids: ChordId[], beat: number): Phrase {
  const p = chordPhrase(voiceAll(key, ids).map((v) => ({ ...v, upper: [] })), beat)
  return { ...p, notes: p.notes.flatMap((n) => [n, { ...n, midi: n.midi + 12, gain: 0.26 }]) }
}

/** 問題のコード。カデンツの最後の「1」から自然につながる形で鳴らす */
export function questionPhrase(key: number, ids: ChordId[], seventh: boolean, beat: number): Phrase {
  const cad = cadenceVoicings(key)
  return chordPhrase(voiceAll(key, ids, seventh, cad[cad.length - 1]), beat)
}

export const notePhrase = (key: number, degree: Degree, octave: number, beat: number) =>
  melodyPhrase([tonicMidi(key) + SEMIS[degree] + 12 * octave], beat)

export const resolvePhrase = (key: number, degree: Degree, octave: number, beat: number) =>
  melodyPhrase(resolvePath(degree).map((s) => tonicMidi(key) + s + 12 * octave), beat * 0.45)

// ---- 発音 ----

let ctx: AudioContext | null = null
let wave: PeriodicWave | null = null
let out: AudioNode | null = null
let current: { bus: GainNode; oscs: OscillatorNode[] } | null = null

function ensure(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext()
    // エレピ寄りの倍音。低音も2・3倍音で小さいスピーカーから聴こえる
    const imag = new Float32Array([0, 1, 0.5, 0.28, 0.12, 0.07, 0.04, 0.02])
    wave = ctx.createPeriodicWave(new Float32Array(imag.length), imag)
    const comp = ctx.createDynamicsCompressor()
    comp.connect(ctx.destination)
    out = comp
  }
  return ctx
}

/** 停止のたびに進む番号。再生準備中に止められたかを判定する */
let generation = 0

export function stop() {
  generation++
  if (!ctx || !current) return
  const { bus, oscs } = current
  current = null
  const t = ctx.currentTime
  bus.gain.setValueAtTime(1, t)
  bus.gain.linearRampToValueAtTime(0, t + 0.04)
  for (const o of oscs) o.stop(t + 0.05)
}

/** 前の音を止めて鳴らす */
export async function play(phrase: Phrase): Promise<void> {
  const c = ensure()
  stop()
  const mine = generation
  if (c.state !== 'running') await c.resume()
  if (mine !== generation) return
  const bus = c.createGain()
  bus.connect(out!)
  const t0 = c.currentTime + 0.05
  const oscs = phrase.notes.map(({ midi, at, dur, gain }) => {
    const freq = 440 * 2 ** ((midi - 69) / 12)
    const osc = c.createOscillator()
    osc.setPeriodicWave(wave!)
    osc.frequency.value = freq
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    const t = t0 + at
    lp.frequency.setValueAtTime(Math.min(freq * 8, 9000), t)
    lp.frequency.exponentialRampToValueAtTime(Math.min(freq * 3, 6000), t + 0.5)
    const env = c.createGain()
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(gain, t + 0.008)
    env.gain.exponentialRampToValueAtTime(gain * 0.45, t + dur * 0.85)
    env.gain.linearRampToValueAtTime(0, t + dur + 0.06)
    osc.connect(lp).connect(env).connect(bus)
    osc.start(t)
    osc.stop(t + dur + 0.08)
    return osc
  })
  current = { bus, oscs }
}

export const BEAT = { slow: 1.35, normal: 1.0, fast: 0.72 } as const
