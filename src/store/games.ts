import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { WORLDS, type WorldId } from '@/games/worlds'

interface GamesState {
  /** Best stars per stage id; a stage with an entry has been passed. */
  stars: Record<string, number>
  /** The name written on the certificates. */
  name: string
  /** When each world was finished, epoch ms. */
  finishedAt: Partial<Record<WorldId, number>>
  record: (stageId: string, stars: number) => void
  setName: (name: string) => void
}

export const useGames = create<GamesState>()(
  persist(
    (set, get) => ({
      stars: {},
      name: '',
      finishedAt: {},
      record: (stageId, stars) => {
        const best = Math.max(get().stars[stageId] ?? 0, stars)
        const next = { ...get().stars, [stageId]: best }
        // The world's last stage passed for the first time: that is the day on its certificate.
        const world = WORLDS.find((w) => w.stages.some((s) => s.id === stageId))
        const finishedAt = { ...get().finishedAt }
        if (world && !finishedAt[world.id] && world.stages.every((s) => next[s.id] != null)) {
          finishedAt[world.id] = Date.now()
        }
        set({ stars: next, finishedAt })
      },
      setName: (name) => set({ name }),
    }),
    { name: 'wird-games', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

/**
 * A world opens once the one before it is finished: القرآن, then الأنبياء,
 * then السيرة, الحديث and العبادات. The first is always open.
 */
export function worldOpen(stars: Record<string, number>, worldId: WorldId): boolean {
  const i = WORLDS.findIndex((w) => w.id === worldId)
  if (i <= 0) return true
  return worldProgress(stars, WORLDS[i - 1].id).done
}

/** A stage opens once the one before it is passed, in a world that is open; the first is open with its world. */
export function isOpen(stars: Record<string, number>, worldId: WorldId, index: number): boolean {
  if (!worldOpen(stars, worldId)) return false
  if (index === 0) return true
  const world = WORLDS.find((w) => w.id === worldId)
  const prev = world?.stages[index - 1]
  return !!prev && stars[prev.id] != null
}

export function worldProgress(stars: Record<string, number>, worldId: WorldId) {
  const world = WORLDS.find((w) => w.id === worldId)!
  const passed = world.stages.filter((s) => stars[s.id] != null).length
  const earned = world.stages.reduce((sum, s) => sum + (stars[s.id] ?? 0), 0)
  return { passed, total: world.stages.length, earned, max: world.stages.length * 3, done: passed === world.stages.length }
}
