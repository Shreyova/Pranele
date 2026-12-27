import { useSyncExternalStore } from "react"

/** Whether a media query holds now, following the window as it changes. */
export function useMedia(query: string) {
  return useSyncExternalStore(
    (changed) => {
      const m = window.matchMedia(query)
      m.addEventListener("change", changed)
      return () => m.removeEventListener("change", changed)
    },
    () => window.matchMedia(query).matches,
  )
}
