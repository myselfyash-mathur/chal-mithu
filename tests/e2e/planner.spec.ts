import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { isAllowedLink } from "../../src/lib/security/links";
import { AFTERNOON, expect, pick, planFor, test } from "./fixtures";

const noSidewaysScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const axe = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
};

test("lands, plans, and links out, with no login", async ({ page }) => {
  await page.goto("/");
  await axe(page);
  expect(await noSidewaysScroll(page)).toBe(true);
  await page.getByRole("link", { name: "Plan my last-minute outing" }).click();
  await expect(page).toHaveURL("/plan");
  const started = Date.now();
  await planFor(page);
  await expect(page.getByRole("heading", { level: 1, name: "Here's the move" })).toBeVisible();
  expect(Date.now() - started).toBeLessThan(60_000);

  const links = await page.locator("article a").evaluateAll((as) => as.map((a) => ({ href: (a as HTMLAnchorElement).href, rel: (a as HTMLAnchorElement).rel })));
  expect(links.length).toBeGreaterThanOrEqual(3);
  for (const l of links) {
    expect(isAllowedLink(l.href), l.href).toBe(true);
    expect(l.rel).toBe("noopener noreferrer");
  }
  await expect(page.getByText("Check availability on the partner site").first()).toBeVisible();
  await expect(page.getByText(/open now|only \d+ left|hurry/i)).toHaveCount(0);
  await expect(page.getByText("These are ideas, not live listings.", { exact: false })).toBeVisible();
  expect(await noSidewaysScroll(page)).toBe(true);
  await axe(page);
});

test("each wizard step is accessible and fits the screen", async ({ page }) => {
  await page.goto("/plan");
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  for (const go of [
    async () => { await page.getByLabel("One more").click(); await pick(page, "Mumbai"); await page.getByRole("radio", { name: "Powai" }).check(); },
    async () => { await page.getByRole("checkbox", { name: /Party people/ }).check(); await pick(page, "Most", "Get moving", "Celebrate"); },
    async () => { await pick(page, "₹1,000", "In 1 hour", "4 hours", "10 km", "Either"); },
  ]) {
    await go();
    await axe(page);
    expect(await noSidewaysScroll(page)).toBe(true);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  }
  await axe(page);
});

test("chooses nothing for people, and asks for each answer", async ({ page }) => {
  await page.goto("/plan");
  const next = page.getByRole("button", { name: "Continue" });
  const untouched = () => expect(page.locator("main input:checked")).toHaveCount(0);
  await untouched();
  await expect(page.getByText("Say how many of you there are.")).toBeVisible();
  await page.getByLabel("One more").click();
  await pick(page, "Jaipur", "C-Scheme");
  await next.click();
  await untouched();
  await page.getByRole("checkbox", { name: /Gamers/ }).check();
  await expect(page.getByText("Say roughly how many of each there are.")).toBeVisible();
  await expect(page.locator("main input[type=radio]:checked")).toHaveCount(0);
  await pick(page, "A few", "Get moving");
  await expect(next).toBeDisabled();
  await pick(page, "Compete");
  await next.click();
  await untouched();
  for (const [ask, answer] of [["Choose a budget.", "₹600"], ["Choose when you can leave.", AFTERNOON], ["Choose how long you've got.", "3 hours"], ["Choose how far you'll travel.", "20 km"], ["Choose indoor or outdoor.", "Indoor"]] as const) {
    await expect(next).toBeDisabled();
    await expect(page.getByText(ask)).toBeVisible();
    await pick(page, answer);
  }
  await next.click();
  await expect(page.getByText("2 people near C-Scheme, Jaipur")).toBeVisible();
});

