import { create } from 'zustand'
import { answer, type Reply } from '@/chat/engine'

export interface Turn { id: number; asked: string; reply: Reply | null }

/** An answer is ready in a blink; it is given the beat of someone thinking. */
const THINKING = 1300
const rest = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

interface ChatState {
  turns: Turn[]
  ask: (question: string) => Promise<void>
  clear: () => void
}

/**
 * The conversation, for as long as the app is open. Kept nowhere: what is
 * said here may be nobody else's business, and the page promises that.
 */
export const useChat = create<ChatState>()((set, get) => ({
  turns: [],
  ask: async (question) => {
    const asked = question.trim()
    const { turns } = get()
    // One at a time: «كمان» needs the answer before it.
    if (!asked || turns.some((t) => !t.reply)) return
    const before = turns[turns.length - 1]?.reply ?? null
    const id = (turns[turns.length - 1]?.id ?? 0) + 1
    set({ turns: [...turns, { id, asked, reply: null }] })
    const asking = Date.now()
    const reply = await answer(asked, before).catch((): Reply => ({
      parts: [{ k: 'say', text: 'حصلت مشكلة وأنا بدوّر. جرّب تسأل تاني.' }], next: [], more: [],
    }))
    // Someone in danger is not kept waiting for an effect.
    if (reply.parts[0]?.k !== 'urgent') await rest(Math.max(0, THINKING - (Date.now() - asking)))
    set((s) => ({ turns: s.turns.map((t) => (t.id === id ? { ...t, reply } : t)) }))
  },
  clear: () => set({ turns: [] }),
}))
