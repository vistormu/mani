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
// Frames the figma reference crops to the modal plus 48px of margin on each side.
const MODAL_MARGIN = 48;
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
      async function capture(name: string, modal = false) {
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          "screen overflows horizontally");
        const path = output + "/" + name + ".png";
        if (modal && !mobile) {
          const box = (await page.locator("[role=dialog] form").boundingBox())!;
          const x = Math.max(0, box.x - MODAL_MARGIN);
          await page.screenshot({path, animations: "disabled", clip: {
            x, y: Math.max(0, box.y - MODAL_MARGIN), width: Math.min(1280 - x, box.width + 2 * MODAL_MARGIN),
            height: box.height + 2 * MODAL_MARGIN}});
        } else {
          await page.screenshot({path, animations: "disabled"});
        }
        const live = await pngSize(path);
        const figma = await pngSize(reference + "/" + name + ".png");
        assert.equal(live.width, figma.width, name + " width differs from figma");
        if (!(modal && !mobile)) assert.equal(live.height, figma.height, name + " height differs from figma");
        else console.log(name, "live", live.width + "x" + live.height, "figma", figma.width + "x" + figma.height);
      }
      await capture(mobile ? "02-main-mobile" : "01-main-desktop");
      await page.getByText("Coffee", {exact: true}).click();
      await page.setViewportSize({ width: viewport.width, height: 844 });
      await capture(mobile ? "04-edit-mobile" : "03-edit-subscription", true);
      await page.getByRole("button", {name: "Close"}).click();
      await page.getByRole("button", {name: "Settings"}).click();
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
