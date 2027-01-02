import { useRef, useState } from 'react'
import { SURAH_NAMES } from '@/api'
import { getAyahTafsir } from '@/quranApi'
import { getSimpleExplanation } from '@/services/simpleTafsir'
import { getEasyAyah } from '@/services/easyTafsir'
import { useQuranStore, type TafsirStyle } from '@/store/quran'
import type { FooterContent } from '@/components/AyahFooter'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The tafsir panel under the mushaf: one ayah at a time, in the reader's own
 * tafsir, with tabs to the others.
 *
 * The tab is kept apart from the setting: the setting also decides the tafsir
 * printed under every ayah, and changing it reloads the whole surah.
 */
export function useTafsirPanel() {
  const tafsirStyle = useQuranStore((s) => s.tafsirStyle)
  const [footer, setFooter] = useState<FooterContent | null>(null)
  const [at, setAt] = useState<[number, number] | null>(null)
  const [tab, setTab] = useState<TafsirStyle | null>(null)
  /** Bumped on every ask, so a slow answer never lands on another ayah. */
  const run = useRef(0)

  const show = async (surah: number, ayah: number, style: TafsirStyle = tab ?? tafsirStyle) => {
    const mine = ++run.current
    setAt([surah, ayah])
    setTab(style)
    setFooter({
      title: 'تفسير الآية ' + toArabicNum(ayah),
      // Which tafsir it is now shows on the tabs, so the line keeps to the surah.
      subtitle: SURAH_NAMES[surah],
      body: '',
      loading: true,
    })
    const settle = (patch: Partial<FooterContent>) => {
      if (mine === run.current) setFooter((f) => (f ? { ...f, loading: false, ...patch } : f))
    }

    if (style === 'easy') {
      // Shipped inside the app: no connection needed, ever.
      const easy = await getEasyAyah(surah, ayah).catch(() => null)
      settle(easy
        ? { easy, body: '' }
        : { body: 'الشرح «السهل جدًا» للسورة دي لسه بيتكتب. جرّب «مبسّط» أو «الميسّر» من التابات اللي فوق.' })
      return
    }

    if (style === 'simple') {
      try {
        const explanation = await getSimpleExplanation(surah, ayah, true)
        settle({ explanation, body: '' })
      } catch {
        settle({
          body: 'الشرح المبسّط للسورة دي لسه مش متحمّل على جهازك. افتحه مرة وانت متصل بالنت، أو حمّله كله من الإعدادات ← القراءة بدون إنترنت.'
            + '\n\nاضغط تاب «الميسّر» فوق لو المصحف متحمّل.',
        })
      }
      return
    }

    try {
      const text = await getAyahTafsir(surah, ayah)
      settle({ body: text || 'لا يتوفّر تفسير لهذه الآية.' })
    } catch {
      settle({
        body: 'التفسير محتاج نت، أو حمّل المصحف من الإعدادات ← القراءة بدون إنترنت عشان يشتغل من غير نت.',
      })
    }
  }

  return {
    footer,
    style: tab ?? tafsirStyle,
    show,
    /** Another tafsir for the ayah already open; nothing when none is. */
    switchTo: (style: TafsirStyle) => { if (at) void show(at[0], at[1], style) },
    close: () => { run.current++; setFooter(null); setAt(null) },
  }
}
