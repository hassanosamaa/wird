// ─────────────────────────────────────────────────────────────────────────────
// Turns a recorded recitation into words, on the phone.
//
// whisper.rn runs the model; whisper.cpp inside it takes the audio thirty
// seconds at a time, so a long passage is heard whole. The words are compared
// with the mushaf afterwards (`@/recitationCheck`), never given to the model
// beforehand: told what to expect, it would hear the right words even where
// the reader said wrong ones.
// ─────────────────────────────────────────────────────────────────────────────

import type { WhisperContext } from 'whisper.rn/index'
import { modelPath } from '@/services/recitationModel'

/** What the model hears at. */
export const MODEL_RATE = 16000

let context: WhisperContext | null = null
let contextPath: string | null = null
let loading: Promise<WhisperContext> | null = null

/** The model, loaded once and kept while the screen is open. */
async function getContext(): Promise<WhisperContext> {
  const path = modelPath()
  if (!path) throw new Error('no model')
  if (context && contextPath === path) return context
  if (loading) return loading
  loading = (async () => {
    // Loaded here and not at the top: the native module is only in builds
    // that carry it, and the rest of the app must not fail without it.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { initWhisper } = require('whisper.rn/index') as typeof import('whisper.rn/index')
    if (context) await context.release().catch(() => {})
    const ctx = await initWhisper({ filePath: path })
    context = ctx
    contextPath = path
    return ctx
  })()
  try {
    return await loading
  } finally {
    loading = null
  }
}

/** Loads the model ahead of the first recitation, so the wait is not after it. */
export function warmUp(): void {
  void getContext().catch(() => {})
}

/** Lets go of the model's memory when the screen closes. */
export async function releaseListener(): Promise<void> {
  const ctx = context
  context = null
  contextPath = null
  await ctx?.release().catch(() => {})
}

/**
 * Whether this build carries the recognizer at all. Asked of the native
 * registry itself: the JavaScript half is always bundled, and on a build
 * made before it the native half is simply missing.
 */
export function listenerAvailable(): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { TurboModuleRegistry } = require('react-native') as typeof import('react-native')
    return TurboModuleRegistry.get('RNWhisper') != null
  } catch {
    return false
  }
}

/**
 * The microphone's samples brought to 16 kHz mono.
 *
 * A whole-number ratio (48 kHz → 16 kHz, the usual case) averages each run
 * of samples, which also takes off what lies above the new rate; any other
 * ratio is interpolated.
 */
export function toModelRate(samples: Float32Array, rate: number, channels = 1): Float32Array {
  let mono = samples
  if (channels > 1) {
    mono = new Float32Array(Math.floor(samples.length / channels))
    for (let i = 0; i < mono.length; i++) {
      let sum = 0
      for (let c = 0; c < channels; c++) sum += samples[i * channels + c]
      mono[i] = sum / channels
    }
  }
  if (rate === MODEL_RATE) return mono
  const ratio = rate / MODEL_RATE
  const out = new Float32Array(Math.floor(mono.length / ratio))
  if (Number.isInteger(ratio)) {
    for (let i = 0; i < out.length; i++) {
      let sum = 0
      for (let k = 0; k < ratio; k++) sum += mono[i * ratio + k]
      out[i] = sum / ratio
    }
    return out
  }
  for (let i = 0; i < out.length; i++) {
    const x = i * ratio
    const j = Math.floor(x)
    const f = x - j
    out[i] = mono[j] * (1 - f) + (mono[j + 1] ?? mono[j]) * f
  }
  return out
}

export interface Listening {
  promise: Promise<string>
  stop: () => void
}

/** What was said, as text, from 16 kHz samples. `onProgress` gets 0–100. */
export function hear(samples: Float32Array, onProgress?: (p: number) => void): Listening {
  let stopFn: (() => Promise<void>) | null = null
  let stopped = false
  const promise = (async () => {
    const ctx = await getContext()
    if (stopped) return ''
    const job = ctx.transcribeData(samples.buffer.slice(samples.byteOffset, samples.byteOffset + samples.byteLength) as ArrayBuffer, {
      language: 'ar',
      maxThreads: 4,
      // Five readings weighed, not the first word taken each time. On Ayat
      // al-Kursi this took the words misheard from five to one, with the
      // short ayat unchanged; it costs some seconds more to listen back.
      beamSize: 5,
      onProgress,
    })
    stopFn = job.stop
    const { result } = await job.promise
    return result.replace(/<\|[^|]*\|>/g, '').trim()
  })()
  return {
    promise,
    stop: () => {
      stopped = true
      void stopFn?.()
    },
  }
}
