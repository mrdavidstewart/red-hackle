"use client"

import { useEffect, useState } from "react"
import { analytics, configureTracking, preferenceKey, readChoices, trackLink, type Choices } from "@/lib/tracking"

const none = { ads: false, analytics: false }

export function CookieSettings() {
  const [choices, setChoices] = useState(none)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const saved = readChoices()
    if (saved) {
      setChoices(saved)
      configureTracking(saved)
    } else setOpen(true)
    const sync = (event: StorageEvent) => {
      if (event.key === preferenceKey || event.key === null) location.reload()
    }
    window.addEventListener("storage", sync)
    document.addEventListener("click", trackLink, true)
    return () => {
      window.removeEventListener("storage", sync)
      document.removeEventListener("click", trackLink, true)
    }
  }, [])

  function save(next: Choices) {
    const previous = readChoices()
    try {
      localStorage.setItem(preferenceKey, JSON.stringify({ ...next, expires: Date.now() + 180 * 86400000 }))
    } catch {
      setOpen(false)
      if (previous) location.reload()
      return
    }
    setOpen(false)
    setChoices(next)
    if (previous && (previous.ads !== next.ads || previous.analytics !== next.analytics)) {
      location.reload()
    } else configureTracking(next)
  }

  return (
    <div className="bg-gray-950 p-3 text-center text-sm text-white">
      <button type="button" className="underline" onClick={() => setOpen(true)}>Cookie settings</button>
      {open && (
        <section aria-label="Optional cookies" className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[80vh] max-w-2xl overflow-auto rounded-t-xl bg-white p-5 text-left text-gray-900 shadow-xl ring-1 ring-gray-300">
          <h2 className="text-lg font-semibold">Optional cookies</h2>
          <p className="my-2">Choose how Google can measure activity on this site. You can change your mind in Cookie settings. <a className="underline" href="/privacy-policy">Privacy policy</a></p>
          <label className="block py-1"><input type="checkbox" checked={choices.ads} onChange={e => setChoices({ ...choices, ads: e.target.checked })} /> Google Ads to measure which ads lead to enquiries</label>
          {analytics && <label className="block py-1"><input type="checkbox" checked={choices.analytics} onChange={e => setChoices({ ...choices, analytics: e.target.checked })} /> Google Analytics to measure visits and contact link clicks</label>}
          <div className="mt-3 flex flex-wrap gap-2 [&_button]:rounded [&_button]:bg-gray-900 [&_button]:px-4 [&_button]:py-2 [&_button]:text-white">
            <button onClick={() => save(none)}>Reject all</button>
            <button onClick={() => save(choices)}>Save choices</button>
            <button onClick={() => save({ ads: true, analytics: !!analytics })}>Accept all</button>
          </div>
        </section>
      )}
    </div>
  )
}
