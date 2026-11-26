// One-time build step: combines each assets/tazkiyah/<id>/metadata.json +
// chapters/*.json into a single assets/tazkiyah/<id>.combined.json, so the
// app can `import` one file per book instead of one per chapter — Metro
// cannot resolve a `require()` path built at runtime, only ones written out
// by hand, and up to 191 of those per book is not something to type by hand.
import { readFileSync, readdirSync, writeFileSync, statSync } from 'fs'
import { join } from 'path'

const ROOT = join(import.meta.dirname, '..', 'assets', 'tazkiyah')
const SKIP = new Set(['riyad_al_salihin']) // superseded by the complete riyad-salihin.json

const dirs = readdirSync(ROOT).filter((name) => {
  if (SKIP.has(name)) return false
  try { return statSync(join(ROOT, name)).isDirectory() } catch { return false }
})

for (const id of dirs) {
  const meta = JSON.parse(readFileSync(join(ROOT, id, 'metadata.json'), 'utf8'))
  const chapters = []
  for (let n = 1; n <= meta.chapter_count; n++) {
    const raw = JSON.parse(readFileSync(join(ROOT, id, 'chapters', `${n}.json`), 'utf8'))
    chapters.push({
      chapterId: raw.chapter_id,
      titleAr: raw.title_ar || `الباب ${n}`,
      entries: (raw.entries ?? []).map((e) => e.text_ar).filter(Boolean),
    })
  }

  const combined = {
    id: meta.id,
    titleAr: meta.title_ar,
    titleEn: meta.title_en,
    authorAr: meta.author_ar,
    authorEn: meta.author_en,
    chapters,
  }

  const out = join(ROOT, `${id}.combined.json`)
  writeFileSync(out, JSON.stringify(combined))
  console.log(id, '->', chapters.length, 'chapters,', JSON.stringify(combined).length, 'bytes')
}
