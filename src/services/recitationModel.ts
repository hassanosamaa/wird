// ─────────────────────────────────────────────────────────────────────────────
// The recognizer that listens to a recitation, kept on the phone.
//
// A Whisper model trained on the Quran (tarteel-ai/whisper-base-ar-quran,
// Apache-2.0), converted for whisper.cpp. It does not travel inside the app:
// the first time the reader opens «سمّع» it is fetched once, beside the
// seerah's videos on the server, and from then on it runs with no network and
// nothing the reader says leaves the phone.
//
// Kept in the app's documents (never the cache, which Android may empty), and
// apart from «التحميلات», which is for recitations to listen to.
// ─────────────────────────────────────────────────────────────────────────────

import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Directory, File, Paths } from 'expo-file-system'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'

/** Bump the name when a new cut of the model is uploaded: the old file is then replaced. */
export const MODEL_URL = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/models/ggml-quran-base.bin'

/** Its size, roughly, for the reader to know what they are fetching. */
export const MODEL_MB = 150

/** Anything smaller is an error page, not a model. */
const MIN_BYTES = 20 * 1024 * 1024

interface State {
  /** The file on the phone, and the link it came from. */
  saved: { url: string; uri: string; size: number } | null
  /** In flight, not persisted: 0–1, or -1 while the size is unknown. */
  progress: number | null
  error: string | null
}

export const useRecitationModel = create<State>()(
  persist(
    () => ({ saved: null, progress: null, error: null }) as State,
    {
      name: 'wird-recitation-model',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ saved: s.saved }),
    },
  ),
)

let handle: AbortController | null = null

function target(): File {
  const dir = new Directory(Paths.document, 'recitation-model')
  if (!dir.exists) dir.create({ intermediates: true })
  const name = MODEL_URL.split('/').pop() ?? 'model.bin'
  return new File(dir, name)
}

/** The model's path on the phone, when it is there, whole, and the current one. */
export function modelPath(): string | null {
  const s = useRecitationModel.getState().saved
  if (!s || s.url !== MODEL_URL || !canStoreFiles()) return null
  try {
    const f = new File(s.uri)
    return f.exists && f.size >= MIN_BYTES ? s.uri : null
  } catch {
    return null
  }
}

/** Fetches the model once. Safe to call twice: the second waits on nothing. */
export async function downloadModel(): Promise<void> {
  if (handle) return
  if (!canStoreFiles()) {
    useRecitationModel.setState({ error: NO_STORAGE_REASON })
    return
  }
  const ctl = new AbortController()
  handle = ctl
  useRecitationModel.setState({ error: null, progress: -1 })
  try {
    // An older cut goes first.
    const old = useRecitationModel.getState().saved
    if (old && old.url !== MODEL_URL) {
      deleteFile(old.uri)
      useRecitationModel.setState({ saved: null })
    }
    const file = target()
    if (file.exists) file.delete()
    const got = await File.downloadFileAsync(MODEL_URL, file, {
      idempotent: true,
      signal: ctl.signal,
      onProgress: ({ bytesWritten, totalBytes }) => {
        useRecitationModel.setState({ progress: totalBytes > 0 ? bytesWritten / totalBytes : -1 })
      },
    })
    if (got.size < MIN_BYTES) {
      deleteFile(got.uri)
      throw new Error('bad file')
    }
    useRecitationModel.setState({ saved: { url: MODEL_URL, uri: got.uri, size: got.size } })
  } catch {
    if (!ctl.signal.aborted) {
      useRecitationModel.setState({ error: 'التحميل ما كملش، اتأكد من النت وجرّب تاني' })
    }
    try { const t = target(); if (t.exists) t.delete() } catch { /* best effort */ }
  } finally {
    handle = null
    useRecitationModel.setState({ progress: null })
  }
}

export function cancelModelDownload(): void {
  handle?.abort()
}

/** Frees the space; «سمّع» fetches it again the next time. */
export function deleteModel(): void {
  const s = useRecitationModel.getState().saved
  if (s) deleteFile(s.uri)
  useRecitationModel.setState({ saved: null })
}

function deleteFile(uri: string) {
  try { const f = new File(uri); if (f.exists) f.delete() } catch { /* already gone */ }
}
