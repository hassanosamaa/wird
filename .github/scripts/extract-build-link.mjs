// Pulls the download link out of `eas build --json` output.
//
// The exact shape of that payload is not part of eas-cli's public contract, so
// this searches the whole tree for the known URL keys instead of walking a
// fixed path. That way an upstream reshuffle degrades to "link not found with
// the raw JSON attached" rather than silently emitting an empty link.

import { readFileSync, appendFileSync } from 'node:fs'

const APK_KEYS = ['applicationArchiveUrl', 'buildArtifactsUrl', 'apkUrl']
const PAGE_KEYS = ['buildUrl', 'buildPageUrl']

/** First string value under any of `keys`, searched depth-first. */
function findKey(node, keys, seen = new Set()) {
  if (node === null || typeof node !== 'object' || seen.has(node)) return null
  seen.add(node)

  for (const key of keys) {
    const value = node[key]
    if (typeof value === 'string' && value.startsWith('http')) return value
  }
  for (const value of Object.values(node)) {
    const hit = findKey(value, keys, seen)
    if (hit) return hit
  }
  return null
}

export function extract(payload) {
  return {
    apk: findKey(payload, APK_KEYS),
    page: findKey(payload, PAGE_KEYS),
    id: findKey(payload, ['id']) ?? null,
  }
}

// ── CLI ──────────────────────────────────────────────────────────────────────
// Skipped when imported by the test, so the two cannot drift apart.
if (process.argv[1]?.endsWith('extract-build-link.mjs')) {
  const file = process.argv[2] ?? 'build.json'
  let payload
  try {
    payload = JSON.parse(readFileSync(file, 'utf8'))
  } catch (e) {
    console.error(`::error::تعذّرت قراءة ${file}: ${e.message}`)
    process.exit(1)
  }

  const { apk, page } = extract(payload)
  const id = typeof payload?.[0]?.id === 'string' ? payload[0].id : ''

  if (!apk && !page) {
    console.error('::error::لم يُعثر على رابط في مخرجات البناء — راجع build.json المرفوع كـ artifact.')
    process.exit(1)
  }

  const out = process.env.GITHUB_OUTPUT
  if (out) {
    appendFileSync(out, `apk=${apk ?? ''}\npage=${page ?? ''}\nid=${id}\n`)
  }

  const summary = process.env.GITHUB_STEP_SUMMARY
  if (summary) {
    const lines = [
      '## ✅ تطبيق ورد جاهز',
      '',
      apk ? `**تحميل مباشر (APK):** ${apk}` : '',
      page ? `**صفحة البناء (فيها رمز QR):** ${page}` : '',
      '',
      `- ملف التعريف: \`${process.env.BUILD_PROFILE ?? ''}\``,
      id ? `- رقم البناء: \`${id}\`` : '',
    ].filter(Boolean)
    appendFileSync(summary, lines.join('\n') + '\n')
  }

  console.log(apk || page)
}
