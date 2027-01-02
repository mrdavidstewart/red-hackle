import { vi } from "vitest"
import { configureTracking, preferenceKey, trackQuote } from "@/lib/tracking"

it("loads one tag after opt-in and stops reporting when consent is withdrawn", () => {
  const tag = vi.fn()
  vi.stubGlobal("gtag", tag)
  const selector = 'script[src*="googletagmanager.com/gtag/js"]'
  try {
    configureTracking({ ads: false, analytics: false })
    trackQuote()
    expect(tag).not.toHaveBeenCalled()
    expect(document.querySelector(selector)).toBeNull()

    const choice = { ads: true, analytics: false }
    localStorage.setItem(preferenceKey, JSON.stringify({ ...choice, expires: Date.now() + 60000 }))
    configureTracking(choice)
    configureTracking(choice)
    expect(document.querySelectorAll(selector)).toHaveLength(1)
    expect(tag.mock.calls.filter(([command]) => command === "config")).toEqual([["config", "AW-17541701344"]])
    trackQuote()
    localStorage.removeItem(preferenceKey)
    trackQuote()
    expect(tag.mock.calls.filter(([command]) => command === "event")).toEqual([
      ["event", "conversion", { send_to: "AW-17541701344/wYB2CKbM_-wbEOC9xKxB", value: 1, currency: "GBP" }],
    ])
  } finally {
    document.querySelector(selector)?.remove()
    localStorage.removeItem(preferenceKey)
    vi.unstubAllGlobals()
  }
})
