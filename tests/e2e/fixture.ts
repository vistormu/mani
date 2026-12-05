import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmdirSync, unlinkSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";

export async function startFixture() {
  const dir = mkdtempSync(join(tmpdir(), "mani-browser-"));
  const env = { ...process.env, TZ: "UTC", MANI_DB: join(dir, "test.sqlite"), HOST: "127.0.0.1",
    PORT: "0", MANI_STATIC_DIR: "dist", MANI_NTFY_URL: "", MANI_NTFY_TOKEN: "" };
  const cli = "dist/bin/cli/index.js";
  const op = (...args: string[]) => execFileSync("bun", [cli, "op", ...args], {env, encoding: "utf8"}).trim();
  const server = spawn("bun", [cli, "serve"], {env, stdio: ["ignore", "pipe", "inherit"]});
  const exited = once(server, "exit");
  const lines = createInterface({input: server.stdout});
  const close = async () => {
    server.kill();
    await exited;
    for (const name of readdirSync(dir)) unlinkSync(join(dir, name));
    rmdirSync(dir);
  };
  try {
    let url = "";
    for await (const line of lines) {
      if (line.startsWith("mani listening on ")) {
        url = line.slice("mani listening on ".length);
        break;
      }
    }
    if (!url) throw new Error("mani server exited before listening");
    op("person", "add", "Victor", "--color", "#3F6282");
    op("person", "add", "Ana", "--color", "#7D2E20");
    const add = (name: string, cents: number, unit: string, date: string, ...args: string[]) =>
      op("sub", "add", name, "--amount-cents", String(cents), "--unit", unit, "--anchor-date", date, ...args);
    add("Coffee", 2400, "week", "2026-11-22", "--every-n", "2", "--person", "Victor", "--person", "Ana", "--notify-days-before", "3");
    add("Codex", 2000, "month", "2026-11-13", "--person", "Victor");
    add("Spotify", 1799, "month", "2026-11-23", "--person", "Victor", "--person", "Ana");
    add("Domain (piwa.es)", 3600, "year", "2025-11-12", "--every-n", "3", "--person", "Victor");
    add("Gym", 4500, "month", "2026-11-16", "--person", "Ana", "--paused");
    return {url, op, close};
  } catch (error) {
    await close();
    throw error;
  }
}
