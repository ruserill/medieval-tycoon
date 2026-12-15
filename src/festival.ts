import type Phaser from "phaser";
import { BANNERS, type State } from "./world.ts";

let audio: AudioContext | undefined;
// Gentle inharmonic bell partials. Only run inside a successful upgrade gesture.
function chime(capital: boolean) {
  if (typeof AudioContext === "undefined") return;
  try {
    if (!audio || audio.state === "closed") audio = new AudioContext();
    if (audio.state === "suspended") void audio.resume().catch(() => {});
    const notes = capital ? [392, 493.88, 587.33, 783.99] : [493.88, 659.26];
    for (const [index, note] of notes.entries()) {
      const start = audio.currentTime + index * 0.17;
      for (const [partial, level] of [
        [1, 0.036],
        [2.013, 0.011],
        [2.71, 0.005],
      ]) {
        const oscillator = audio.createOscillator(),
          gain = audio.createGain();
        oscillator.frequency.value = note * partial;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(level, start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.6 / partial);
        oscillator.connect(gain);
        gain.connect(audio.destination);
        oscillator.start(start);
        oscillator.stop(start + 1.7);
        oscillator.onended = () => {
          oscillator.disconnect();
          gain.disconnect();
        };
      }
    }
  } catch {
    /* Muted devices can still display the procession. */
  }
}

export function celebrate(
  scene: Phaser.Scene,
  s: State,
  x: number,
  y: number,
  capital: boolean,
  wide: boolean,
  reduced: boolean,
) {
  if (!s.bellsMuted) chime(capital);
  if (reduced) return;
  const colours = [
    0xffe6a1,
    Number("0x" + BANNERS[s.banner][1].slice(1)),
    0xd46e3b,
    0x679361,
  ];
  const group = scene.add.container(x, y).setDepth(2400);
  const party = Array.from({ length: capital ? 6 : 4 }, (_, i) => {
    const body = scene.add
      .image(0, 0, "person-" + (i % 4) + "-0")
      .setDisplaySize(14, 19.6)
      .setOrigin(0.5, 25 / 28);
    const person = scene.add.container(0, 0, [body]);
    if (i === 0 || i === 3) {
      const banner = scene.add.graphics();
      banner.lineStyle(1.3, 0x785034).lineBetween(3, -2, 3, -23);
      banner.fillStyle(colours[1]).fillTriangle(3, -23, 14, -20, 3, -16);
      person.add(banner);
    }
    group.add(person);
    return { person, body };
  });
  const confetti = Array.from({ length: capital ? 29 : 18 }, (_, i) => {
    const p = scene.add.rectangle(0, 0, 2.1, 4, colours[i % 4]);
    group.add(p);
    return p;
  });
  const extent = wide ? 77 : 38;
  const move = 2100,
    stagger = 225;
  scene.tweens.addCounter({
    from: 0,
    to: move + stagger * (party.length - 1),
    duration: move + stagger * (party.length - 1),
    onUpdate: (tween) => {
      const time = tween.getValue() ?? 0;
      for (const [i, { person, body }] of party.entries()) {
        const t = (time - i * stagger) / move;
        person.visible = t >= 0 && t <= 1;
        if (!person.visible) continue;
        const a = extent * (2 * t - 1);
        person.setPosition(a, extent * 0.51 - Math.abs(a) * 0.5);
        person.setAlpha(Math.min(1, 10 * t, 10 * (1 - t)));
        body.setTexture(
          `person-${i % 4}-${Math.floor((time + i * 70) / 130) % 4}`,
        );
      }
      for (const [i, p] of confetti.entries()) {
        const t = (time - (i % 7) * 91) / 1800;
        p.visible = t >= 0 && t <= 1;
        if (!p.visible) continue;
        p.x = Math.sin(i * 12.3) * extent * t + Math.sin(14 * t + i) * 3;
        p.y = -23 - 4 * t * (1 - t) * (42 + (i % 5) * 11) + 36 * t;
        p.rotation = t * 10 + i;
        p.alpha = Math.min(1, 5 * (1 - t));
      }
    },
    onComplete: () => group.destroy(),
  });
}