test("shuffles and refines without starting again", async ({ page }) => {
  await planFor(page);
  const options = page.locator("main").getByRole("radio");
  await expect(page.locator("article")).toBeVisible();
  const before = await options.locator("xpath=..").allInnerTexts();
  await page.getByRole("button", { name: "Shuffle" }).click();
  await expect.poll(async () => (await options.locator("xpath=..").allInnerTexts()).join()).not.toBe(before.join());

  await page.getByRole("button", { name: "Change city or area" }).click();
  const sheet = page.getByRole("dialog", { name: "Change the plan" });
  await expect(sheet).toBeVisible();
  await axe(page);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await page.getByRole("button", { name: "Change city or area" }).click();
  await sheet.getByRole("radio", { name: "Indoor", exact: true }).check();
  await sheet.getByRole("button", { name: "Update the plan" }).click();
  await expect(page.getByText("It's indoor, as you asked.")).toBeVisible();
});

test("can be completed with the keyboard alone", async ({ page, isMobile }) => {
  test.skip(isMobile, "Desktop only");
  await page.goto("/plan");
  const tabTo = async (name: string) => {
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press("Tab");
      if (await page.evaluate((n) => {
        const e = document.activeElement as HTMLElement | null;
        const label = e?.closest("label")?.innerText ?? e?.innerText ?? "";
        return label.startsWith(n);
      }, name)) return;
    }
    throw new Error(`Could not reach ${name}`);
  };
  const choose = async (...names: string[]) => {
    for (const n of names) {
      await tabTo(n);
      await page.keyboard.press("Space");
    }
  };
  await page.getByLabel("One more").focus();
  await page.keyboard.press("Enter");
  await choose("Jaipur");
  await tabTo("C-Scheme");
  await page.keyboard.press("Space");
  await tabTo("Continue");
  await page.keyboard.press("Enter");
  await choose("Easygoing", "A few", "Take it easy", "Catch up");
  await tabTo("Continue");
  await page.keyboard.press("Enter");
  await choose("₹300", "Right now");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown"); // on to the afternoon
  await choose("2 hours", "3 km", "Indoor");
  await page.keyboard.press("ArrowLeft"); // arrows move within a group, here round to Either
  await tabTo("Continue");
  await page.keyboard.press("Enter");
  await tabTo("Make our plan");
  await page.keyboard.press("Enter");
  await expect(page.locator("article")).toBeVisible();
});

