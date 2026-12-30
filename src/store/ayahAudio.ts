import { create } from 'zustand'
import { appVisible } from '@/appVisible'
import { askDownload, MB } from '@/downloadConsent'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  countSaved, deleteAll, downloadAll, TOTAL_AYAHS, VOICES, DEFAULT_VOICE, voiceOf, type VoiceId,
} from '@/services/ayahAudio'

type Status = 'idle' | 'downloading' | 'done'

export interface VoiceProgress {
  status: Status
  done: number
  failed: number
}

const IDLE: VoiceProgress = { status: 'idle', done: 0, failed: 0 }

interface AyahAudioState {
  /** The reciter the mushaf recites in. */
  voice: VoiceId
  /** How much of each reciter is on the device. */
  byVoice: Partial<Record<VoiceId, VoiceProgress>>
  total: number
  setVoice: (voice: VoiceId) => void
  /** Reads how much is on the device; cheap enough to call when a screen opens. */
  refresh: () => void
  /** Asks first, then fetches every ayah not here yet. */
  start: (voice: VoiceId) => Promise<void>
  pause: (voice: VoiceId) => void
  remove: (voice: VoiceId) => void
}

/** How long a count of what is on the disk is trusted before counting again. */
const REFRESH_EVERY_MS = 60_000
let lastRefresh = 0

// Lives here rather than in a screen so a download carries on across them —
// one per reciter, so two can be fetched side by side.
const controllers = new Map<VoiceId, AbortController>()

export const useAyahAudio = create<AyahAudioState>()(
  persist(
    (set, get) => {
      const patch = (voice: VoiceId, next: Partial<VoiceProgress>) =>
        set((s) => ({
          byVoice: { ...s.byVoice, [voice]: { ...IDLE, ...s.byVoice[voice], ...next } },
        }))
      const settled = (voice: VoiceId, failed = 0) => {
        const done = countSaved(voice)
        patch(voice, { done, failed, status: done >= TOTAL_AYAHS ? 'done' : 'idle' })
      }

      return {
        voice: DEFAULT_VOICE,
        byVoice: {},
        total: TOTAL_AYAHS,

        setVoice: (voice) => set({ voice }),

        refresh: () => {
          // Counted once a minute at most: the page opening again soon after
          // shows what was counted before.
          if (Date.now() - lastRefresh < REFRESH_EVERY_MS) return
          lastRefresh = Date.now()
          // After the page has drawn, one reciter per frame, so opening it
          // never waits on the disk.
          let i = 0
          const next = () => {
            const v = VOICES[i++]
            if (!v) return
            if (get().byVoice[v.id]?.status !== 'downloading') {
              settled(v.id, get().byVoice[v.id]?.failed ?? 0)
            }
            setTimeout(next, 16)
          }
          // Two frames: the page is on screen before the first count.
          requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(next, 50)))
        },

        start: async (voice) => {
          if (get().byVoice[voice]?.status === 'downloading') return
          const v = voiceOf(voice)
          const left = 1 - countSaved(voice) / TOTAL_AYAHS
          const agreed = await askDownload({
            what: `المصحف كله بصوت ${v.name}`,
            bytes: Math.max(MB, v.approxMB * left * MB),
            note: 'الأفضل تكون على واي فاي.',
          })
          if (!agreed || get().byVoice[voice]?.status === 'downloading') return
          const controller = new AbortController()
          controllers.set(voice, controller)
          const signal = controller.signal
          patch(voice, { status: 'downloading', failed: 0 })
          downloadAll(voice, (done) => { if (appVisible()) patch(voice, { done }) }, signal)
            .then(({ failed }) => {
              if (signal.aborted) return
              controllers.delete(voice)
              settled(voice, failed)
            })
            .catch(() => patch(voice, { status: 'idle' }))
        },

        pause: (voice) => {
          controllers.get(voice)?.abort()
          controllers.delete(voice)
          settled(voice)
        },

        remove: (voice) => {
          lastRefresh = 0
          controllers.get(voice)?.abort()
          controllers.delete(voice)
          deleteAll(voice)
          patch(voice, { ...IDLE })
        },
      }
    },
    {
      name: 'islamic-ayah-voice',
      storage: createJSONStorage(() => AsyncStorage),
      // Only the choice is kept; what is on disk is read back from the disk.
      partialize: (s) => ({ voice: s.voice }),
    }
  )
)

/** How much of one reciter is on the device. */
export function useVoiceProgress(voice: VoiceId): VoiceProgress {
  return useAyahAudio((s) => s.byVoice[voice]) ?? IDLE
}
