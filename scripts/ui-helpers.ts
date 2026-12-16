import type { Locator, Page } from "playwright-core";

/** Picks a value in the app's own drop-down (components/ui/select.tsx). */
export async function choose(trigger: Locator, value: string) {
  await trigger.click();
  await trigger.page().locator(`[role=option][data-value="${value}"]`).click();
}

/** The notification switches: their own tab of the settings. */
export async function openNotifications(page: Page) {
  await page.getByRole("tab", { name: "Értesítések" }).click();
}
