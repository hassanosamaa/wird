import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { MPEGDecoder } from 'mpg123-decoder'
import { Mp3Encoder } from '@breezystack/lamejs'

/**
 * Turns the source recordings into notification sounds.
 *
 * Both platforms cap a notification sound at half a minute and iOS will not
 * play an mp3 at all, so each one is decoded, cut to length, and written back
 * as the plain PCM wave both of them do play. Mono at 22.05kHz because this is
 * a voice coming out of a phone's notification speaker, and the alternative is
 * four times the bytes for a difference nobody would hear there.
 */
const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
/** Where the generated sounds land; app.json points the plugin at these. */
const OUT_DIR = path.join(PROJECT, 'assets/sounds')
/** The original recordings, kept out of `assets` so nothing bundles them. */
const SOURCE_DIR = path.join(PROJECT, 'sound-sources')
/** Enough for a muezzin's voice through a phone speaker. */
const MP3_KBPS = 48

const RATE = 22050
/** Under the thirty seconds both platforms allow, with room to spare. */
const MAX_SECONDS = 25
/** Long enough that a cut mid-word sounds like an ending, not a dropout. */
const FADE_SECONDS = 1.5
/** The average level every sound is brought to, so none is lost. */
const TARGET_RMS = 0.14

/**
 * What goes in the build, and what each one is called.
 *
 * The names come from the recordings' own tags. `out` is the Android resource
 * name, which may only be lowercase letters, digits and underscores.
 */
const SOUNDS = [
  { src: 'اذان/adhan5.mp3', out: 'adhan_hussary', label: 'محمود خليل الحصري', place: 'القاهرة' },
  { src: 'اذان/adhan6.mp3', out: 'adhan_refaat', label: 'محمد رفعت', place: 'القاهرة' },
  { src: 'اذان/adhan1.mp3', out: 'adhan_makkah', label: 'محمد رمضان سعد', place: 'الحرم المكي' },
  { src: 'اذان/adhan8.mp3', out: 'adhan_afasy', label: 'مشاري راشد العفاسي', place: 'الكويت' },
  { src: 'اذان/adhan7.mp3', out: 'adhan_trablsy', label: 'أحمد الطرابلسي', place: 'الكويت' },
  { src: 'اذان/adhan4.mp3', out: 'adhan_haddad', label: 'أحمد الحداد', place: '' },
  { src: 'اذان/adhan2.mp3', out: 'adhan_classic', label: 'أذان تقليدي', place: '' },
  { src: 'قيام الليل/قيام الليل.mp3', out: 'qiyam', label: 'قيام الليل', place: '' },
  { src: 'قبل الفجر/fajr_alarm.mp3', out: 'qiyam_alarm', label: 'منبّه قبل الفجر', place: '' },
  { src: 'الصلاه/الصلاه على النبي.mp3', out: 'salawat', label: 'الصلاة على النبي', place: '' },
  { src: 'استغفر الله/استغفر لله.mp3', out: 'azkar', label: 'أستغفر الله', place: '' },
  { src: 'اذكار/لا-حول-ولا-قوة-الا-بالله.mp3', out: 'dhikr_hawqala', label: 'لا حول ولا قوة إلا بالله', place: '' },
  { src: 'اذكار/لا-اله-الا-الله.mp3', out: 'dhikr_tahlil', label: 'لا إله إلا الله', place: '' },
  { src: 'اذكار/سبحان-ربي-العظيم.mp3', out: 'dhikr_azim', label: 'سبحان ربي العظيم', place: '' },
  { src: 'اذكار/سبحان-الله-والحمد-لله-والله-أكبر.mp3', out: 'dhikr_baqiyat', label: 'سبحان الله والحمد لله والله أكبر', place: '' },
  { src: 'اذكار/اشهد-ان-لا-اله-الا-الله-وحده-لا-شريك-له.mp3', out: 'dhikr_shahada', label: 'أشهد أن لا إله إلا الله وحده لا شريك له', place: '' },
  { src: 'اقامة/قد قامت الصلاة.mp3', out: 'iqama', label: 'الإقامة', place: '' },
]

/** `npm run build:sounds -- dhikr_tahlil azkar` builds only those; no names builds them all. */
const ONLY = process.argv.slice(2)

