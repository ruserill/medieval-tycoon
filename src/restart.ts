import "@fontsource-variable/golos-text";
import "@fontsource-variable/podkova";
import "./restart.css";
import { startOver } from "./save";
import { BANNERS, MAP_SIZE, WORLD_SIZE } from "./world";
import { paintIsoTown } from "./iso-town";
import { paintCourtyard } from "./courtyard";

// This screen loads before the game. It never advances, migrates or
// autosaves the previous kingdom, including when a link is previewed.
document.title = "Начать с нуля · Тихая долина";
document.querySelector("#app")!.innerHTML = `
  <main class="restart">
    <div class="brand"><img src="/art/crest.svg" alt="" width="36" height="36"/>Тихая долина</div>
    <canvas width="612" height="432" aria-hidden="true"></canvas>
    <h1>Начать с нуля?</h1>
    <p>Вас ждёт новая долина с другими лесами, холмами и деревнями. Начните с поместья первого уровня на участке ${MAP_SIZE}×${MAP_SIZE}. Земли откроются постепенно, до ${WORLD_SIZE}×${WORLD_SIZE} клеток.</p>
    <p class="warning">Текущая игра и её резервная копия будут удалены из этого браузера. Отменить это действие нельзя.</p>
    <button id="confirm-reset">Удалить сохранения и начать с нуля</button>
    <a href="/">Вернуться в игру</a>
    <p role="alert" hidden></p>
  </main>`;

const c = document.querySelector("canvas")!.getContext("2d")!;
c.scale(3, 3);
c.translate(102, 90);
paintCourtyard(c, true, 1);
paintIsoTown(c, true, 1, BANNERS.amber[1], true);

const button = document.querySelector<HTMLButtonElement>("#confirm-reset")!;
button.onclick = () => {
  button.disabled = true;
  try {
    startOver(localStorage);
    location.replace("/");
  } catch {
    const message = document.querySelector<HTMLElement>('[role="alert"]')!;
    message.hidden = false;
    message.textContent =
      "Не удалось создать новую игру. Проверьте доступ к хранилищу браузера и свободное место.";
    button.disabled = false;
  }
};
