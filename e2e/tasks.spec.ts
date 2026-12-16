import { test, expect } from "@playwright/test";
import { SAVE_KEY } from "../src/save";

test("the task board filters public issues, survives a failed refresh and never launches the game", async ({
  page,
}) => {
  const issue = (id: number, title: string, role: string, status: string) => ({
    number: id,
    title,
    labels: [{ name: role }, { name: status }],
    body: "Проверить в игре.\nПодробности",
    updated_at: "2026-02-01T00:00:00Z",
  });
  const issues = [
    issue(8, "Мельница и поля", "Геймдизайн", "На проверке"),
    issue(17, "Грамота <i>после повышения</i>", "Интерфейс", "В работе"),
    {
      ...issue(20, "Проверка кода", "Разработчик", "На проверке"),
      pull_request: {},
    },
    issue(18, "Без статуса", "Интерфейс", ""),
  ];
  let online = true;
  await page.route(
    "https://api.github.com/repos/ruserill/medieval-tycoon/issues?**",
    (route) =>
      online ? route.fulfill({ json: issues }) : route.fulfill({ status: 403 }),
  );
  await page.addInitScript(
    (key) => localStorage.setItem(key, "untouched"),
    SAVE_KEY,
  );
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/tasks/");
  const cards = page.locator(".task");
  await expect(cards).toHaveCount(2);
  await expect(cards.locator("i")).toHaveCount(0);
  await expect(cards.first()).toHaveAttribute(
    "href",
    "https://github.com/ruserill/medieval-tycoon/issues/17",
  );
  await page.locator("#query").fill("#8");
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("Мельница");
  await page.locator("#query").fill("");
  await page.locator("#role").selectOption("Интерфейс");
  await expect(cards).toHaveCount(1);
  await page
    .locator("#states button")
    .filter({ hasText: "На проверке" })
    .click();
  await expect(cards).toHaveCount(0);
  await page.getByRole("button", { name: "Сбросить фильтры" }).click();
  await expect(cards).toHaveCount(2);
  online = false;
  await page.locator("#reload").click();
  await expect(page.locator("#summary")).toContainText("предыдущие данные");
  await expect(cards).toHaveCount(2);
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(
    await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY),
  ).toBe("untouched");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
