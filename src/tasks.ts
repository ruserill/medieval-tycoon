import "@fontsource-variable/golos-text";
import "@fontsource-variable/podkova";
import "./tasks.css";

// A read-only view of the game's public issue tracker. The game and its saves
// never load on this page. All external text is rendered as text, not markup.
const project = "ruserill/medieval-tycoon";
const statusOrder = [
  "В работе",
  "На проверке",
  "К выпуску",
  "В планах",
  "В проде",
];
const roles = [
  "Разработчик",
  "Художник",
  "Интерфейс",
  "Геймдизайн",
  "Тестирование",
];
type Issue = {
  number: number;
  title: string;
  state: string;
  body: string | null;
  labels: { name: string }[];
  pull_request?: unknown;
  updated_at: string;
};
type Task = {
  id: number;
  title: string;
  role: string;
  status: string;
  time: string;
  description: string;
};

function readTasks(issues: Issue[]): Task[] {
  return issues.flatMap((issue) => {
    if (issue.pull_request || !Number.isSafeInteger(issue.number)) return [];
    const tags = issue.labels.map((l) => l.name);
    const role = roles.find((r) => tags.includes(r));
    const status = statusOrder.find((x) => tags.includes(x));
    if (!role || !status) return [];
    return [
      {
        id: issue.number,
        title: issue.title,
        description: (issue.body ?? "").split(/\r?\n/)[0],
        role,
        status,
        time: issue.updated_at,
      },
    ];
  });
}

const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
function tag<K extends keyof HTMLElementTagNameMap>(
  type: K,
  content: string,
  css = "",
) {
  const node = document.createElement(type);
  node.textContent = content;
  node.className = css;
  return node;
}
const role = el<HTMLSelectElement>("role"),
  query = el<HTMLInputElement>("query"),
  reload = el<HTMLButtonElement>("reload"),
  board = el("board");
const stamp = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
let tasks: Task[] = [],
  chosen = "";
for (const name of roles) role.add(new Option(name, name));
function render() {
  const search = query.value.trim().toLowerCase().replace(/^#/, "");
  const available = tasks.filter(
    (t) =>
      (!role.value || t.role === role.value) &&
      (!search ||
        String(t.id) === search ||
        t.title.toLowerCase().includes(search)),
  );
  const states = el("states");
  const focused =
    document.activeElement instanceof HTMLButtonElement &&
    states.contains(document.activeElement);
  states.replaceChildren();
  for (const status of ["", ...statusOrder]) {
    const n = available.filter((t) => !status || t.status === status).length;
    const button = tag("button", status || "Все");
    button.append(tag("b", String(n)));
    button.dataset.state = String(statusOrder.indexOf(status));
    button.setAttribute("aria-pressed", String(chosen === status));
    button.onclick = () => {
      chosen = status;
      render();
    };
    states.append(button);
    if (focused && chosen === status) button.focus({ preventScroll: true });
  }
  const filtered = available.filter((t) => !chosen || t.status === chosen);
  el("count").textContent = `Показано ${filtered.length} из ${tasks.length}`;
  board.replaceChildren();
  if (!filtered.length) {
    const empty = tag("div", "По этим условиям задач нет.", "empty");
    const reset = tag("button", "Сбросить фильтры");
    reset.onclick = () => {
      role.value = query.value = chosen = "";
      render();
    };
    empty.append(reset);
    board.append(empty);
  }
  for (const state of statusOrder) {
    const subset = filtered.filter((t) => t.status === state);
    if (!subset.length) continue;
    const section = tag("section", ""),
      title = tag("h2", state);
    section.dataset.state = String(statusOrder.indexOf(state));
    title.append(tag("b", String(subset.length)));
    const cards = tag("div", "", "cards");
    for (const item of subset) {
      const link = tag("a", "", "task");
      link.href = `https://github.com/${project}/issues/${item.id}`;
      const meta = tag("div", "", "meta");
      meta.append(tag("span", item.role), tag("span", "#" + item.id));
      const time = tag("time", stamp.format(new Date(item.time)));
      time.dateTime = item.time;
      link.append(
        meta,
        tag("h3", item.title),
        tag("p", item.description),
        time,
      );
      cards.append(link);
    }
    section.append(title, cards);
    board.append(section);
  }
}
async function refresh() {
  reload.disabled = true;
  board.setAttribute("aria-busy", "true");
  const summary = el("summary");
  summary.textContent = "Получаем задачи из GitHub…";
  const cancel = new AbortController();
  const timeout = setTimeout(() => cancel.abort(), 10000);
  try {
    const url = `https://api.github.com/repos/${project}/issues?state=all&per_page=100&sort=updated&direction=desc`;
    const response = await fetch(url, {
      credentials: "omit",
      cache: "no-cache",
      referrerPolicy: "no-referrer",
      signal: cancel.signal,
    });
    if (!response.ok) throw Error("GitHub " + response.status);
    const issues: Issue[] = await response.json();
    const next = readTasks(issues);
    if (!next.length) throw Error("No labelled tasks");
    tasks = next;
    el("filters").hidden = false;
    render();
    const now = stamp.format(new Date());
    summary.textContent = `Обновлено ${now} · GitHub Issues${issues.length === 100 ? " · последние 100 записей" : ""}`;
  } catch {
    summary.textContent = tasks.length
      ? "Показаны предыдущие данные. Обновить их сейчас не удалось."
      : "Не удалось загрузить задачи. Попробуйте ещё раз или откройте GitHub Issues.";
  } finally {
    clearTimeout(timeout);
    reload.disabled = false;
    board.setAttribute("aria-busy", "false");
  }
}
reload.onclick = refresh;
query.oninput = render;
role.onchange = render;
void refresh();
