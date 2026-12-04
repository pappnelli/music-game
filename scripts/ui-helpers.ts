import type { Locator, Page } from "playwright-core";

/** Picks a value in the app's own drop-down (components/ui/select.tsx). */
export async function choose(trigger: Locator, value: string) {
  await trigger.click();
  await trigger.page().locator(`[role=option][data-value="${value}"]`).click();
}

/** The profile's notification switches: their own tab from a laptop up, part of "Fiók" below. */
export async function openNotifications(page: Page) {
  await page.getByRole("tab", { name: "Fiók" }).waitFor();
  const own = page.getByRole("tab", { name: "Értesítések" });
  await (await own.count() ? own : page.getByRole("tab", { name: "Fiók" })).click();
}
