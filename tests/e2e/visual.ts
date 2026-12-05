import { chromium } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import { strict as assert } from "node:assert";
import { startFixture } from "./fixture";

const output = ".cache/playwright-live";
const reference = ".cache/figma-definitive";
await mkdir(output, { recursive: true });

async function pngSize(file: string) {
  const bytes = await readFile(file);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const mobile of [false, true]) {
    const server = await startFixture();
    try {
      const viewport = mobile ? { width: 390, height: 865 } : { width: 1280, height: 935 };
      const page = await browser.newPage({ viewport, timezoneId: "UTC" });
      const external = new Set<string>();
      page.on("request", req => {
        if (new URL(req.url()).origin !== new URL(server.url).origin) external.add(req.url());
      });
      await page.clock.setFixedTime(new Date("2026-12-04T12:00:00Z"));
      const seed = await page.request.post(new URL("/api/sync", server.url).href, {data: {since: 0, ops: [
        {kind: "put", table: "settings", id: "ntfy_url", fields: {value: "https://ntfy.sh/mani-home"}}
      ]}});
      if (!seed.ok()) throw new Error("could not seed notification topic");
      await page.goto(server.url);
      await page.locator('[data-sync-status="synced"]').waitFor();
      await page.getByText("Coffee", { exact: true }).waitFor();
      const tracks = await page.locator(".subscription-row .overflow-hidden").evaluateAll(nodes =>
        nodes.map(node => {
          const {x, width} = node.getBoundingClientRect();
          return {x, width};
        })
      );
      assert.equal(tracks.length, 4);
      for (const track of tracks) assert.deepEqual(track, tracks[0], "cycle tracks must align");
      async function capture(name: string, form = false) {
        const figma = await pngSize(reference + "/" + name + ".png");
        // in-frame views are content height: shrink the viewport to the figma frame so min-h-screen adds nothing
        if (form) await page.setViewportSize({ width: viewport.width, height: figma.height });
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          "screen overflows horizontally");
        const path = output + "/" + name + ".png";
        await page.screenshot({path, animations: "disabled", fullPage: form});
        const live = await pngSize(path);
        assert.equal(live.width, figma.width, name + " width differs from figma");
        console.log(name, "live", live.width + "x" + live.height, "figma", figma.width + "x" + figma.height);
        assert.ok(Math.abs(live.height - figma.height) <= (form ? 12 : 0), name + " height differs from figma");
      }
      await capture(mobile ? "02-main-mobile" : "01-main-desktop");
      await page.getByText("Coffee", {exact: true}).click();
      await capture(mobile ? "04-edit-mobile" : "03-edit-subscription", true);
      await page.getByRole("button", {name: "Close"}).click();
      await page.getByRole("button", {name: "Settings"}).click();
      await page.getByRole("dialog").waitFor();
      await capture(mobile ? "06-settings-mobile" : "05-settings-desktop", true);
      if (external.size) throw new Error("external browser requests: " + [...external].join(", "));
      await page.close();
    } finally {
      await server.close();
    }
  }
} finally {
  await browser.close();
}
