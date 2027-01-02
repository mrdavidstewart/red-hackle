const ads = "AW-17541701344"
export const analytics = process.env.NEXT_PUBLIC_GA_ID
export const preferenceKey = "red-hackle-measurement-v1"
export type Choices = { ads: boolean; analytics: boolean }

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

export function readChoices(): Choices | null {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) || "null")
    if (saved?.expires > Date.now() && typeof saved.ads === "boolean" && typeof saved.analytics === "boolean") {
      return { ads: saved.ads, analytics: saved.analytics }
    }
  } catch {
    // Storage may be disabled.
  }
  return null
}

let active: Choices | undefined

export function configureTracking(choice: Choices) {
  const ids = [choice.ads && ads, choice.analytics && analytics].filter(Boolean)
  if (!ids.length || active) return
  active = choice
  window.dataLayer ??= []
  window.gtag ??= function () {
    // Google expects the arguments object in the command queue.
    window.dataLayer!.push(arguments)
  }
  const tag = window.gtag
  tag("consent", "default", {
    ad_storage: choice.ads ? "granted" : "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: choice.analytics ? "granted" : "denied",
  })
  tag("js", new Date())
  tag("set", { allow_user_data_signals: false, allow_enhanced_conversions: false, allow_ad_personalization_signals: false })
  for (const id of new Set(ids)) tag("config", id)
  const script = document.createElement("script")
  script.async = true
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + ids[0]
  document.head.appendChild(script)
}

export function trackQuote() {
  if (!active?.ads || !readChoices()?.ads) return
  try {
    // Contact uses a fixed placeholder, independent of the quote amount.
    window.gtag?.("event", "conversion", {
      send_to: "AW-17541701344/wYB2CKbM_-wbEOC9xKxB",
      value: 1.0,
      currency: "GBP",
    })
  } catch {
    // Tracking failures must never prompt a repeat enquiry.
  }
}

export function trackLink(event: MouseEvent) {
  if (!(event.target instanceof Element) || !active || !readChoices()) return
  const link = event.target.closest("a")
  if (!link) return
  const name = link.protocol === "tel:" ? "phone_click" : link.hostname === "wa.me" ? "whatsapp_click" : null
  if (!name) return
  if (analytics && active.analytics && readChoices()?.analytics) {
    window.gtag?.("event", name, { send_to: analytics })
  } else {
    window.dataLayer?.push({ event: name })
  }
}
