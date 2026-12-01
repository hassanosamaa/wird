import { useEffect, useRef, useState } from 'react'

/**
 * Whether the device can reach the internet — answered by asking, not by a
 * native module, so it needs no rebuild.
 *
 * One tiny request to a host the app already talks to. `null` while the
 * first answer is pending. While offline it asks again every few seconds, so
 * a screen can recover by itself the moment the connection comes back.
 */
/** Two unrelated hosts: one of them being down is not the phone being offline. */
const PROBES = ['https://api.alquran.cloud/v1/meta', 'https://clients3.google.com/generate_204']
const TIMEOUT_MS = 5000
const RECHECK_MS = 6000

async function reaches(url: string): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, { method: 'HEAD', signal: controller.signal })
    return res.status > 0
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

/** True as soon as either host answers; false only when neither does. */
export function isOnline(): Promise<boolean> {
  return new Promise((resolve) => {
    let left = PROBES.length
    for (const url of PROBES) {
      void reaches(url).then((ok) => {
        if (ok) resolve(true)
        else if (--left === 0) resolve(false)
      })
    }
  })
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
