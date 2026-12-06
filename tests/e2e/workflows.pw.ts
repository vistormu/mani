import { test as base, expect, type Page } from "@playwright/test";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { startFixture } from "./fixture";

const test = base.extend<{ server: Awaited<ReturnType<typeof startFixture>> }>({
  server: async ({}, use) => {
    const server = await startFixture();
    try { await use(server); } finally { await server.close(); }
  }
});

const row = (page: Page, name: string) => page.getByTestId("subscription-row").filter({hasText: name});
const button = (page: Page, name: string) => page.getByRole("button", {name, exact: true});
const save = async (page: Page) => {
  await button(page, "Save").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
};
async function addSubscription(page: Page, name: string) {
  await button(page, "+ Add").click();
  await page.getByLabel("Name", {exact: true}).fill(name);
  await page.getByLabel(/Amount/).fill("12.34");
  await save(page);
}

test.beforeEach(async ({page, server}) => {
  await page.clock.setFixedTime(new Date("2026-12-04T12:00:00Z"));
  await page.goto(server.url);
  await expect(row(page, "Coffee")).toBeVisible();
});

test("initial sync, household totals and person shares", async ({page}) => {
  await expect(page.getByTestId("subscription-row")).toHaveCount(5);
  await expect(page.getByTestId("monthly-total")).toHaveText("€90.99");
  await expect(page.getByTestId("yearly-total")).toHaveText("€1,091.88");
  await button(page, "Ana").click();
  await expect(page.getByTestId("subscription-row")).toHaveCount(3);
  await expect(row(page, "Codex")).toHaveCount(0);
  await expect(page.getByTestId("monthly-total")).toHaveText("€35.00");
  await expect(page.getByTestId("yearly-total")).toHaveText("€419.94");
});

test("add, edit, pause and delete a subscription", async ({page, server}) => {
  const list = () => server.op("sub", "list");
  await addSubscription(page, "Library");
  await expect.poll(list).toContain("Library\t€12.34");
  await row(page, "Library").click();
  await page.getByLabel("Name", {exact: true}).fill("Library Plus");
  await page.getByRole("switch", {name: "Active"}).click();
  await save(page);
  await expect(row(page, "Library Plus")).toContainText(/paused/i);
  await expect.poll(list).toMatch(/Library Plus[^\n]*\tpaused/);
  await row(page, "Library Plus").click();
  await button(page, "Delete").click();
  await expect.poll(list).not.toContain("Library");
});

test("offline adds and edits survive reload and sync on reconnect", async ({page, context, server}) => {
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await addSubscription(page, "Offline pass");
  await row(page, "Coffee").click();
  await page.getByLabel(/Amount/).fill("25.50");
  await save(page);
  await page.reload();
  await expect(row(page, "Offline pass")).toBeVisible();
  await expect(row(page, "Coffee")).toContainText("€25.50");
  const before = server.op("sub", "list");
  expect(before).not.toContain("Offline pass");
  expect(before).toContain("Coffee\t€24.00");
  await context.setOffline(false);
  await expect.poll(() => server.op("sub", "list"), { timeout: 40_000, intervals: [300, 1000, 2500] }).toContain("Offline pass\t€12.34");
  await expect.poll(() => server.op("sub", "list")).toContain("Coffee\t€25.50");
});

test("manage people, reject sole-owner removal and sync the topic", async ({page, server, request}) => {
  const people = () => server.op("person", "list");
  const settings = () => button(page, "Settings").click();
  const topic = new URL("/topic", server.url).href;
  await settings();
  await page.getByLabel("Add person").fill("Lee");
  await page.getByLabel("Ntfy topic").fill(topic);
  await save(page);
  await expect.poll(people).toContain("Lee");
  await expect.poll(async () => {
    const response = await request.post(new URL("/api/sync", server.url).href, {data: {since: 0, ops: []}});
    return (await response.json()).changes;
  }).toEqual(expect.arrayContaining([expect.objectContaining({table: "settings", id: "ntfy_url", value: topic})]));
  await settings();
  await page.getByLabel("Name for Lee").fill("Sam");
  await save(page);
  await expect.poll(people).toContain("Sam");
  await settings();
  await button(page, "Remove Sam").click();
  await save(page);
  await expect.poll(people).toBe("Ana\nVictor");
  await settings();
  await button(page, "Remove Victor").click();
  await button(page, "Save").click();
  await expect(page.getByRole("alert")).toContainText(/sole owner/i);
  expect(people()).toBe("Ana\nVictor");
});

