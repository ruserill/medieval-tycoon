import { test, expect, type Page } from "@playwright/test";

function navigator(page: Page) {
  let x = 0,
    y = 0;
  return async (nextX: number, nextY: number) => {
    await page.locator("#game").focus();
    while (x !== nextX) {
      await page.keyboard.press(nextX > x ? "ArrowRight" : "ArrowLeft");
      x += nextX > x ? 1 : -1;
    }
    while (y !== nextY) {
      await page.keyboard.press(nextY > y ? "ArrowDown" : "ArrowUp");
      y += nextY > y ? 1 : -1;
    }
    await expect(page.locator("#coordinates")).toHaveText(`${x} : ${y}`);
  };
}
async function load(page: Page) {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.locator("#tile-image")).toHaveAttribute(
    "src",
    /^data:image/,
  );
}

test("one map click explores a frontier tile without buying it twice", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.setFixedTime(new Date("2026-01-01T12:00:00Z"));
  await load(page);
  const box = (await page.locator("canvas").boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2 + (15 + 4 * 24) * 1.15;
  const progress = page.locator(".progress-label strong");
  await page.mouse.click(x, y + 48 * 1.15);
  await expect(page.locator("#do-action")).toBeDisabled();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 35, y, { steps: 4 });
  await page.mouse.up();
  await expect(progress).toHaveText("0 / 3");
  await page.locator("#center").click();
  const gold = Number(await page.locator("#gold").innerText());
  await page.mouse.click(x, y);
  await expect(progress).toHaveText("1 / 3");
  await expect(page.locator("#coordinates")).toHaveText("2 : 2");
  await page.mouse.click(x, y);
  await expect(progress).toHaveText("1 / 3");
  const spent = gold - Number(await page.locator("#gold").innerText());
  expect(spent).toBe(38);
  await page.reload();
  await expect(progress).toHaveText("1 / 3");
});

test.describe("touch exploration", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test("pinching is free and a tap on a price opens the tile", async ({
    page,
  }) => {
    await load(page);
    await page.locator("#collapse-inspector").tap();
    const box = (await page.locator("canvas").boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2 + (15 + 4 * 24) * 0.92;
    const session = await page.context().newCDPSession(page);
    for (const [type, spread] of [
      ["touchStart", 18],
      ["touchMove", 22],
      ["touchEnd", 0],
    ] as const) {
      await session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: spread
          ? [
              { x: x - spread, y },
              { x: x + spread, y },
            ]
          : [],
      });
    }
    await expect(page.locator(".progress-label strong")).toHaveText("0 / 3");
    await expect(page.locator("#zoom")).not.toHaveText("92%");
    const zoom = parseFloat(await page.locator("#zoom").innerText()) / 100;
    await page.touchscreen.tap(
      x,
      box.y + box.height / 2 + (15 + 4 * 24) * zoom,
    );
    await expect(page.locator(".progress-label strong")).toHaveText("1 / 3");
    await expect(page.locator("#coordinates")).toHaveText("2 : 2");
    await expect(page.locator(".inspector")).toHaveClass(/collapsed/);
  });
});

