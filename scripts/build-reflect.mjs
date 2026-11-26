/*
 * Fetches the verses behind "التأمل حسب الحال" and writes src/data/reflect.json.
 *
 * The texts are never typed by hand. Every ayah is pulled from
 * api.alquran.cloud in the quran-uthmani edition — the same edition and the
 * same host the mushaf screen reads — so what the feature shows is byte for
 * byte what the reader sees when they open the surah itself.
 *
 * Bundling the result rather than fetching at runtime is deliberate: the whole
 * point of the feature is to be two taps away, and a reader reaching for it at
 * four in the morning on a dead connection should still get an answer.
 *
 *   node scripts/build-reflect.mjs
 *
 * Re-run it only when the table in src/reflect.ts changes.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TABLE = path.join(ROOT, 'src', 'reflect.ts')
const OUT = path.join(ROOT, 'src', 'data', 'reflect.json')
const EDITION = 'quran-uthmani'

/** Every `{ surah: N, ayah: M }` the mood table names, in order, deduped. */
function refsFromTable() {
  const src = fs.readFileSync(TABLE, 'utf8')
  const found = []
  const seen = new Set()
  for (const m of src.matchAll(/\{\s*surah:\s*(\d+),\s*ayah:\s*(\d+)\s*\}/g)) {
    const key = m[1] + ':' + m[2]
    if (seen.has(key)) continue
    seen.add(key)
    found.push({ surah: Number(m[1]), ayah: Number(m[2]) })
  }
  return found
}

async function fetchAyah({ surah, ayah }) {
  const url = `https://api.alquran.cloud/v1/ayah/${surah}:${ayah}/${EDITION}`
  const r = await fetch(url, { headers: { accept: 'application/json' } })
  if (!r.ok) throw new Error(`${surah}:${ayah} — HTTP ${r.status}`)
  const body = await r.json()
  const d = body?.data
  if (!d?.text) throw new Error(`${surah}:${ayah} — no text in the response`)

  // The edition prefixes al-Fatihah and the openings with a BOM now and then.
  const text = String(d.text).replace(/^﻿/u, '').trim()

  return {
    surah,
    ayah,
    text,
    surahName: String(d.surah?.name ?? '').replace(/^سُورَةُ\s*/u, '').trim(),
    // Kept so a mismatch between the table and the edition is visible.
    numberInQuran: d.number ?? null,
  }
}

const refs = refsFromTable()
if (refs.length === 0) {
  console.error('No verse references found in src/reflect.ts — nothing to build.')
  process.exit(1)
}

console.log(`Fetching ${refs.length} verses from ${EDITION}…`)

const verses = {}
let failed = 0
for (const ref of refs) {
  try {
    const v = await fetchAyah(ref)
    verses[`${ref.surah}:${ref.ayah}`] = v
    console.log(`  ok  ${ref.surah}:${ref.ayah}  ${v.surahName}  (${v.text.length} chars)`)
  } catch (err) {
    failed++
    console.error(`  FAIL ${ref.surah}:${ref.ayah} — ${err.message}`)
  }
}

if (failed > 0) {
  console.error(`\n${failed} verse(s) could not be fetched. Nothing was written.`)
  process.exit(1)
}

const out = {
  edition: EDITION,
  source: 'api.alquran.cloud/v1',
  built: new Date().toISOString().slice(0, 10),
  verses,
}

fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n', 'utf8')
console.log(`\nWrote ${Object.keys(verses).length} verses to src/data/reflect.json`)
