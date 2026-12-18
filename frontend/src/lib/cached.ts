// A GET resource kept on the phone, so a screen opens with the last good copy when there's no
// signal (the app is a PWA used in villages). One fetch at a time; the copy is replaced only by
// a good answer.
import { useSyncExternalStore } from "react"

import { API_URL } from "./config"

/**
 * - `ok`: the copy was fetched just now.
 * - `offline`: no answer (no signal, or a timeout).
 * - `none`: the route is live and says there's nothing yet (a 404 with the resource's
 *   `noneReason`, such as `no_list`). The saved copy is dropped and `data` is null with `at` set.
 * - `unavailable`: the route answered but isn't live yet (any other 404, 501) or there's no API URL.
 * - `error`: any other failure.
 */
export type FetchState = "idle" | "loading" | "ok" | "none" | "offline" | "unavailable" | "error"

export interface Cached<T> {
  data: T | null
  /** When `data` was fetched (ms). */
  at: number | null
  state: FetchState
}

const TIMEOUT_MS = 10_000

export function cachedResource<T>(
  key: string,
  path: () => string,
  parse: (body: unknown) => T | null,
  options: { noneReason?: string } = {},
) {
  let snap: Cached<T> = read()
  let inFlight: Promise<void> | null = null
  const listeners = new Set<() => void>()

  function read(): Cached<T> {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null") as { data: T | null; at: number } | null
      if (saved) return { data: saved.data ?? null, at: saved.at, state: "idle" }
    } catch {
      // A broken copy is the same as none.
    }
    return { data: null, at: null, state: "idle" }
  }

  function set(next: Cached<T>) {
    snap = next
    listeners.forEach((l) => l())
  }

  /** Replace the copy, on the phone too, so it opens the same way offline. */
  function keep(data: T | null, state: FetchState) {
    const at = Date.now()
    try {
      localStorage.setItem(key, JSON.stringify({ data, at }))
    } catch {
      // Storage full: still shown, just not kept.
    }
    set({ data, at, state })
  }

  async function load(): Promise<void> {
    if (!API_URL) return set({ ...snap, state: "unavailable" })
    set({ ...snap, state: "loading" })
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
    try {
      const res = await fetch(`${API_URL}${path()}`, { signal: ctrl.signal })
      if (res.status === 404 && options.noneReason) {
        const body = (await res.json().catch(() => null)) as { ok?: boolean; reason?: string } | null
        if (body?.ok === false && body.reason === options.noneReason) return keep(null, "none")
      }
      if (res.status === 404 || res.status === 501) return set({ ...snap, state: "unavailable" })
      if (!res.ok) return set({ ...snap, state: "error" })
      const data = parse(await res.json())
      if (data === null) return set({ ...snap, state: "unavailable" })
      keep(data, "ok")
    } catch {
      set({ ...snap, state: navigator.onLine ? "error" : "offline" })
    } finally {
      clearTimeout(timer)
    }
  }

  return {
    refresh(): Promise<void> {
      inFlight ??= load().finally(() => (inFlight = null))
      return inFlight
    },
    get: () => snap,
    use(): Cached<T> {
      return useSyncExternalStore(
        (l) => {
          listeners.add(l)
          return () => listeners.delete(l)
        },
        () => snap,
      )
    },
  }
}
