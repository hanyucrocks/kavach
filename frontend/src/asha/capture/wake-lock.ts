import { useEffect } from "react"

/**
 * Keeps the screen on while `active`. Nobody touches the phone during the 60 seconds, so a phone
 * set to sleep after 30 s would go dark in the middle of the count and end it. The browser drops
 * the lock whenever the page is hidden, so it is asked for again when the page comes back.
 * Where the browser has no wake lock, or refuses one (battery saver), the count still runs.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return
    let lock: WakeLockSentinel | null = null
    let stopped = false
    const ask = () => {
      if (document.visibilityState !== "visible") return
      navigator.wakeLock
        .request("screen")
        .then((l) => {
          if (stopped) void l.release()
          else lock = l
        })
        .catch(() => {})
    }
    ask()
    document.addEventListener("visibilitychange", ask)
    return () => {
      stopped = true
      document.removeEventListener("visibilitychange", ask)
      void lock?.release()
    }
  }, [active])
}
