// The art catalogue is read-only. Loading it never starts the game clock
// or reads/writes local storage, even if a game is open in another tab.
const query = new URLSearchParams(location.search);
if (query.get("gallery") === "stone") {
  void import("./stone-gallery");
} else if (query.get("gallery") === "towns") {
  void import("./gallery");
} else if (query.get("new") === "1" && !query.has("demo")) {
  // Viewing a link must never change a save or start offline calculations.
  void import("./restart");
} else {
  void import("./main");
}