test("a conflicting offline person converges to the server record after reload", async ({page, context, server}) => {
  await context.setOffline(true);
  await button(page, "Settings").click();
  await page.getByLabel("Add person").fill("Lee");
  await save(page);
  await expect(button(page, "Lee")).toHaveCount(1);
  server.op("person", "add", "Lee", "--color", "#123456");
  await context.setOffline(false);
  await expect(page.locator('[data-sync-status="synced"]')).toBeVisible({timeout: 40_000});
  await page.reload();
  const person = button(page, "Lee");
  await expect(person).toHaveCount(1);
  await expect(person.locator("span").first()).toHaveCSS("background-color", "rgb(18, 52, 86)");
  expect(server.op("person", "list")).toBe("Ana\nLee\nVictor");
});

test("server-rejected queued ops converge and show a subtle notice", async ({page, context, server}) => {
  server.op("person", "add", "Zed");
  await page.reload();
  await expect(button(page, "Zed")).toBeVisible();
  await context.setOffline(true);
  await button(page, "Zed").click();
  await addSubscription(page, "Zed plan");
  await expect(row(page, "Zed plan")).toBeVisible();
  server.op("person", "rm", "Zed");
  await context.setOffline(false);
  await expect(page.getByTestId("sync-notice")).toHaveText(/1 change was not accepted/, {timeout: 40_000});
  await expect(page.locator('[data-sync-status="synced"]')).toBeVisible();
  await expect(row(page, "Zed plan")).toHaveCount(0);
  await expect(button(page, "Zed")).toHaveCount(0);
  expect(server.op("sub", "list")).not.toContain("Zed plan");
  await page.getByTestId("sync-notice").click();
  await expect(page.getByTestId("sync-notice")).toHaveCount(0);
});

test("send test posts to the draft topic and reports delivery failures", async ({page}) => {
  const received: {method?: string; title?: string; body: string}[] = [];
  let status = 200;
  const sink = createServer((req, res) => {
    let body = "";
    req.on("data", chunk => { body += chunk; });
    req.on("end", () => {
      received.push({method: req.method, title: String(req.headers.title), body});
      res.statusCode = status;
      res.end();
    });
  });
  await new Promise<void>(resolve => sink.listen(0, "127.0.0.1", resolve));
  try {
    const {port} = sink.address() as AddressInfo;
    await button(page, "Settings").click();
    await page.getByLabel("Ntfy topic").fill(`http://127.0.0.1:${port}/mani-test`);
    await button(page, "Send Test").click();
    await expect(button(page, "Sent")).toBeVisible();
    expect(received).toEqual([{method: "POST", title: "mani", body: "mani test notification"}]);
    status = 500;
    await expect(button(page, "Send Test")).toBeVisible({timeout: 5_000});
    await button(page, "Send Test").click();
    await expect(page.getByRole("alert")).toContainText("notification delivery failed");
    expect(received).toHaveLength(2);
  } finally {
    sink.close();
  }
});

test("progress bar uses owner colors and mobile inputs stay at least 16px", async ({page}) => {
  const codexBg = await row(page, "Codex").getByTestId("cycle-progress-fill").evaluate(el => getComputedStyle(el).backgroundImage);
  expect(codexBg).toContain("rgb(39, 65, 90)");
  expect(codexBg).toContain("rgb(91, 129, 163)");

  const coffeeBg = await row(page, "Coffee").getByTestId("cycle-progress-fill").evaluate(el => getComputedStyle(el).backgroundImage);
  expect(coffeeBg).toContain("rgb(63, 98, 130)");
  expect(coffeeBg).toContain("rgb(125, 46, 32)");

  await button(page, "Ana").click();
  await addSubscription(page, "Ana News");
  const anaBg = await row(page, "Ana News").getByTestId("cycle-progress-fill").evaluate(el => getComputedStyle(el).backgroundImage);
  expect(anaBg).toContain("rgb(110, 35, 23)");
  expect(anaBg).toContain("rgb(192, 75, 55)");

  await page.setViewportSize({width: 390, height: 865});
  const assertMinFontSize = async () => {
    const sizes = await page.locator("input, select, textarea").evaluateAll(els =>
      els.map(el => Number.parseFloat(getComputedStyle(el).fontSize))
    );
    expect(sizes.length).toBeGreaterThan(0);
    for (const size of sizes) expect(size).toBeGreaterThanOrEqual(16);
  };

  await button(page, "+ Add").click();
  await assertMinFontSize();
  await button(page, "Close").click();

  await button(page, "Settings").click();
  await assertMinFontSize();
});
