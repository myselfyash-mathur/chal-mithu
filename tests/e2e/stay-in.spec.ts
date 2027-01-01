import AxeBuilder from "@axe-core/playwright";
import { isAllowedLink } from "../../src/lib/security/links";
import { expect, pick, test } from "./fixtures";

test("plans a night in that suits a young child", async ({ page }) => {
  const axe = async () => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  await page.goto("/");
  await page.getByRole("link", { name: "Stay in instead" }).click();
  const go = page.getByRole("button", { name: "Plan our night in" });
  await expect(go).toBeDisabled();
  await expect(page.locator("main input:checked")).toHaveCount(0);
  await page.getByRole("radio", { name: "Family" }).check();
  await expect(go).toBeDisabled();
  await page.getByRole("radio", { name: "Everyone's 18+" }).check();
  await pick(page, "Comfort watch", "Either", "Any");
  await expect(page.getByText("Say what's OK for the family sofa.")).toBeVisible();
  await expect(go).toBeDisabled();
  await axe();
  await page.getByRole("radio", { name: "Under 7" }).check();
  await expect(page.getByRole("radio", { name: "Keep it to 13+" })).toHaveCount(0);
  await go.click();
  await expect(page.getByRole("heading", { level: 1, name: "Your night in" })).toBeFocused();
  await expect(page.getByText("Only titles rated for all ages.")).toBeVisible();
  const cards = page.getByRole("list", { name: "Watch" }).getByRole("listitem");
  await expect(cards).toHaveCount(5);
  await expect(cards.filter({ hasText: "Fine for all ages" })).toHaveCount(5);
  await page.getByRole("radio", { name: "Older favourites" }).check();
  await expect(page.getByRole("radio", { name: "Older favourites" })).toBeChecked();
  await expect(cards).toHaveCount(5);
  await expect(page.getByRole("link", { name: /Blinkit for/ })).toHaveCount(4);
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await file).suggestedFilename()).toMatch(/^chal-mitthu-night-in-\d{4}-\d\d-\d\d\.pdf$/);
  for (const href of await page.locator("main a").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href))) expect(isAllowedLink(href), href).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await axe();
});

test("the poster route is not an open proxy", async ({ request }) => {
  for (const f of ["abcdefghijklmnopqrst.jpg", "..%2F..%2Fetc%2Fpasswd", "https%3A%2F%2Fevil.example%2Fa.jpg"]) expect((await request.get(`/api/poster/${f}`)).status()).toBe(404);
});
