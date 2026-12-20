import raw from '../assets/sahaba.json'

/**
 * Stories of the Companions for children, in plain, simple Arabic: who each
 * one was, the moments they are remembered by, and what a child takes from
 * them. Read in any order; each is marked done on its own page.
 */
export interface SahabiSection {
  title: string | null
  paragraphs: string[]
}

export interface Sahabi {
  id: string
  name: string
  /** The title they are known by, under the name in the list. */
  title: string
  /** For «رضي الله عنها» instead of «عنه». */
  female?: boolean
  sections: SahabiSection[]
}

export const SAHABA: Sahabi[] = raw as Sahabi[]

export const SAHABA_TITLE = 'قصص الصحابة'
export const SAHABA_SOURCE = 'مبسّطة للأطفال عن البخاري ومسلم والسنن ومسند أحمد وسيرة ابن هشام وطبقات ابن سعد'

/** The key their marks are kept under (useUnlocks). */
export const SAHABA_KEY = 'sahaba'
