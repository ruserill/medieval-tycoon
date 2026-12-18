import Phaser from "phaser";
import { frameRate, FrameClock, type Motion } from "./frame-budget";
import type { ValleyScene } from "./scene";

// Phaser's fps.target only tunes its time estimator. Its default loop still
// redraws on every vsync, including on 120 Hz phones behind HTML dialogs.
export class ValleyGame extends Phaser.Game {
  private clock = new FrameClock();
  private view?: ValleyScene;
  private dialog?: HTMLDialogElement;
  private mobile = matchMedia("(pointer: coarse), (max-width: 760px)");
  private busyUntil = 0;
  // A held action or a passive tick can arrive between the last busy frame
  // and sleep. Keep the repaint pending until Phaser actually presents it.
  private needsFrame = false;
  // Loading and resizing can both leave an empty canvas behind a dialog.
  // Allow one full render in that case, then sleep until the dialog closes.
  private needsBackdrop = true;
  private lastInteraction = 0;
  private sleeping = false;
  private wakeId = 0;
  private idleTimer = 0;
  private waitingForPulse = false;
  private idleFrame = 0;
  private closing = false;

  connect(view: ValleyScene, dialog: HTMLDialogElement) {
    this.view = view;
    this.dialog = dialog;
    view.requestFrame = (duration = 100) => this.requestFrame(duration);
    const events = new AbortController();
    const options = { passive: true, capture: true, signal: events.signal };
    const interact = () => this.requestFrame(160);
    const resize = () => {
      this.needsBackdrop = true;
      this.requestFrame(650);
    };
    const resume = () => {
      if (!document.hidden && (!dialog.open || this.needsBackdrop))
        this.requestFrame(650);
    };
    for (const type of [
      "pointerdown",
      "pointerup",
      "wheel",
      "touchstart",
      "touchend",
      "keydown",
    ])
      window.addEventListener(type, interact, options);
    // Hover alone needn't wake a stationary map. Drag and pinch must.
    window.addEventListener(
      "pointermove",
      (e) => {
        if (e.buttons || e.pointerType === "touch") interact();
      },
      options,
    );
    // Orientation events can fire before the mobile viewport has settled.
    // Phaser may cache the new parent bounds while retaining its old canvas.
    // Listen to the element, including when the game loop is asleep.
    const parent = document.getElementById("game");
    const observer = new ResizeObserver(() => {
      if (!parent || !view.mapReady || this.closing) return;
      const { width, height } = parent.getBoundingClientRect();
      if (width < 2 || height < 2) return;
      const size = this.scale.gameSize;
      if (
        Math.abs(size.width - width) >= 1 ||
        Math.abs(size.height - height) >= 1
      ) {
        this.scale.setParentSize(width, height);
      }
      resize();
    });
    if (parent) observer.observe(parent);
    window.addEventListener("resize", resize, options);
    window.addEventListener("pageshow", resume, options);
    document.addEventListener("visibilitychange", resume, options);
    dialog.addEventListener("close", resume, options);
    const restore = () =>
      this.canvas.addEventListener("webglcontextrestored", resize, options);
    if (this.canvas) restore();
    else this.events.once("ready", restore);
    this.events.once("destroy", () => {
      events.abort();
      observer.disconnect();
      cancelAnimationFrame(this.wakeId);
      this.stopIdle();
    });
    this.requestFrame(350);
  }

  private stopIdle() {
    if (this.idleTimer) window.clearTimeout(this.idleTimer);
    if (this.idleFrame) cancelAnimationFrame(this.idleFrame);
    this.idleTimer = this.idleFrame = 0;
  }

  // A frame rate cap by itself would still run the JS loop at 60/120 Hz.
  // During ambient motion tick Phaser only once per scheduled frame.
  // Real input cancels both stages and resumes the normal loop immediately.
  private idleUntilFrame(pulseDelay?: number) {
    if (this.wakeId || this.idleTimer || this.idleFrame || this.closing) return;
    this.sleeping = true;
    this.loop.sleep();
    this.waitingForPulse = pulseDelay !== undefined;
    this.idleTimer = window.setTimeout(() => {
      this.idleTimer = 0;
      if (document.hidden || this.dialog?.open) return;
      this.idleFrame = requestAnimationFrame(() => {
        this.idleFrame = 0;
        this.loop.tick();
      });
    }, pulseDelay ?? this.clock.delay(performance.now()));
  }

  // A passive refill changes the bar even on a sleeping map, but must
  // not restart ambient animation or extend the power-saving timeout.
  refreshStill() {
    if (
      (this.idleTimer && !this.waitingForPulse) ||
      this.idleFrame ||
      this.dialog?.open ||
      document.hidden
    )
      return;
    const last = this.lastInteraction;
    this.requestFrame(0);
    this.lastInteraction = last;
  }

  requestFrame(duration = 100) {
    const now = performance.now();
    this.lastInteraction = now;
    this.needsFrame = true;
    this.busyUntil = Math.max(now + duration, this.busyUntil);
    if (!this.sleeping || this.wakeId) return;
    this.stopIdle();
    // A synchronous wake also runs a game step. Don't do that halfway
    // through a pointer event, scene rebuild or a DOM resize.
    this.wakeId = requestAnimationFrame(() => {
      this.wakeId = 0;
      if (
        !this.closing &&
        (document.hidden || (this.dialog?.open && !this.needsBackdrop))
      )
        return;
      this.sleeping = false;
      this.clock.reset();
      this.busyUntil = Math.max(performance.now() + 50, this.busyUntil);
      this.loop.wake();
    });
  }

  override step(time: number, delta: number) {
    const view = this.view;
    // The loader and first render have to finish, even if a dialog (e.g.
    // offline earnings) is already open when the page loads.
    if (!view?.mapReady || this.closing) return super.step(time, delta);
    const motion: Motion = view.motion;
    const covered = document.hidden || (this.dialog?.open && !this.needsBackdrop);
    let hz =
      covered
        ? 0
        : frameRate(
            motion,
            this.mobile.matches,
            view.economy,
            time - this.lastInteraction,
            this.needsFrame || time < this.busyUntil,
          );
    if (!hz && !covered && motion !== "still") {
      const delay = view.chestPulseDelay(time);
      if (delay === 0) hz = 8;
      else if (Number.isFinite(delay)) return this.idleUntilFrame(delay);
    }
    if (!hz) {
      this.stopIdle();
      this.sleeping = true;
      this.loop.sleep();
      return;
    }
    const elapsed = this.clock.next(time, hz);
    if (elapsed !== undefined) {
      this.needsFrame = false;
      this.needsBackdrop = false;
      super.step(time, elapsed);
    }
    if (hz <= 15) this.idleUntilFrame();
    else if (this.sleeping) this.requestFrame(0);
  }

  override destroy(removeCanvas: boolean, noReturn?: boolean) {
    this.closing = true;
    super.destroy(removeCanvas, noReturn);
    this.requestFrame();
  }
}
