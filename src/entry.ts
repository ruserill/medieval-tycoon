// The art catalogue is read-only. Loading it never starts the game clock
// or reads/writes local storage, even if a game is open in another tab.
if (new URLSearchParams(location.search).get("gallery") === "towns") {
  void import("./gallery");
} else {
  void import("./main");
}
