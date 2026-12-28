// Gathers every source «رحلتي إلى الله» points at into assets/journey-sources.json.
//
//   node scripts/build-journey.mjs          writes the file
//   node scripts/build-journey.mjs --show   prints each text as well, to read over
//
// The journeys' own files (src/journey/data) never carry the words of an ayah
// or a hadith: they name where it is, and the words are taken from the books
// the app already holds. A reference that points at nothing stops the build.
//
//   q:2:153, q:94:5-6   the mushaf (quran-simple.json)
//   r:603               Riyad as-Salihin, by hadith number
//   n:16                the Nawawi forty
//   u:71                the hundred sunan
//   s:12:6              the seerah: chapter:section, from 0
//   c:bilal:1           a Companion: id:section, from 0
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))
const json = (f) => JSON.parse(readFileSync(join(root, 'assets', f), 'utf8'))
const show = process.argv.includes('--show')

const quran = json('quran-simple.json')
const seerah = json('seerah.json')
const sahaba = json('sahaba.json')
const nawawi = json('40-hadith-nawawi.json')
const sunan = json('sunan.json')

/** Riyad's hadiths by number, cut out of the chapters they are printed in. */
const riyad = new Map()
for (const chapter of json('riyad-salihin.json')) {
  for (const part of chapter.content.split(/\n+(?=\s*\d+\s*[-–ـ])/)) {
    const m = part.match(/^\s*(\d+)\s*[-–ـ]+\s*([\s\S]*)/)
    if (m && !riyad.has(Number(m[1]))) riyad.set(Number(m[1]), m[2])
  }
}

/**
 * A hadith as it stands alone: without its place in the chapter («السابع:»),
 * and, where it opens «وعنه» after a narrator named in the one before it,
 * from the words of the hadith themselves.
 */
function alone(text) {
  let t = text.replace(/\s+/g, ' ').trim()
    .replace(/صَلَّى اللَّهُ عَلَيْ?هِ وَسَلَّم/g, 'ﷺ')
    .replace(/^(ف?ال?\S*(?:ول|ني|ث|ع|س|ن|ر)(?: عشر| والعشرون)?)\s*:?\s*(?=و?عن)/, '')
    .replace(/\(\(/g, '(').replace(/\)\)/g, ')').replace(/\s+([.،:])/g, '$1')
  if (/^و?عن(ه|ها|هما)\s/.test(t)) {
    const at = t.search(/(قال رَ?سُ?ول|قال النبي|أن رَ?سُ?ول|أن النبي|عن النبي|عن رَ?سُ?ول|سمعت رَ?سُ?ول|كان رَ?سُ?ول|جاء رجل|سئل رَ?سُ?ول)/)
    if (at < 0) return null
    t = t.slice(at)
  }
  return t.replace(/^وعن /, 'عن ')
}

const refs = new Set()
const dir = join(root, 'src/journey/data')
for (const f of readdirSync(dir)) {
  for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/'([qrnusc]:[^']+)'/g)) refs.add(m[1])
}

const q = {}
const r = {}
const bad = []
for (const ref of [...refs].sort()) {
  const [kind, a, b] = ref.split(':')
  let text = null
  if (kind === 'q') {
    const [from, to = from] = b.split('-').map(Number)
    const ayat = (quran[a - 1] ?? []).slice(from - 1, to)
    // The mark of a rub' is the page's, not the ayah's.
    if (ayat.length === to - from + 1) q[ref] = ayat.map((x) => x.replace(/^۞\s*/, ''))
    text = q[ref]?.join(' ۝ ')
  } else if (kind === 'r') {
    const raw = riyad.get(Number(a))
    text = raw && alone(raw)
    if (text) r[ref] = text
  } else if (kind === 'n') text = nawawi[a - 1]?.hadith
  else if (kind === 'u') text = sunan.find((x) => x.n === Number(a))?.text
  else if (kind === 's') text = seerah[a]?.sections[b]?.paragraphs.join('\n')
  else if (kind === 'c') text = sahaba.find((x) => x.id === a)?.sections[b]?.paragraphs.join('\n')
  if (!text) bad.push(ref)
  else if (show) console.log(`${ref}  ${text.replace(/\s+/g, ' ')}\n`)
}

// «عِش مع آية» explains its ayat word by word: one meaning for each word, no more and no fewer.
const lived = readFileSync(join(dir, 'ayat.ts'), 'utf8')
for (const m of lived.matchAll(/ref: '(q:[^']+)'[\s\S]*?words: \[([\s\S]*?)\n    \]/g)) {
  const have = (q[m[1]] ?? []).join(' ').split(/\s+/).filter((w) => /[ء-ي]/.test(w)).length
  const given = [...m[2].matchAll(/'[^']*'/g)].length
  if (have !== given) bad.push(`${m[1]}: ${have} words, ${given} meanings`)
}

if (bad.length) {
  console.error('Not found or not matching:\n  ' + bad.join('\n  '))
  process.exit(1)
}
writeFileSync(join(root, 'assets/journey-sources.json'), JSON.stringify({ q, r }, null, 1) + '\n')
console.log(`${refs.size} sources: ${Object.keys(q).length} ayat, ${Object.keys(r).length} from Riyad`)