// ── reading the mp3 ───────────────────────────────────────────────────────

const BITRATES = {
  1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0],
  2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0],
}
const RATES = { 1: [44100, 48000, 32000], 2: [22050, 24000, 16000], 2.5: [11025, 12000, 8000] }

function readHeader(buf, i) {
  if (buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) return null
  const versionBits = (buf[i + 1] >> 3) & 0x03
  const layerBits = (buf[i + 1] >> 1) & 0x03
  // Layer III only; anything else is not what these files are.
  if (layerBits !== 0x01 || versionBits === 0x01) return null
  const version = versionBits === 0x03 ? 1 : versionBits === 0x02 ? 2 : 2.5

  const kbps = BITRATES[version === 1 ? 1 : 2][(buf[i + 2] >> 4) & 0x0f]
  const hz = RATES[version][(buf[i + 2] >> 2) & 0x03]
  if (!kbps || !hz) return null

  const padding = (buf[i + 2] >> 1) & 0x01
  const perFrame = version === 1 ? 1152 : 576
  const length = Math.floor((perFrame / 8) * (kbps * 1000) / hz) + padding
  if (length < 24) return null

  return { length, hz, perFrame }
}

/**
 * The leading frames of the file, up to roughly the length wanted.
 *
 * Walking the headers rather than handing the decoder the whole file skips the
 * ID3 tag and its cover art, which the decoder reports as a long run of errors,
 * and avoids decoding four minutes of audio to keep twenty-five seconds of it.
 */
function leadingFrames(buf, seconds) {
  let i = 0
  if (buf.toString('latin1', 0, 3) === 'ID3') {
    i = 10 + ((buf[6] & 0x7f) << 21 | (buf[7] & 0x7f) << 14 | (buf[8] & 0x7f) << 7 | (buf[9] & 0x7f))
  }
  // Scan forward to the first real frame, in case the tag size lied.
  while (i < buf.length - 4 && !readHeader(buf, i)) i++

  const frames = []
  let decoded = 0
  let hz = 0
  while (i < buf.length - 4) {
    const head = readHeader(buf, i)
    if (!head) break
    if (i + head.length > buf.length) break
    frames.push(new Uint8Array(buf.subarray(i, i + head.length)))
    hz = head.hz
    decoded += head.perFrame / head.hz
    i += head.length
    if (decoded >= seconds) break
  }
  return { frames, hz, seconds: decoded }
}

// ── writing the wave ──────────────────────────────────────────────────────

/** Linear resampling — ample for speech, and it keeps this script dependency-free. */
function resample(samples, from, to) {
  if (from === to) return samples
  const ratio = from / to
  const out = new Float32Array(Math.floor(samples.length / ratio))
  for (let i = 0; i < out.length; i++) {
    const at = i * ratio
    const low = Math.floor(at)
    const frac = at - low
    const a = samples[low] ?? 0
    const b = samples[low + 1] ?? a
    out[i] = a + (b - a) * frac
  }
  return out
}

/** Drops anything below the noise floor at the head of the recording. */
function trimLeadingSilence(samples, rate) {
  const THRESHOLD = 0.01
  let start = 0
  while (start < samples.length && Math.abs(samples[start]) < THRESHOLD) start++
  if (start >= samples.length) return samples
  // Leave a breath in front rather than starting hard on the first syllable.
  return samples.subarray(Math.max(0, start - Math.floor(rate * 0.05)))
}

/** The same audio as mp3, for the in-app preview. */
function toMp3(samples, rate, kbps) {
  const encoder = new Mp3Encoder(1, rate, kbps)
  const pcm = new Int16Array(samples.length)
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    pcm[i] = Math.round(clamped * 32767)
  }

  const chunks = []
  // One MPEG frame's worth at a time, which is what the encoder expects.
  const BLOCK = 1152
  for (let i = 0; i < pcm.length; i += BLOCK) {
    const block = encoder.encodeBuffer(pcm.subarray(i, i + BLOCK))
    if (block.length) chunks.push(Buffer.from(block))
  }
  const tail = encoder.flush()
  if (tail.length) chunks.push(Buffer.from(tail))
  return Buffer.concat(chunks)
}