test("saves, lists, deletes and clears", async ({ page, context }) => {
  await planFor(page);
  await page.getByRole("button", { name: "Save plan" }).click();
  await page.getByRole("link", { name: "See saved plans" }).click();
  await expect(page.locator("article")).toHaveCount(1);
  await axe(page);

  const cookie = (await context.cookies()).find((c) => c.name === "__Host-lmpp_sid");
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax", path: "/" });

  await page.getByRole("button", { name: /Delete plan/ }).click();
  await expect(page.getByText("Nothing saved yet.", { exact: false })).toBeVisible();

  await planFor(page);
  await page.getByRole("button", { name: "Save plan" }).click();
  await expect(page.getByText("Plan saved.")).toBeVisible();
  await page.goto("/privacy");
  await page.getByRole("button", { name: "Clear my data" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Clear my data" }).click();
  await expect(page.getByText("Your saved plans and session are deleted.")).toBeVisible();
  expect((await context.cookies()).some((c) => c.name === "__Host-lmpp_sid")).toBe(false);
  await page.goto("/saved");
  await expect(page.locator("article")).toHaveCount(0);
});

test("shows an error with a retry that works", async ({ page, problems }) => {
  let fail = true;
  await page.route("**/api/recommendations", (r) => (fail ? r.fulfill({ status: 500, json: { error: { code: "server_error", message: "Something went wrong on our side. Try again.", requestId: "x" } } }) : r.continue()));
  await planFor(page);
  await expect(page.getByRole("heading", { name: "We couldn't make a plan" })).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("article")).toBeVisible();
  problems.length = 0; // Chromium logs the 500 we caused on purpose.
});

test("changes city after a search, and starts fresh from the home page", async ({ page }) => {
  await planFor(page);
  await expect(page.getByText("5 people near C-Scheme, Jaipur")).toBeVisible();
  await page.getByRole("button", { name: "Change city or area" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("radio", { name: "Ahmedabad", exact: true }).check();
  await expect(sheet.getByRole("button", { name: "Update the plan" })).toBeDisabled();
  await sheet.getByRole("radio", { name: "Bodakdev" }).check();
  await sheet.getByRole("button", { name: "Update the plan" }).click();
  await expect(page.getByText("5 people near Bodakdev, Ahmedabad")).toBeVisible();
  await page.getByRole("link", { name: "Chal Mitthu" }).click();
  await page.getByRole("link", { name: "Plan my last-minute outing" }).click();
  await expect(page.getByRole("heading", { name: "Who and where" })).toBeVisible();
});

test("plans what was asked for, and downloads it as a PDF", async ({ page }) => {
  await planFor(page);
  await page.getByRole("button", { name: "Change city or area" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByText("Pick exact activities").click();
  await sheet.getByRole("checkbox", { name: "Bowling" }).check();
  await sheet.getByRole("button", { name: "Update the plan" }).click();
  await expect(page.locator("article h2")).toContainText("Bowling, then");
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const got = await file;
  expect(got.suggestedFilename()).toMatch(/^chal-mitthu-plan-/);
  expect(readFileSync(await got.path()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("finds any Indian city from the dropdown, by keyboard", async ({ page }) => {
  await page.goto("/plan");
  const box = page.getByRole("combobox", { name: "Search for a city" });
  await box.click();
  await expect(page.getByRole("option").first()).toBeVisible();
  await axe(page);
  await box.fill("vizag");
  await expect(page.getByRole("option").first()).toHaveText("Visakhapatnam, Andhra Pradesh");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(box).toHaveValue("Visakhapatnam, Andhra Pradesh");
  await expect(page.getByRole("radio", { name: "City centre" })).toBeVisible();
  const area = page.getByRole("combobox", { name: "Search for an area" });
  await area.fill("gaju");
  await page.keyboard.press("Enter");
  await expect(area).toHaveValue(/^Gaju/);
  await axe(page);
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  await page.getByLabel("One more").click();
  await expect(page.getByRole("button", { name: "Continue" })).toBeEnabled();
  await box.fill("zzzz");
  await expect(page.getByText("No city by that name.", { exact: false })).toBeVisible();
});

test("uses a rough location only when asked, and rounds it first", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 24.585445, longitude: 73.712479 });
  await page.goto("/plan");
  await page.getByLabel("One more").click();
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.getByRole("radio", { name: "Near me" })).toBeChecked();
  const sent = page.waitForRequest("**/api/recommendations");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("checkbox", { name: /Easygoing/ }).check();
  await pick(page, "Most", "Take it easy", "Catch up");
  await page.getByRole("button", { name: "Continue" }).click();
  await pick(page, "₹1,000", AFTERNOON, "4 hours", "5 km", "Either");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Make our plan" }).click();
  expect((await sent).postDataJSON()).toMatchObject({ city: "udaipur-rj", locality: "here", near: { lat: 24.59, lng: 73.71 } });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("credits TMDB with its own logo, smaller than ours", async ({ page }) => {
  await page.goto("/privacy#credits");
  await expect(page.getByText("This product uses the TMDB API but is not endorsed or certified by TMDB.")).toBeVisible();
  const logo = page.getByAltText("TMDB, opens in a new tab");
  expect(await logo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  const [tmdb, ours] = [await logo.boundingBox(), await page.getByRole("link", { name: "Chal Mitthu" }).boundingBox()];
  expect(tmdb!.width * tmdb!.height).toBeLessThan(ours!.width * ours!.height);
  await axe(page);
});

test("offers every area of a city, and plans from the one picked", async ({ page }) => {
  await page.goto("/plan");
  await page.getByLabel("One more").click();
  await pick(page, "Jaipur");
  const area = page.getByRole("combobox", { name: "Search for an area" });
  await area.click();
  expect(await page.getByRole("option").count()).toBeGreaterThan(60);
  // The open list must be clear of the bar at the bottom.
  const [list, bar] = [await page.getByRole("listbox", { name: "Areas" }).boundingBox(), await page.getByRole("button", { name: "Continue" }).boundingBox()];
  expect(list!.y + Math.min(list!.height, 200)).toBeLessThan(bar!.y);
  await axe(page);
  await area.fill("jhotw");
  await page.getByRole("option", { name: "Jhotwara" }).click();
  await expect(page.getByRole("button", { name: "Continue" })).toBeEnabled();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("checkbox", { name: /Easygoing/ }).check();
  await pick(page, "Most", "Take it easy", "Catch up");
  await page.getByRole("button", { name: "Continue" }).click();
  await pick(page, "₹1,000", AFTERNOON, "4 hours", "5 km", "Either");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("2 people near Jhotwara, Jaipur")).toBeVisible();
  await page.getByRole("button", { name: "Make our plan" }).click();
  await expect(page.getByText("2 people near Jhotwara, Jaipur")).toBeVisible();
});

test("browses everything that fits from the side menu", async ({ page, isMobile, problems }) => {
  await planFor(page);
  const title = page.locator("article h2");
  await expect(title).toBeVisible();
  const before = await title.innerText();
  const menu = isMobile ? page.getByRole("dialog", { name: "More options" }) : page.getByRole("complementary", { name: "More options" });
  const open = async () => { if (isMobile) await page.getByRole("button", { name: /More options/ }).click(); };
  await open();
  await expect(menu).toBeVisible();
  await axe(page);
  const things = menu.getByRole("region", { name: "Things to do" }).getByRole("listitem");
  const all = await things.count();
  expect(all).toBeGreaterThan(5);
  await menu.getByRole("checkbox", { name: "Explore" }).check();
  await expect.poll(() => things.count()).toBeLessThan(all);
  await expect(menu.getByText(new RegExp(`^\\d+ of ${all}$`))).toBeVisible();
  await menu.getByRole("button", { name: "Clear filters" }).click();
  await menu.getByRole("button", { name: /^Museum visit|^Old city walk/ }).first().click();
  await expect(title).toHaveText(/^(Museum visit|Old city walk), then/);
  if (isMobile) await expect(menu).toBeHidden();
  await open();
  await menu.getByRole("region", { name: "Then eat" }).getByRole("button", { name: /Dessert stop/ }).click();
  await expect(title).toHaveText(/then dessert stop$/);
  expect(await noSidewaysScroll(page)).toBe(true);
  await axe(page);

  // A failed swap keeps the plan that was there.
  await page.route("**/api/recommendations", (r) => r.fulfill({ status: 429, json: { error: { code: "rate_limited", message: "Too many requests. Wait a minute, then try again.", requestId: "x" } } }));
  await open();
  await menu.getByRole("button", { name: /^Movie/ }).click();
  await expect(page.getByText("Too many requests.", { exact: false })).toBeVisible();
  await expect(title).toHaveText(/then dessert stop$/);
  await page.unroute("**/api/recommendations");
  problems.length = 0; // Chromium logs the 429 we caused on purpose.
  await open();
  await menu.getByRole("button", { name: "Back to our top picks" }).click();
  await expect(title).toHaveText(before);
});

test("blames the hour when everything is shut, and plans for later in one tap", async ({ page }) => {
  let shut = true;
  await page.route("**/api/recommendations", async (r) => {
    if (!shut) return r.continue();
    shut = false;
    const real = await (await r.fetch()).json();
    await r.fulfill({ json: { ...real, options: [], choices: [], notices: ["no_match"], later: ["next_morning", "next_afternoon", "next_evening"] } });
  });
  await planFor(page);
  await expect(page.getByRole("heading", { name: "Most places are shut at this hour" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Stay in instead" })).toBeVisible();
  await axe(page);
  const sent = page.waitForRequest("**/api/recommendations");
  await page.getByRole("button", { name: /^(Today|Tomorrow), 11 am$/ }).click();
  expect((await sent).postDataJSON()).toMatchObject({ startsIn: "next_morning", groupSize: 5 });
  await expect(page.locator("article").getByText("11:00 am")).toBeVisible();
});
