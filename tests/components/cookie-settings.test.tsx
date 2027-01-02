import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { vi } from "vitest"

const selector = 'script[src*="googletagmanager.com/gtag/js"]'

async function setup(analytics?: string) {
  vi.resetModules()
  vi.stubEnv("NEXT_PUBLIC_GA_ID", analytics)
  const { CookieSettings } = await import("@/components/site/cookie-settings")
  const tracking = await import("@/lib/tracking")
  render(
    <>
      <CookieSettings />
      <a href="tel:123"><span>Phone</span></a>
      <a href="https://wa.me/123">WhatsApp</a>
      <a href="/contact">Contact</a>
    </>,
  )
  return tracking
}

function click(text: string) {
  const target = screen.getByText(text)
  target.addEventListener("click", event => event.preventDefault(), { once: true })
  fireEvent.click(target)
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  localStorage.clear()
  document.querySelectorAll(selector).forEach(script => script.remove())
  delete window.gtag
  delete window.dataLayer
})

it("keeps tags off after rejection and restores the preference on remount", async () => {
  const { readChoices } = await setup()
  click("Phone")
  click("Reject all")
  expect(readChoices()).toEqual({ ads: false, analytics: false })
  cleanup()
  await setup()
  expect(screen.queryByText("Accept all")).toBeNull()
  click("Cookie settings")
  click("Save choices")
  expect(document.querySelector(selector)).toBeNull()
  expect(window.dataLayer).toBeUndefined()
})

it("routes only engagement to Analytics when Ads is declined", async () => {
  const { trackQuote, readChoices } = await setup("G-TEST")
  fireEvent.click(screen.getByLabelText(/Google Analytics/))
  click("Save choices")
  expect(readChoices()).toEqual({ ads: false, analytics: true })
  const tag = vi.spyOn(window, "gtag")
  click("Phone")
  click("WhatsApp")
  click("Contact")
  trackQuote()
  expect(tag.mock.calls).toEqual([
    ["event", "phone_click", { send_to: "G-TEST" }],
    ["event", "whatsapp_click", { send_to: "G-TEST" }],
  ])
})

it("keeps engagement local without Analytics and tolerates tag errors", async () => {
  const { trackQuote, readChoices } = await setup()
  fireEvent.click(screen.getByLabelText(/Google Ads/))
  click("Save choices")
  expect(readChoices()).toEqual({ ads: true, analytics: false })
  click("Phone")
  click("WhatsApp")
  expect(window.dataLayer?.slice(-2)).toEqual([{ event: "phone_click" }, { event: "whatsapp_click" }])
  window.gtag = () => { throw new Error("Tag unavailable") }
  expect(trackQuote).not.toThrow()
})

it("uses a single loader for both destinations and ignores expired consent", async () => {
  const { preferenceKey, readChoices } = await setup("G-TEST")
  click("Accept all")
  expect(document.querySelectorAll(selector)).toHaveLength(1)
  expect(readChoices()).toEqual({ ads: true, analytics: true })
  const tag = vi.spyOn(window, "gtag")
  localStorage.setItem(preferenceKey, JSON.stringify({ ads: true, analytics: true, expires: 1 }))
  click("Phone")
  expect(tag).not.toHaveBeenCalled()
  expect(readChoices()).toBeNull()
})

it("fails closed when browser storage is unavailable", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Blocked") })
  await setup()
  click("Accept all")
  expect(document.querySelector(selector)).toBeNull()
})
