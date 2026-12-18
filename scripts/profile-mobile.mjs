// Run after npm run build. Each scene gets a new, isolated browser context.
// Canvas drawImage and WebGL draw calls are different units. Compare like
// renderers on the same machine. The CDP metric counts main-thread work.
import { chromium } from "playwright";
import { preview } from "vite";
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
const webgl = process.argv.includes("--webgl");
const sustained = process.argv.includes("--sustained");
const out =
  process.env.OUT ||
  resolve("test-results", webgl ? "mobile-webgl" : "mobile-canvas");
mkdirSync(out, { recursive: true });
const server = await preview({
  preview: { host: "127.0.0.1", port: 0, open: false },
});
const base = `http://127.0.0.1:${server.httpServer.address().port}`;
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: [webgl ? "--enable-unsafe-swiftshader" : "--disable-webgl"],
  });
  const testcases = ["", "?demo=towns", "?demo=levels&level=23"];
  for (const r of testcases) {
    const p = await browser.newPage({
      viewport: { width: 393, height: 852 },
      deviceScaleFactor: 3,
      hasTouch: true,
      isMobile: true,
      reducedMotion: "no-preference",
    });
    p.setDefaultTimeout(25000);
    p.on("pageerror", (e) => {
      console.error(e);
      process.exitCode = 1;
    });
    await p.addInitScript(() => {
      window.fr = { frames: 0, draws: 0, uploads: 0, submits: 0, ms: 0 };
      const observe = (proto, fn, what) => {
        const prev = proto[fn];
        if (!prev) return;
        proto[fn] = function (...args) {
          if (this.canvas.parentElement?.id === "game") {
            window.fr[what]++;
          }
          return prev.apply(this, args);
        };
      };
      observe(CanvasRenderingContext2D.prototype, "clearRect", "frames");
      observe(CanvasRenderingContext2D.prototype, "drawImage", "draws");
      for (const cls of [WebGLRenderingContext, WebGL2RenderingContext]) {
        for (const fn of ["drawArrays", "drawElements"])
          observe(cls.prototype, fn, "draws");
        observe(cls.prototype, "clear", "frames");
        observe(cls.prototype, "texImage2D", "uploads");
      }
      const storage = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        const t = performance.now();
        const result = storage.apply(this, arguments);
        window.fr.ms += performance.now() - t;
        window.fr.submits++;
        return result;
      };
    });
    const c = await p.context().newCDPSession(p);
    await c.send("Performance.enable");
    const get = async () =>
      Object.fromEntries(
        (await c.send("Performance.getMetrics")).metrics.map(
          ({ name, value }) => [name, value],
        ),
      );
    await p.goto(base + "/" + r);
    await p.waitForSelector("#game canvas");
    await p.waitForFunction(
      () => document.querySelector("#tile-image")?.naturalWidth > 0,
    );
    await p.waitForTimeout(1400);
    const data = [];
    const measure = async (label, ms, act) => {
      await p.evaluate(() => {
        window.fr = { frames: 0, draws: 0, uploads: 0, submits: 0, ms: 0 };
      });
      const a = await get();
      if (act) await act();
      else await p.waitForTimeout(ms);
      const b = await get(),
        t = b.Timestamp - a.Timestamp;
      const f = await p.evaluate(() => ({
        ...window.fr,
        web: !!(
          document.querySelector("#game canvas").getContext("webgl") ||
          document.querySelector("#game canvas").getContext("webgl2")
        ),
        w: document.querySelector("#game canvas").width,
        h: document.querySelector("#game canvas").height,
      }));
      const r1 = (n) => Math.round(n * 10) / 10;
      const row = {
        scene: r || "start",
        label,
        webgl: f.web,
        w: f.w,
        h: f.h,
        fps: r1(f.frames / t),
        drawS: Math.round(f.draws / t),
        taskMsS: r1(((b.TaskDuration - a.TaskDuration) * 1000) / t),
        scriptMsS: r1(((b.ScriptDuration - a.ScriptDuration) * 1000) / t),
        layoutMsS: r1(((b.LayoutDuration - a.LayoutDuration) * 1000) / t),
        heapMB: r1(b.JSHeapUsedSize / 1048576),
        uploadsS: r1(f.uploads / t),
        writes: f.submits,
        storageMs: r1(f.ms),
      };
      console.log(JSON.stringify(row));
      data.push(row);
      return row;
    };
    const touch = (type, x, y) =>
      c.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }],
      });
    await measure("idle", 4500);
    await measure("pan", 0, async () => {
      await touch("touchStart", 184, 360);
      for (let n = 0; n < 65; n++) {
        await touch(
          "touchMove",
          184 + Math.round(142 * Math.sin(n / 10)),
          360 + Math.round(62 * Math.cos(n / 10)),
        );
        await p.waitForTimeout(18);
      }
      await touch("touchEnd");
    });
    await p.waitForTimeout(700);
    await p.locator("#settings").tap();
    await p.waitForTimeout(400);
    await measure("menu", 2600);
    const toggle = p.locator("#animations");
    if (await toggle.count()) {
      await toggle.uncheck();
      await p.locator("#modal-close").tap();
      await p.waitForTimeout(700);
      await measure("motionOff", 3200);
      await p.locator("#settings").tap();
      await toggle.check();
      await p.locator("#modal-close").tap();
      await p.waitForTimeout(600);
    } else await p.locator("#modal-close").tap();
    await p.locator("#resources-toggle").tap();
    await p.locator("#land-count").tap();
    await p.locator("#overview").waitFor({ state: "visible" });
    await p.waitForTimeout(580);
    await measure("atlas", 2400);
    await p.locator("#overview").tap();
    await p.locator("#overview").waitFor({ state: "hidden" });
    await p.waitForTimeout(1500);
    await measure("resume", 3000);

    if (sustained && r === "?demo=towns") {
      // Allow the 30 s idle limit and the 15 s saver limit to take effect
      // in real time. Each sample covers at least one full income interval.
      await p.waitForTimeout(27000);
      await measure("idleAfter30s", 9500);
      await p.locator("#settings").tap();
      await p.locator("#power-saver").check();
      await p.locator("#modal-close").tap();
      await p.waitForTimeout(16000);
      const gold = p.locator("#gold");
      const before = await gold.innerText();
      const asleep = await measure("powerSaverAfter15s", 9500);
      asleep.incomeChanged = (await gold.innerText()) !== before;
      if (!asleep.incomeChanged)
        throw new Error("No income while the town map was asleep");
    }

    writeFileSync(
      out + "/" + (new URLSearchParams(r).get("demo") || "start") + ".json",
      JSON.stringify(data, null, 2),
    );
    await p.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