test("a player completes the first chapter, sees production, and reloads the same kingdom", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 960 });
  await load(page);
  const select = navigator(page);
  for (const [x, y] of [
    [0, 4],
    [1, 3],
    [-1, 3],
  ]) {
    await select(x, y);
    await page
      .getByRole("button", { name: "Исследовать", exact: true })
      .click();
  }
  await page.locator("#claim").click();
  await page.locator('[data-tool="road"]').click();
  for (const x of [-1, -2]) {
    await select(x, 0);
    await page.locator("#do-action").click();
  }
  await expect(page.locator("#population")).toHaveText("20");
  await page.locator("#claim").click();
  await page.locator('[data-tool="farm"]').click();
  await select(1, 1);
  await page.locator("#do-action").click();
  await expect(page.locator("#food-rate")).toHaveText("+45 / мин");
  await page.locator("#claim").click();
  await page.locator('[data-tool="lumber"]').click();
  await select(-1, 1);
  await page.locator("#do-action").click();
  await expect(page.locator("#wood-rate")).toHaveText("+54 / мин");
  await page.locator("#claim").click();
  await select(0, 0);
  await page.getByRole("button", { name: "Улучшить до усадьбы" }).click();
  await expect(page.locator("#level-name")).toHaveText("Усадьба");
  await page.locator("#claim").click();
  await page.locator('[data-tool="house"]').click();
  for (const [x, y] of [
    [1, 0],
    [-1, 2],
    [1, 2],
  ]) {
    await select(x, y);
    await page.locator("#do-action").click();
  }
  await expect(page.locator("#population")).toHaveText("52");
  await page.locator("#claim").click();
  await expect(page.getByText("Первая глава завершена")).toBeVisible();
  await page.reload();
  await expect(page.locator("#level-name")).toHaveText("Усадьба");
  await expect(page.locator("#population")).toHaveText("52");
  await expect(page.getByText("Первая глава завершена")).toBeVisible();
  expect(errors).toEqual([]);
  await page.screenshot({ path: "test-results/kingdom-desktop.png" });
});

test("mouse selection, zoom, help, settings and mobile controls work", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await load(page);
  await expect(page.locator("#zoom")).toHaveText("92%");
  const before = await page.locator("#zoom").innerText();
  await page.getByRole("button", { name: "Приблизить карту" }).click();
  expect(await page.locator("#zoom").innerText()).not.toBe(before);
  await page.getByRole("button", { name: "Отдалить карту" }).click();
  await page.getByRole("button", { name: "Свернуть описание клетки" }).click();
  await expect(page.locator(".inspector")).toHaveClass(/collapsed/);
  // The rendered canvas is centered on (0,-15). Click the grass at (1,1).
  const canvas = (await page.locator("canvas").boundingBox())!;
  await page.mouse.click(
    canvas.x + canvas.width / 2,
    canvas.y + canvas.height / 2 + 63 * 0.92,
  );
  await expect(page.locator("#coordinates")).toHaveText("1 : 1");
  await page.locator('[data-tool="farm"]').click();
  await expect(page.locator("#do-action")).toBeVisible();
  await page.locator("#do-action").click();
  await expect(page.locator("#tile-title")).toHaveText("Пшеничная ферма");
  await expect(page.locator("#food-rate")).toHaveText("+45 / мин");
  await page.getByRole("button", { name: "Как играть" }).click();
  await expect(page.locator("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  await page.getByRole("button", { name: "Настройки и сохранение" }).click();
  await expect(page.getByText("Сохранение и настройки")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать сохранение" }).click();
  expect((await download).suggestedFilename()).toBe("quiet-valley-save.json");
  await page.getByRole("button", { name: "Закрыть", exact: true }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "test-results/kingdom-mobile.png" });
});

test("offline reward survives reload without being awarded twice", async ({
  page,
}) => {
  await load(page);
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("quiet-valley.v1")!);
    saved.lastSaved = Date.now() - 3_600_000;
    saved.resources = { gold: 0, wood: 0, food: 0 };
    localStorage.setItem("quiet-valley.v1", JSON.stringify(saved));
  });
  // A second tab reads the same browser save without triggering the first tab's pagehide save.
  const second = await page.context().newPage();
  await second.goto("/");
  await expect(second.getByText("Долина ждала вас.")).toBeVisible();
  await expect(second.locator("#gold")).toHaveText("5 000");
  const wood = Number(
    (await second.locator("#wood").innerText()).replace(/\s/g, ""),
  );
  expect(wood).toBeGreaterThanOrEqual(720);
  await second.reload();
  await expect(second.locator("dialog")).not.toBeVisible();
  const woodAfter = Number(
    (await second.locator("#wood").innerText()).replace(/\s/g, ""),
  );
  expect(woodAfter - wood).toBeLessThan(3);
  await second.close();
});
