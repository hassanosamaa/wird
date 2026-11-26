// ─────────────────────────────────────────────────────────────────────────────
// The very-simple tafsir — «سهل جدًا».
//
// Every ayah explained in plain everyday words, with a short note («لمسة») on
// why a word or form was chosen where the classical tafsirs point one out.
// Written with AI assistance from Al-Muyassar, Al-Mukhtasar, Gharib al-Quran
// and as-Sa'di, and shipped inside the app: no connection, ever.
//
// One asset file per surah. Only the surah being read is opened, and only
// once; nothing is loaded at startup.
// ─────────────────────────────────────────────────────────────────────────────

import { Platform } from 'react-native'
import { Asset } from 'expo-asset'
import { File } from 'expo-file-system'
import { EASY_TAFSIR_FILES } from '@/data/easyTafsirFiles'

export interface EasyAyah {
  /** Ayah number in the surah. */
  a: number
  /** The explanation, in plain words. */
  t: string
  /** Why this word or form — only where there is something worth saying. */
  n?: string
}

const memory = new Map<number, Map<number, EasyAyah>>()

/** Whether this surah has been written yet. */
export function hasEasyTafsir(surahId: number): boolean {
  return EASY_TAFSIR_FILES[surahId] != null
}

/** Reads a bundled text asset (a `.tfs` file) by its module id. */
export async function readTextAsset(mod: number): Promise<string> {
  const asset = Asset.fromModule(mod)
  await asset.downloadAsync()
  const uri = asset.localUri ?? asset.uri
  // On a phone the asset is a file; in the browser preview, a URL.
  if (Platform.OS === 'web') return (await fetch(uri)).text()
  return new File(uri).text()
}

/** The whole surah, keyed by ayah. Null if this surah is not written yet. */
export async function getEasySurah(surahId: number): Promise<Map<number, EasyAyah> | null> {
  const hit = memory.get(surahId)
  if (hit) return hit
  const mod = EASY_TAFSIR_FILES[surahId]
  if (mod == null) return null
  const rows = JSON.parse(await readTextAsset(mod)) as EasyAyah[]
  const map = new Map(rows.map((r) => [r.a, r]))
  memory.set(surahId, map)
  return map
}

/** One ayah's explanation, or null. */
export async function getEasyAyah(surahId: number, ayahNum: number): Promise<EasyAyah | null> {
  return (await getEasySurah(surahId))?.get(ayahNum) ?? null
}
