import { expect, test as base, type Page } from "@playwright/test";

/** Each test gets its own client address (so limits don't collide) and fails on any CSP violation or console error. */
export const test = base.extend<{ problems: string[] }>({
  extraHTTPHeaders: async ({}, provide) => {
    const n = () => Math.floor(Math.random() * 250) + 1;
    await provide({ "cf-connecting-ip": `198.${n()}.${n()}.${n()}` });
  },
  problems: [async ({ page }, provide) => {
    const problems: string[] = [];
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    page.on("pageerror", (e) => problems.push(e.message));
    await provide(problems);
    expect(problems).toEqual([]);
  }, { auto: true }],
});
export { expect };

export async function planFor(page: Page) {
  await page.goto("/plan");
  await page.getByLabel("One more").click();
  await page.getByRole("radio", { name: "Jaipur", exact: true }).check();
  await page.getByRole("radio", { name: "C-Scheme" }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("checkbox", { name: /Gamers/ }).check();
  await page.getByRole("checkbox", { name: /Foodies/ }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: "6 hours" }).check();
  await page.getByRole("radio", { name: "₹2,000" }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Make our plan" }).click();
}
