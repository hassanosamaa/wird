/**
 * Gets the reels ready for R2: assets/ريلز → r2/reels
 *
 *   npm run build:reels
 *
 * Each new video in the folder gets the next number and goes out as
 * NNN.mp4 with its index at the front, beside a poster, NNN.jpg, taken from
 * it by the Chrome or Edge on this computer. list.json is what the app reads,
 * newest first. Upload what this leaves in r2/reels to reels/ on R2, the
 * list last.
 *
 * scripts/reels.json remembers what has gone out. The name of a file is its
 * title, and what follows 🎙️ its reciter; both can be corrected there, then
 * run this again and upload the list. `poster` is the second its poster is
 * taken at; to have one taken again, change it and delete `bytes`.
 * To take a reel down, set `hidden` to true.
 */
import { spawn } from 'node:child_process'
import { createReadStream, existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { indexFirst } from './mp4-index-first.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const FROM = path.join(ROOT, 'assets', 'ريلز')
const TO = path.join(ROOT, 'r2', 'reels')
const LIST = path.join(ROOT, 'scripts', 'reels.json')
/** Past this a reel is slow to start on a phone's own connection. */
const HEAVY = 15 * 1024 * 1024
const BROWSERS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
]

/** The title and the reciter in a file's name, without its emoji and hashtags. */
function named(source) {
  const [title, reader = ''] = path.parse(source).name.normalize('NFC').split('🎙')
  const clean = (x) => x
    .replace(/#(\S+)/g, '')
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, ' ')
    .replace(/\s*\(\d+\)\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
  return { title: clean(title) || clean(reader), note: clean(title) ? clean(reader) : '' }
}

/** Takes the posters: `jobs` are { file, at }, `at` the second, or nothing for the best of a few. */
async function posters(jobs) {
  const exe = BROWSERS.find(existsSync)
  if (!exe) throw new Error('محتاج Chrome أو Edge عشان ياخد صور الريلز')
  const server = http.createServer(async (q, r) => {
    const file = /^\/(\w+)\.mp4$/.exec(q.url)?.[1]
    if (!file) { r.writeHead(q.url === '/' ? 200 : 404, { 'content-type': 'text/html' }); r.end(); return }
    const from = path.join(TO, `${file}.mp4`)
    const { size } = await stat(from)
    const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range ?? '')
    const start = m ? Number(m[1]) : 0
    const end = m?.[2] ? Number(m[2]) : size - 1
    r.writeHead(m ? 206 : 200, {
      'content-type': 'video/mp4', 'accept-ranges': 'bytes',
      'content-length': end - start + 1, 'content-range': `bytes ${start}-${end}/${size}`,
    })
    createReadStream(from, { start, end }).on('error', () => r.destroy()).pipe(r)
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  const home = `http://127.0.0.1:${server.address().port}/`
  const profile = await mkdtemp(path.join(tmpdir(), 'reels-'))
  const browser = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', home], { stdio: 'ignore' })
  const gone = new Promise((ok) => browser.once('exit', ok))
  try {
    const page = await pageAt(profile, home)
    const ws = new WebSocket(page)
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no })
    let id = 0
    const waiting = new Map()
    ws.onmessage = (e) => { const d = JSON.parse(e.data); waiting.get(d.id)?.(d.result) }
    const run = (expression) => new Promise((ok) => {
      waiting.set(++id, ok)
      ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }))
    })
    for (const { file, at } of jobs) {
      const out = await run(`(${shoot})('/${file}.mp4', ${at ?? null})`)
      const url = out?.result?.value
      if (!url?.startsWith?.('data:image/jpeg')) throw new Error(`${file}: الفيديو مش بيتقري (لازم H.264): ${url ?? ''}`)
      await writeFile(path.join(TO, `${file}.jpg`), Buffer.from(url.split(',')[1], 'base64'))
    }
    ws.close()
  } finally {
    browser.kill()
    await gone
    server.close()
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {})
  }
}

