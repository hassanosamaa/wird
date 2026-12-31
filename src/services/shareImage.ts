import { Share, type ViewInstance } from 'react-native'
import { captureRef } from 'react-native-view-shot'

type SharingModule = typeof import('expo-sharing')

/** expo-sharing on demand: an install built before it was added has no such module. */
function loadSharing(): SharingModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-sharing') as SharingModule
  } catch {
    return null
  }
}

/** Sends a view as a picture, exactly as it is on screen; `message` as text where a picture cannot go. */
export async function shareView(view: ViewInstance, message: string, dialogTitle: string) {
  try {
    const uri = await captureRef(view, { format: 'png', quality: 1 })
    const Sharing = loadSharing()
    if (Sharing && (await Sharing.isAvailableAsync())) {
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle })
      return
    }
  } catch {
    // Falls to the text below.
  }
  await Share.share({ message }).catch(() => {})
}
