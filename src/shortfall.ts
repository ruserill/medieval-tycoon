import type { Price, State } from "./game";
import { missingResources, resourceImage } from "./goods-ui";
import "./shortfall.css";

type Anchor = { x: number; y: number; bottom?: number };

export function bindShortfall(
  state: () => State,
  openShop: (missing: string) => void,
) {
  const note = document.createElement("div");
  note.id = "shortfall";
  note.setAttribute("role", "status");
  note.setAttribute("aria-live", "polite");
  note.setAttribute("aria-atomic", "true");
  note.popover = "manual";
  let timer: number;
  function hide() {
    window.clearTimeout(timer);
    note.remove();
  }
  function show(price: Partial<Price>, { x, y, bottom }: Anchor) {
    const short = missingResources(state(), price);
    if (!short.length) return false;
    hide();
    const gems = short.find((row) => row.resource === "gems");
    if (gems) {
      openShop(gems.text);
      return true;
    }
    note.innerHTML = `Не хватает <div>${short
      .map(
        ({ resource, text }) =>
          `<span>${resourceImage(resource)}${text}</span>`,
      )
      .join("")}</div>`;
    // Keep the message above native dialogs and outside scrolling panels.
    (document.querySelector("dialog[open]") ?? document.body).append(note);
    note.showPopover?.();
    const { offsetWidth: w, offsetHeight: h } = note;
    const inset = 6;
    const top = y - h - 10;
    note.style.left =
      Math.max(inset, Math.min(innerWidth - w - inset, x - w / 2)) + "px";
    note.style.top =
      Math.max(
        inset,
        Math.min(
          innerHeight - h - inset,
          top < inset ? (bottom ?? y) + 10 : top,
        ),
      ) + "px";
    timer = window.setTimeout(hide, 2600);
    return true;
  }
  function showForButton(button: HTMLButtonElement) {
    if (!button.dataset.shortfall) return;
    const bounds = button.getBoundingClientRect();
    show(JSON.parse(button.dataset.shortfall), {
      x: bounds.left + bounds.width / 2,
      y: bounds.top,
      bottom: bounds.bottom,
    });
  }
  // A swipe on a long list must not open the shop. Only consume completed
  // activations, before any handler can start or confirm the original order.
  document.addEventListener(
    "click",
    (event) => {
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLButtonElement>(
        "button:enabled[data-shortfall]",
      );
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      showForButton(button);
    },
    true,
  );
  // Disabled native buttons don't fire click. Preserve disabled semantics and
  // listen before the event reaches the button or its icon.
  document.addEventListener(
    "pointerdown",
    (event) => {
      hide();
      if (
        !event.isPrimary ||
        event.button !== 0 ||
        !(event.target instanceof Element)
      )
        return;
      const button = event.target.closest<HTMLButtonElement>(
        "button:disabled[data-shortfall]",
      );
      if (button) showForButton(button);
    },
    true,
  );
  // Dialog close events are queued. A quick tap can already have opened
  // a new notice on the map by the time the menu's event is delivered.
  document.addEventListener("close", (event) => {
    const owner = note.parentElement;
    if (owner instanceof HTMLDialogElement && event.target === owner && !owner.open)
      hide();
  }, true);
  document.addEventListener("scroll", hide, true);
  window.addEventListener("resize", hide);
  return show;
}
