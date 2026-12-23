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
// Run: node scripts/build-science-books.mjs
// Then upload r2/sciences/… to the bucket under the same path. Bump VERSION
// whenever the paid chapters change, so phones fetch them again.

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const VERSION = 1
const FREE = 1 // chapters free, by order

import { existsSync } from 'node:fs'
if (!existsSync('content/sciences')) {
  console.error('Put each whole book at content/sciences/<id>/book.json first.')
  process.exit(1)
}

for (const id of readdirSync('content/sciences')) {
  const book = JSON.parse(readFileSync(join('content/sciences', id, 'book.json'), 'utf8'))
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
