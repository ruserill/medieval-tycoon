import type { Page } from "@playwright/test";

export async function useMapShortcut(
  page: Page,
  command: "inspect" | "forest" | "road" | "finds",
  press: "click" | "tap" = "click",
) {
  await page.locator("#settings")[press]();
  const selector = command === "finds" ? "#open-finds" : `[data-tool="${command}"]`;
  await page.locator(".map-shortcuts").locator(selector)[press]();
}
