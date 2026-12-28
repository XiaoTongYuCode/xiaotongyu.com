import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import sharp from "sharp";
import { start } from "../public/pawshift/play/runtime.js";
import catalog from "../public/pawshift/play/catalog.js";

const asset = (name) =>
  new URL("../public/pawshift/play/" + name, import.meta.url);
const bytes = gunzipSync(readFileSync(asset("play.wasm.gz")));
const boot = async (calm = false) => {
  const app = await start(bytes);
  app.layout(900, 560, 2, 0, +calm);
  frames(app, 12);
  return app;
};
function frames(app, n, states = new Set()) {
  let f;
  for (let i = 0; i < n; i++) {
    f = app.frame(0.05);
    assert.ok(f.length > 1000 && f.length === f[0]);
    assert.ok(f.every(Number.isFinite));
    states.add(f[1]);
  }
  return f;
}
const play = (app, id) => {
  const index = catalog.actions.findIndex(([name]) => name === id);
  assert.notEqual(index, -1);
  app.event(10 + index, 0, 0);
};

test("native gesture strip and skins stay in sync with the generated assets", async () => {
  const app = await boot();
  const faces = await sharp(readFileSync(asset("portraits.webp"))).metadata();
  assert.equal(faces.width, faces.height * catalog.pets.length);
  assert.equal(catalog.pets.length, 9);
  assert.equal(catalog.actions.length, 18);
  for (const [i, [id]] of catalog.pets.entries()) {
    const { width, height } = await sharp(
      readFileSync(asset(id + ".webp")),
    ).metadata();
    assert.equal(width, height * catalog.actions.length);
    app.layout(360, 540, 2, i, 0);
    const f = frames(app, 3);
    assert.ok(f[2] > 0 && f[2] < 360 && f[3] > 0 && f[3] < 540);
  }
});

test("all gestures play through the Swift rig, including four continuous naps", async () => {
  const clips = {
    left: 8,
    right: 9,
    both: 10,
    drag: 13,
    load: 4,
    scroll: 15,
    meow: 14,
    gentle: 12,
    hard: 11,
    move: 1,
    curl: 6,
    loaf: 6,
    side: 6,
    belly: 6,
  };
  const poses = new Set();
  for (const [id, , ms] of catalog.actions) {
    const app = await boot();
    const states = new Set();
    play(app, id);
    const f = frames(app, Math.ceil(ms / 50), states);
    if (id in clips) assert.ok(states.has(clips[id]), id);
    else assert.ok(f[13], id);
    if (clips[id] === 6) {
      assert.ok(states.has(5));
      poses.add(f.slice(15).join(","));
    }
    if (id === "drink") assert.ok(f[8] < 1 && f[11] === 1);
    if (id === "eat") assert.ok(f[8] === 1 && f[11] < 1);
    if (id === "sniff") assert.ok(f[8] === 1 && f[11] === 1);
    if (id === "beg") assert.equal(f[11], 0);
  }
  assert.equal(poses.size, 4);
});

test("gentle wiggle and a sustained steering turn interrupt active clips", async () => {
  for (const sign of [1, -1]) {
    const app = await boot();
    play(app, "scroll");
    frames(app, 6);
    for (const dx of [0, 18, -18, 18]) {
      app.event(0, 450 + dx, 260 + dx);
      assert.notEqual(frames(app, 2)[1], 12);
    }
    app.event(0, 450, 260);
    assert.equal(frames(app, 1)[1], 12);
    for (let i = 0; i <= 84; i++) {
      const angle = (sign * i * Math.PI) / 8;
      app.event(0, 450 + 185 * Math.cos(angle), 260 + 95 * Math.sin(angle));
      app.frame(1 / 30);
    }
    assert.equal(frames(app, 1)[1], 11);
  }
});

