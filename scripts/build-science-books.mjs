// Splits each «علوم شرعية» book into what ships in the app and what is sold.
//
//   content/sciences/<id>/book.json        the whole book, as written (source —
//                                          kept out of the repo: put it back here
//                                          to rebuild, then delete it again)
//   assets/sciences/<id>/book.json         in the app: the first chapter whole,
//                                          the rest as titles only (offline, free)
//   r2/sciences/<id>/v<N>/chapters.json    the rest of the book, uploaded to R2
//                                          and downloaded once the book is bought
//
// Before splitting, each book is enriched — from its own text and nothing else:
//   · every ayah gets its «التفسير الميسر» (scripts/science-content/<id>.tafsir.json,
//     fetched once from api.alquran.cloud, edition ar.muyassar, when missing);
//   · every chapter gets its «رحلة الافتتاح»: an ayah of the chapter and its
//     tafsir, the chapter's question and first paragraph, its mind map's
//     branches as the columns, and the first lesson's question to reflect on.
//     scripts/science-content/<id>.journeys.json can set any part by hand.
//
// Run: node scripts/build-science-books.mjs
// Then upload r2/sciences/… to the bucket under the same path. Bump VERSION
// whenever the paid chapters change, so phones fetch them again.

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const VERSION = 2
const FREE = 1 // chapters free, by order

import { existsSync } from 'node:fs'
if (!existsSync('content/sciences')) {
  console.error('Put each whole book at content/sciences/<id>/book.json first.')
  process.exit(1)
}

const AR = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d])
const ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر']

/** «التفسير الميسر» for every ayah the book quotes, fetched once and kept. */
async function tafsirFor(id, book) {
  const file = join('scripts/science-content', `${id}.tafsir.json`)
  const kept = existsSync(file)
    ? JSON.parse(readFileSync(file, 'utf8'))
    : { source: 'التفسير الميسر — مجمع الملك فهد لطباعة المصحف الشريف', edition: 'ar.muyassar (api.alquran.cloud)', ayat: {} }
  let fetched = 0
  for (const c of book.chapters) for (const l of c.lessons) for (const e of l.evidence ?? []) {
    if (e.type !== 'quran' || !e.surah) continue
    for (let a = e.ayahFrom; a <= (e.ayahTo ?? e.ayahFrom); a++) {
      const key = `${e.surah}:${a}`
      if (kept.ayat[key]) continue
      const r = await fetch(`https://api.alquran.cloud/v1/ayah/${key}/ar.muyassar`)
      kept.ayat[key] = (await r.json()).data.text
      fetched++
    }
  }
  if (fetched) writeFileSync(file, JSON.stringify(kept, null, 1))
  return kept
}

/** An ayah's tafsir: its verses' texts, each said once (the tafsir joins some). */
function tafsirText(e, t) {
  const parts = []
  for (let a = e.ayahFrom; a <= (e.ayahTo ?? e.ayahFrom); a++) {
    const x = t.ayat[`${e.surah}:${a}`]
    if (x && !parts.includes(x)) parts.push(x)
  }
  return parts.join(' ')
}

/** A chapter's opening, made of its own parts. */
function journeyFor(c, hand = {}) {
  const ayat = c.lessons.flatMap((l) => (l.evidence ?? []).map((e, i) => ({ e, key: `${l.id}#${i}` })))
    .filter((x) => x.e.type === 'quran' && x.e.tafsir)
  const words = (x) => (x.e.textVocalized ?? x.e.text).split(/\s+/).length
  // The ayah to watch the sky with: one the screen can hold with its tafsir.
  const pick = ayat.find((x) => x.key === hand.look?.evidence)
    ?? ayat.find((x) => words(x) <= 16 && x.e.tafsir.length <= 320)
    ?? [...ayat].sort((a, b) => a.e.tafsir.length - b.e.tafsir.length)[0]
  const first = c.lessons[0]
  const branches = (c.mindmap?.children ?? []).slice(0, 6)
  return {
    title: `الباب ${ORD[c.order - 1] ?? AR(c.order)}: ${c.title}`,
    look: pick
      ? { words: (pick.e.textVocalized ?? pick.e.text).split(/\s+/), reference: pick.e.reference, line: pick.e.tafsir, lineSource: 'التفسير الميسر' }
      : undefined,
    think: { title: c.question, text: first.explanation?.[0] ?? c.summary },
    believe: hand.believe ?? {
      title: c.summary,
      pillars: branches.map((b) => ({ short: b.label, name: b.label, line: (b.children ?? []).map((x) => x.label).join('، ') })),
      done: (c.takeaways ?? []).join(' '),
      doneSource: '',
    },
    reflect: first.reflection ?? c.question,
    firstLesson: first.id,
  }
}

for (const id of readdirSync('content/sciences')) {
  const book = JSON.parse(readFileSync(join('content/sciences', id, 'book.json'), 'utf8'))
  const tafsir = await tafsirFor(id, book)
  const handFile = join('scripts/science-content', `${id}.journeys.json`)
  const hand = existsSync(handFile) ? JSON.parse(readFileSync(handFile, 'utf8')) : {}
  book.tafsirSource = tafsir.source
  for (const c of book.chapters) {
    for (const l of c.lessons) for (const e of l.evidence ?? []) {
      if (e.type === 'quran' && e.surah) e.tafsir = tafsirText(e, tafsir)
    }
    c.journey = journeyFor(c, hand[c.id])
  }
  const free = (c) => c.order <= FREE

  const shell = (c) => ({
    id: c.id,
    order: c.order,
    title: c.title,
    question: c.question,
    summary: c.summary,
    image: c.image,
    locked: true,
    lessons: c.lessons.map((l) => ({ id: l.id, title: l.title })),
  })
  const freeIds = new Set(book.chapters.filter(free).map((c) => c.id))

  const app = {
    ...book,
    paidVersion: VERSION,
    chapters: book.chapters.map((c) => (free(c) ? c : shell(c))),
    glossary: (book.glossary ?? []).filter((g) => !g.chapterId || freeIds.has(g.chapterId)),
    relations: (book.relations ?? []).filter((r) => freeIds.has(r.from) && freeIds.has(r.to)),
  }
  const paid = {
    bookId: book.book.id,
    version: VERSION,
    chapters: book.chapters.filter((c) => !free(c)),
    glossary: book.glossary ?? [],
    relations: book.relations ?? [],
  }

  mkdirSync(join('assets/sciences', id), { recursive: true })
  writeFileSync(join('assets/sciences', id, 'book.json'), JSON.stringify(app))
  const out = join('r2/sciences', id, `v${VERSION}`)
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, 'chapters.json'), JSON.stringify(paid))
  console.log(id, '→ app', JSON.stringify(app).length, 'bytes · R2', JSON.stringify(paid).length, 'bytes', `(${paid.chapters.length} chapters)`)
}