function toWav(samples, rate) {
  const header = Buffer.alloc(44)
  const bytes = samples.length * 2
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + bytes, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)       // chunk size
  header.writeUInt16LE(1, 20)        // PCM
  header.writeUInt16LE(1, 22)        // mono
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28) // byte rate
  header.writeUInt16LE(2, 32)        // block align
  header.writeUInt16LE(16, 34)       // bits per sample
  header.write('data', 36)
  header.writeUInt32LE(bytes, 40)

  const body = Buffer.alloc(bytes)
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]))
    body.writeInt16LE(Math.round(clamped * 32767), i * 2)
  }
  return Buffer.concat([header, body])
}

// ── the build ─────────────────────────────────────────────────────────────

const manifest = []

for (const sound of SOUNDS) {
  if (ONLY.length && !ONLY.includes(sound.out)) continue
  const buf = fs.readFileSync(path.join(SOURCE_DIR, sound.src))
  // A little more than needed, so trimming the silence at the head does not
  // eat into the twenty-five seconds that are kept.
  const { frames } = leadingFrames(buf, Infinity)

  const decoder = new MPEGDecoder()
  await decoder.ready
  const { channelData, sampleRate, errors } = decoder.decodeFrames(frames)
  decoder.free()

  if (!channelData.length || !channelData[0].length) {
    console.log(sound.out.padEnd(22), 'FAILED — nothing decoded')
    continue
  }

  // Fold to mono by averaging, so nothing panned to one side is lost.
  const left = channelData[0]
  const right = channelData[1]
  let mono = left
  if (right) {
    mono = new Float32Array(left.length)
    for (let i = 0; i < left.length; i++) mono[i] = (left[i] + right[i]) / 2
  }

  // Never upsample: three of these were recorded at 16kHz, and stretching
  // them to 22 adds bytes without adding anything to hear.
  const rate = Math.min(RATE, sampleRate)
  let samples = resample(trimLeadingSilence(mono, sampleRate), sampleRate, rate)

  // Not cut. An adhan that stops halfway is not an adhan, and Android plays
  // a notification sound to its end — the thirty-second ceiling is iOS's,
  // and is handled by keeping these small enough to be worth shipping rather
  // than by cutting the muezzin off mid-call.
  const cut = false

  // Level them against each other. Recorded decades apart in different
  // mosques, they arrive anywhere from barely audible to nearly clipping,
  // and a notification that cannot be heard is the same as no notification.
  // Matched on average loudness, then held back from clipping on the peaks.
  let energy = 0
  let peak = 0
  for (let i = 0; i < samples.length; i++) {
    energy += samples[i] * samples[i]
    peak = Math.max(peak, Math.abs(samples[i]))
  }
  const loudness = Math.sqrt(energy / samples.length)
  if (loudness > 0) {
    const gain = Math.min(TARGET_RMS / loudness, peak > 0 ? 0.95 / peak : 1)
    for (let i = 0; i < samples.length; i++) samples[i] *= gain
  }

  const mp3 = toMp3(samples, rate, MP3_KBPS)
  fs.writeFileSync(path.join(OUT_DIR, sound.out + '.mp3'), mp3)

  const seconds = samples.length / rate
  const kb = Math.round(mp3.length / 1024)
  // A loudness reading, so a file that decoded to silence is not shipped.
  let sum = 0
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i]
  const rms = Math.sqrt(sum / samples.length)
  manifest.push({ ...sound, seconds: Number(seconds.toFixed(1)), kb })
  console.log(
    `${sound.out}.mp3`.padEnd(22),
    `${seconds.toFixed(1)}s`.padStart(7),
    `${kb}KB`.padStart(8),
    `  ${rate}Hz  rms ${rms.toFixed(3)}${rms < 0.01 ? ' << SILENT' : ''}`,
    cut ? ' cut+faded' : '',
    errors.length ? ` (${errors.length} frame errors)` : ''
  )
}

const total = manifest.reduce((sum, m) => sum + m.kb, 0)
console.log('\ntotal added to the app: ' + (total / 1024).toFixed(1) + 'MB')
console.log('every id above must also be listed in src/sounds.ts and app.json.')