test("mouse circles without a body turn and slow steering do not trigger a spin", async () => {
  for (const [radius, seconds] of [[2, 0.8], [185, 0.9], [185, 3.5], [185, 0]]) {
    const app = await boot();
    for (let i = 0; i <= 120; i++) {
      const a = (i * Math.PI) / 60;
      app.event(0, 450 + radius * Math.cos(a), 260 + radius * Math.sin(a), i * seconds * 1000 / 120);
      if (seconds > 0) assert.notEqual(app.frame(seconds / 120)[1], 11);
    }
    const states = new Set();
    frames(app, 24, states);
    assert.ok(!states.has(11), String(radius));
  }
});

test("broad back-and-forth swipes trigger neither shake, including dense input", async () => {
  for (const width of [76, 108, 240, 420]) {
    const app = await boot();
    for (let i = 0; i <= 60; i++) {
      const x = 450 + (width / 2) * Math.cos((i * Math.PI) / 10);
      app.event(0, x, 260 + Math.sin(i) * 2, i * 10);
      assert.ok(![11, 12].includes(app.frame(1 / 60)[1]), String(width));
    }
  }
});

test("long press moves a bowl, tap refills it, and reflow preserves its location", async () => {
  const app = await boot();
  play(app, "beg");
  let f = frames(app, 40);
  const x = f[9],
    y = f[10] - 10;
  assert.equal(f[11], 0);
  app.event(1, x, y);
  app.event(4, x, y);
  f = frames(app, 30);
  assert.equal(f[11], 1);
  app.event(1, x, y);
  assert.equal(frames(app, 10)[12], 1);
  app.event(0, x - 110, y - 90);
  app.event(4, x - 110, y - 90);
  f = frames(app, 5);
  assert.equal(f[12], 0);
  assert.ok(Math.abs(f[9] - x + 110) < 1);
  assert.ok(Math.abs(f[10] - y + 80) < 1);
  const u = f[9] / 900;
  app.layout(550, 480, 1, 0, 0);
  assert.ok(Math.abs(frames(app, 3)[9] / 550 - u) < 0.01);
});

test("quiet page and pointer exit trigger autonomous play, interrupted by fresh input", async () => {
  const app = await boot();
  // Away from home, even a randomly chosen immediate return takes a walk.
  app.event(0, 760, 455);
  frames(app, 35);
  app.event(8, 0, 0);
  assert.equal(frames(app, 1)[13], 1);
  app.event(0, 710, 405);
  assert.equal(frames(app, 2)[13], 0);
  app.event(7, 0, 0);
  assert.equal(frames(app, 6)[13], 0);
  assert.equal(frames(app, 8)[13], 1);
  const calm = await boot(true);
  calm.event(8, 0, 0);
  assert.equal(frames(calm, 5)[13], 0);
});

test("rapid pointer motion leaves room for a continuous run to the stopped pointer", async () => {
  for (const hz of [30, 60, 120]) {
    const app = await boot();
    app.layout(1480, 800, 1, 0, 0);
    app.event(0, 160, 350);
    frames(app, 34);
    const tick = () => app.frame(1 / hz);
    app.event(0, 162, 350);
    let x = tick()[2];
    let runs = 0;
    for (let i = 0; i < hz; i++) {
      // Coalesced input can cover the entire playground within one frame.
      if (i === 0) app.event(0, 1320, 350);
      const f = tick();
      if (f[1] === 2) runs++;
      assert.ok(Math.abs(f[2] - x) <= 1400 / hz, "one-frame jump");
      if (i === Math.floor(hz / 5)) {
        assert.ok(f[2] > 300 && f[2] < 650, "visibly in pursuit");
      }
      x = f[2];
    }
    assert.ok(runs > hz / 2 && Math.abs(1320 - x) < 92);
    let spin = false;
    for (let i = 0; i < 2 * hz; i++) {
      // Five fast reversals span the floor, outside the shake gesture range.
      const u = Math.min(5, (i + 1) / (hz / 10));
      app.event(0, 160 + 1160 * Math.abs((u % 2) - 1), 350);
      const f = tick();
      spin ||= f[1] === 11;
      assert.ok(Math.abs(f[2] - x) <= 1400 / hz, "jump on reversal");
      x = f[2];
    }
    assert.ok(!spin && Math.abs(x - 160) < 92);
  }
});
