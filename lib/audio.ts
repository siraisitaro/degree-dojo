import {
  type ChordId, type Degree, type Voicing,
  SEMIS, resolvePath, tonicMidi, voiceAll,
} from './theory'

export interface Note {
  midi: number
  at: number
  dur: number
  gain: number
  /** 省略時は鍵盤。lead はメロディ、残りは打楽器で midi を使わない */
  inst?: 'lead' | 'kick' | 'snare' | 'hat'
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

// ---- 流し（バンド伴奏） ----

export type Style = 'block' | 'arp' | 'strum'
export interface Band {
  style: Style
  /** 0〜1 の乱数列。聴き直しても同じメロディになるよう、問題ごとに持っておく */
  lead: number[]
}

export const newBand = (rand = Math.random): Band => ({
  style: (['block', 'arp', 'strum'] as const)[Math.floor(rand() * 3)],
  lead: Array.from({ length: 32 }, rand),
})

/** 1コード1小節で4コードを2周。steps は小節の頭 */
export function bandPhrase(key: number, ids: ChordId[], seventh: boolean, bpm: number, band: Band, withLead: boolean): Phrase {
  const b = 60 / bpm
  const loop = [...ids, ...ids]
  const cad = cadenceVoicings(key)
  const notes: Note[] = []
  voiceAll(key, loop, seventh, cad[cad.length - 1]).forEach((v, bar) => {
    const t = bar * 4 * b
    const add = (midi: number, beat: number, len: number, gain: number, inst?: Note['inst']) =>
      notes.push({ midi, at: t + beat * b, dur: len * b, gain, inst })

    for (const [beat, len] of [[0, 1.4], [1.5, 0.5], [2, 1.8]]) add(v.bass, beat, len, 0.32)

    const up = v.upper
    if (band.style === 'block') {
      for (const m of up) {
        add(m, 0, 1.9, 0.13)
        add(m, 2, 1.8, 0.1)
      }
    } else if (band.style === 'arp') {
      const order = [...up, ...up.slice(1, -1).reverse()]
      for (let i = 0; i < 8; i++) add(order[i % order.length], i / 2, 1.2, 0.15)
    } else {
      for (const beat of [0, 1, 1.5, 2.5, 3, 3.5]) up.forEach((m, i) => add(m, beat + i * 0.02, 0.45, beat === 0 ? 0.12 : 0.08))
    }

    if (withLead) {
      const r = band.lead.slice((bar % 4) * 8, (bar % 4) * 8 + 8)
      const beats = r[0] < 0.5 ? [0, 1.5, 2.5] : [0.5, 1, 2, 3]
      beats.forEach((beat, i) => add(up[Math.floor(r[i + 1] * up.length)] + 12, beat, 0.9, 0.12, 'lead'))
    }

    for (let i = 0; i < 8; i++) add(0, i / 2, 0.1, i % 2 ? 0.035 : 0.05, 'hat')
    for (const beat of [0, 2]) add(0, beat, 0.2, 0.42, 'kick')
    for (const beat of [1, 3]) add(0, beat, 0.2, 0.16, 'snare')
  })
  return { notes, steps: loop.map((_, i) => i * 4 * b), length: (loop.length * 4 + 0.5) * b }
}

/** 1の候補の音。低音を重ねて、土台らしく鳴らす */
export function rootPhrase(key: number, degree: Degree, beat: number): Phrase {
  const midi = tonicMidi(key) + SEMIS[degree]
  const note = { midi, at: 0, dur: beat * 1.3, gain: 0.32 }
  return { notes: [note, { ...note, midi: midi - 12, gain: 0.22 }], steps: [0], length: beat * 1.5 }
}

// ---- 発音 ----

let ctx: AudioContext | null = null
let wave: PeriodicWave | null = null
let out: AudioNode | null = null
let noise: AudioBuffer | null = null
let current: { bus: GainNode; sources: AudioScheduledSourceNode[] } | null = null

function ensure(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext()
    // エレピ寄りの倍音。低音も2・3倍音で小さいスピーカーから聴こえる
    const imag = new Float32Array([0, 1, 0.5, 0.28, 0.12, 0.07, 0.04, 0.02])
    wave = ctx.createPeriodicWave(new Float32Array(imag.length), imag)
    const comp = ctx.createDynamicsCompressor()
    comp.connect(ctx.destination)
    out = comp
    noise = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  return ctx
}

/** 停止のたびに進む番号。再生準備中に止められたかを判定する */
let generation = 0

export function stop() {
  generation++
  if (!ctx || !current) return
  const { bus, sources } = current
  current = null
  const t = ctx.currentTime
  bus.gain.setValueAtTime(1, t)
  bus.gain.linearRampToValueAtTime(0, t + 0.04)
  for (const s of sources) s.stop(t + 0.05)
}

function drum(c: AudioContext, bus: AudioNode, inst: 'kick' | 'snare' | 'hat', t: number, gain: number): AudioScheduledSourceNode {
  const env = c.createGain()
  const len = { kick: 0.22, snare: 0.16, hat: 0.05 }[inst]
  env.gain.setValueAtTime(gain, t)
  env.gain.exponentialRampToValueAtTime(0.001, t + len)
  env.connect(bus)
  if (inst === 'kick') {
    const osc = c.createOscillator()
    osc.frequency.setValueAtTime(150, t)
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12)
    osc.connect(env)
    osc.start(t)
    osc.stop(t + len)
    return osc
  }
  const src = c.createBufferSource()
  src.buffer = noise
  const hp = c.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = inst === 'hat' ? 8000 : 1500
  src.connect(hp).connect(env)
  src.start(t)
  src.stop(t + len)
  return src
}

/** 音が耳に届くまでの遅れ（秒）。画面の点灯を音に合わせるために使う */
export const latency = () => 0.05 + (ctx?.outputLatency || 0)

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
  const sources = phrase.notes.map(({ midi, at, dur, gain, inst }) => {
    if (inst && inst !== 'lead') return drum(c, bus, inst, t0 + at, gain)
    const freq = 440 * 2 ** ((midi - 69) / 12)
    const osc = c.createOscillator()
    if (inst === 'lead') osc.type = 'triangle'
    else osc.setPeriodicWave(wave!)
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
  current = { bus, sources }
}

export const BEAT = { slow: 1.35, normal: 1.0, fast: 0.72 } as const
