import "./restart.css";
import { startOver } from "./save";
import { BANNERS } from "./world";
import { capitalArt } from "./town-art";
import { poly } from "./drawing";

// This screen loads before the game. It never advances, migrates or
// autosaves the previous kingdom, including when a link is previewed.
document.title = "Начать с нуля · Тихая долина";
document.querySelector("#app")!.innerHTML = `
  <main class="restart">
    <div class="brand"><img src="/favicon.svg" alt="" width="24" height="24"/>Тихая долина</div>
    <canvas width="612" height="432" aria-hidden="true"></canvas>
    <h1>Начать с нуля?</h1>
    <p>В новой долине поместье и все деревни займут по четыре клетки. Вы начнёте с первого уровня.</p>
    <p class="warning">Текущая игра и её резервная копия будут удалены из этого браузера. Отменить это действие нельзя.</p>
    <button id="confirm-reset">Удалить сохранения и начать с нуля</button>
    <a href="/">Вернуться в игру</a>
    <p role="alert" hidden></p>
  </main>`;

const c = document.querySelector("canvas")!.getContext("2d")!;
c.scale(3, 3);
c.translate(102, 90);
poly(
  c,
  [
    [-96, 0],
    [96, 0],
    [96, 4],
    [0, 52],
    [-96, 4],
  ],
  "#79914e",
);
poly(
  c,
  [
    [0, -48],
    [96, 0],
    [0, 48],
    [-96, 0],
  ],
  "#bad079",
  "#789453",
);
capitalArt(c, 1, BANNERS.amber[1]);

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
