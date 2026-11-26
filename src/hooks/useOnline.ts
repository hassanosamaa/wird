import { useEffect, useRef, useState } from 'react'

/**
 * Whether the device can reach the internet — answered by asking, not by a
 * native module, so it needs no rebuild.
 *
 * One tiny request to a host the app already talks to. `null` while the
 * first answer is pending. While offline it asks again every few seconds, so
 * a screen can recover by itself the moment the connection comes back.
 */
const PROBE = 'https://api.alquran.cloud/v1/meta'
const TIMEOUT_MS = 5000
const RECHECK_MS = 6000

export async function isOnline(): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(PROBE, { method: 'HEAD', signal: controller.signal })
    return res.status > 0
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

export function useOnline(onBackOnline?: () => void): boolean | null {
  const [online, setOnline] = useState<boolean | null>(null)
  const callback = useRef(onBackOnline)
  callback.current = onBackOnline

  useEffect(() => {
    let alive = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let wasOffline = false

    const check = async () => {
      const ok = await isOnline()
      if (!alive) return
      setOnline(ok)
      if (ok) {
        if (wasOffline) callback.current?.()
        return
      }
      wasOffline = true
      timer = setTimeout(check, RECHECK_MS)
    }
    void check()
    return () => {
      alive = false
      if (timer) clearTimeout(timer)
    }
  }, [])

  return online
}
