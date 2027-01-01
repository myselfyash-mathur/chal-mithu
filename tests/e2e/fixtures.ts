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

/** A leaving time when things are open, so these tests pass at any hour. */
export const AFTERNOON = "3 pm";
export async function pick(page: Page, ...names: string[]) {
  for (const name of names) await page.getByRole("radio", name === AFTERNOON ? { name: /^(Today|Tomorrow), 3 pm$/ } : { name, exact: true }).check();
}

export async function planFor(page: Page) {
  await page.goto("/plan");
  for (let i = 0; i < 4; i++) await page.getByLabel("One more").click(); // 2, 3, 4, 5
  await page.getByRole("radio", { name: "Jaipur", exact: true }).check();
  await page.getByRole("radio", { name: "C-Scheme" }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("checkbox", { name: /Gamers/ }).check();
  await page.getByRole("radiogroup", { name: "How many are gamers?" }).getByRole("radio", { name: "Half" }).check();
  await page.getByRole("checkbox", { name: /Foodies/ }).check();
  await page.getByRole("radiogroup", { name: "How many are foodies?" }).getByRole("radio", { name: "Half" }).check();
  await pick(page, "Somewhere between", "Catch up");
  await page.getByRole("button", { name: "Continue" }).click();
  await pick(page, "₹2,000", AFTERNOON, "6 hours", "5 km", "Either");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Make our plan" }).click();
}