/** The debugging address of the open page, once the browser has it up. */
async function pageAt(profile, home) {
  for (let i = 0; i < 100; i++) {
    await new Promise((ok) => setTimeout(ok, 150))
    try {
      const port = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]
      const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
      const tab = tabs.find((t) => t.type === 'page' && t.url === home)
      if (tab) return tab.webSocketDebuggerUrl
    } catch { /* not up yet */ }
  }
  throw new Error('المتصفح ما فتحش')
}

/** Runs in the page: the frame at `at`, or the one with the most to see of eight, as a jpeg. */
async function shoot(url, at) {
  try {
    const v = document.createElement('video')
    v.muted = true
    v.preload = 'auto'
    v.src = url
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error(v.error.message)) })
    const c = document.createElement('canvas')
    c.width = 360
    c.height = 640
    const g = c.getContext('2d', { willReadFrequently: true })
    const draw = async (t) => {
      v.currentTime = t
      await new Promise((ok) => { v.onseeked = ok })
      const k = Math.max(c.width / v.videoWidth, c.height / v.videoHeight)
      const w = v.videoWidth * k, h = v.videoHeight * k
      g.drawImage(v, (c.width - w) / 2, (c.height - h) / 2, w, h)
    }
    if (at == null) {
      let best = -1
      for (let i = 0; i < 8; i++) {
        const t = v.duration * (0.06 + i * 0.11)
        await draw(t)
        const { data } = g.getImageData(0, 0, c.width, c.height)
        let sum = 0, sq = 0, n = 0
        for (let p = 0; p < data.length; p += 64) {
          const y = 0.3 * data[p] + 0.6 * data[p + 1] + 0.1 * data[p + 2]
          sum += y; sq += y * y; n++
        }
        // How much the light varies over it: a black or a blank frame has next to none.
        const spread = Math.sqrt(sq / n - (sum / n) ** 2)
        if (spread > best) { best = spread; at = t }
      }
    }
    await draw(at)
    return c.toDataURL('image/jpeg', 0.82)
  } catch (e) { return String(e) }
}

const listed = JSON.parse(await readFile(LIST, 'utf8'))
await mkdir(TO, { recursive: true })
const folder = await readdir(FROM).catch((e) => { if (e.code === 'ENOENT') return []; throw e })
const videos = folder.filter((f) => /\.(mp4|m4v|mov)$/i.test(f))
const known = new Set(listed.map((r) => r.source))
const added = await Promise.all(videos.filter((f) => !known.has(f))
  .map(async (source) => ({ source, when: (await stat(path.join(FROM, source))).mtimeMs })))
let last = Math.max(0, ...listed.map((r) => Number(r.file)))
for (const { source } of added.sort((a, b) => a.when - b.when)) {
  listed.push({ file: String(++last).padStart(3, '0'), source, ...named(source) })
}

// Those with no size yet are the ones still to be readied.
const todo = listed.filter((r) => !r.bytes)
for (const r of todo) {
  const { seconds, bytes } = await indexFirst(path.join(FROM, r.source), path.join(TO, `${r.file}.mp4`))
  Object.assign(r, { seconds, size: bytes })
  if (bytes > HEAVY) console.log(`كبير: ${r.file} «${r.title}» ${(bytes / 1024 / 1024).toFixed(1)} ميجا`)
}
if (todo.length) await posters(todo.map((r) => ({ file: r.file, at: r.poster })))
for (const r of todo) { r.bytes = r.size; delete r.size }

const lines = (all) => `[\n${all.map((r) => `  ${JSON.stringify(r)}`).join(',\n')}\n]\n`
await writeFile(LIST, lines(listed))
const shown = listed.filter((r) => !r.hidden).reverse()
await writeFile(path.join(TO, 'list.json'), lines(shown.map(({ file, title, note, seconds }) => (
  { file, title, ...(note ? { note } : null), seconds }))))
for (const r of todo) console.log(`جاهز: ${r.file} «${r.title}»${r.note ? ` · ${r.note}` : ''}`)
if (!todo.length) console.log('مفيش ريلز جديدة')
console.log(`${shown.length} ريل في r2/reels/list.json`)
