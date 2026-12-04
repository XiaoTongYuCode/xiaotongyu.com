// Fixed seeds keep the print stable across resizes. Only small transparent
// moving details are redrawn. The landscape and paper are printed once per size.
customElements.define(
  "coast-view",
  class extends HTMLElement {
    connectedCallback() {
      this.time = 0;
      this.flights = skyTraffic();
      this.motion = matchMedia("(prefers-reduced-motion: reduce)");
      this.paused = this.motion.matches;
      this.control = this.parentElement.querySelector(".still");
      this.control.onclick = () => {
        this.paused = !this.paused;
        this.sync();
      };
      this.preference = () => {
        this.paused = this.motion.matches;
        this.sync();
      };
      this.motion.addEventListener("change", this.preference);
      this.visibility = () => this.sync();
      document.addEventListener("visibilitychange", this.visibility);
      this.inView = true;
      this.viewport = new IntersectionObserver(([entry]) => {
        this.inView = entry.isIntersecting;
        this.sync();
      });
      this.viewport.observe(this);
      this.resize = new ResizeObserver(() => this.print());
      this.resize.observe(this);
      this.resize.observe(this.parentElement.querySelector(".intro .get"));
      this.sync();
    }
    disconnectedCallback() {
      this.viewport.disconnect();
      this.resize.disconnect();
      this.motion.removeEventListener("change", this.preference);
      document.removeEventListener("visibilitychange", this.visibility);
      cancelAnimationFrame(this.frame);
    }
    sync() {
      const label = this.paused ? "播放风景动画" : "暂停风景动画";
      this.control.title = label;
      this.control.setAttribute("aria-label", label);
      this.control.innerHTML = icon(
        this.paused ? "M8 5l11 7-11 7z" : "M9 5v14M15 5v14",
      );
      cancelAnimationFrame(this.frame);
      if (this.paused || document.hidden || !this.inView) return;
      let last = performance.now();
      const tick = (now) => {
        if (now - last >= 40) {
          this.time += Math.min(100, now - last) / 1000;
          last = now;
          this.animatePrint?.(this.time);
        }
        this.frame = requestAnimationFrame(tick);
      };
      this.frame = requestAnimationFrame(tick);
    }
    print() {
      const w = this.clientWidth,
        h = this.clientHeight;
      if (!w || !h) return;
      this.replaceChildren();
      const mobile = innerWidth <= 800,
        d = Math.min(2, devicePixelRatio, 2600 / w);
      let seed = 91817;
      const rand = () =>
        (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
      const between = (a, b) => a + (b - a) * rand();
      const mix = (a, b, t) => a + (b - a) * t;
      const table = Float32Array.from({ length: 4096 }, () => rand() * 2 - 1);
      const noise = (x) => {
        let i = Math.floor(x),
          f = x - i;
        return mix(table[i & 4095], table[(i + 1) & 4095], f * f * (3 - 2 * f));
      };
      const rough = (x) =>
        noise(x) * 0.45 +
        noise(x * 2.3) * 0.25 +
        noise(x * 5.1) * 0.15 +
        noise(x * 12) * 0.08 +
        noise(x * 29) * 0.045 +
        noise(x * 76) * 0.025;
      const layer = (x = 0, y = 0, width = w, height = h) => {
        const el = document.createElement("canvas");
        el.width = Math.ceil(width * d);
        el.height = Math.ceil(height * d);
        Object.assign(el.style, {
          left: x + "px",
          top: y + "px",
          width: width + "px",
          height: height + "px",
        });
        this.append(el);
        const c = el.getContext("2d");
        c.scale(d, d);
        return c;
      };
      const oval = (c, x, y, a, b, color, tilt = 0) => {
        c.fillStyle = color;
        c.beginPath();
        c.ellipse(x, y, a, b, tilt, 0, Math.PI * 2);
        c.fill();
      };
      const poly = (c, color, ...pts) => {
        c.fillStyle = color;
        c.beginPath();
        for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
        c.closePath();
        c.fill();
      };
      const controls = this.parentElement
        .querySelector(".intro .get")
        .getBoundingClientRect();
      const bounds = this.getBoundingClientRect();
      this.animatePrint = drawCoast({
        flights: this.flights,
        clearY: controls.bottom - bounds.top,
        clearX: controls.right - bounds.left,
        w,
        h,
        mobile,
        layer,
        oval,
        poly,
        rand,
        between,
        noise,
        rough,
      });
      this.animatePrint(this.time);
    }
  },
);

function drawCoast({
  flights,
  clearX,
  clearY,
  w,
  h,
  mobile,
  layer,
  oval,
  poly,
  rand,
  between,
  noise,
  rough,
}) {
  let c = layer();
  const moves = [];
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const rect = (g, x, y, a, b, col) => {
    g.fillStyle = col;
    g.fillRect(x, y, a, b);
  };
  function wash(g, x, y, X, Y, ...colors) {
    const grad = g.createLinearGradient(x, y, X, Y);
    colors.forEach((v, i) => grad.addColorStop(i / (colors.length - 1), v));
    return grad;
  }
  function drift(g, x, y, rate, phase = 0) {
    moves.push(
      (t) =>
        (g.canvas.style.transform = `translate(${x * Math.sin(t * rate + phase)}px,${y * Math.cos(t * rate * 0.8 + phase)}px)`),
    );
  }
  function cloud(x, y, r) {
    const g = layer(x - r * 1.5, y - r, r * 3, r * 1.45);
    for (let i = 0; i < 320; i++) {
      const a = between(-1, 1),
        b = Math.exp(-4 * a * a) * 0.44 + 0.08 + 0.09 * noise(a * 9);
      oval(
        g,
        (1.5 + a) * r,
        (1 - rand() * b) * r,
        r * between(0.05, 0.34),
        r * between(0.02, 0.13),
        "#fffdf13b",
      );
    }
    drift(g, w * 0.055, 1, 0.042, x);
  }

  const sea = h * (mobile ? 0.76 : 0.705);
  rect(c, 0, 0, w, h, wash(c, 0, 0, 0, sea, "#9fd2ee", "#fef0ce"));
  cloud(w * 0.78, h * (mobile ? 0.55 : 0.31), w * 0.16);
  rect(
    c,
    0,
    sea,
    w,
    h - sea,
    wash(c, 0, sea, 0, h, "#2575a0", "#25a8bc", "#72cebe"),
  );
  for (let i = 0; i < w * 2; i++)
    oval(
      c,
      rand() * w,
      between(sea, h),
      between(2, w * 0.027),
      between(0.25, 1.2),
      pick(["#ffecc859", "#00628b41"]),
    );
  const sky = layer(0, 0, w, sea);
  moves.push((t) => flights(sky, t, w, sea, mobile, clearX, clearY, noise));
  const water = layer(0, sea, w, h - sea);
  const shores = [];
  // The foreground print masks the moving water and distant birds.
  // Include the tallest roof even on a very wide, shallow window.
  const headland = w * 0.27;
  const landTop = Math.max(
    0,
    Math.floor(sea - Math.min(headland, h * 0.49) * 0.65 - headland * 0.21),
  );
  c = layer(0, landTop, w, h - landTop);
  c.translate(0, -landTop);
  for (const side of [0, 1]) {
    c.save();
    c.translate(side ? w : 0, sea);
    c.scale(side ? -1 : 1, 1);
    const a = w * (side ? 0.24 : 0.27),
      b = Math.min(a, h * 0.49) * (side ? 1 : 0.42),
      bottom = h - sea;
    if (!side && !mobile) {
      c.translate(0, bottom * 0.42);
      c.scale(1, 0.61);
    }
    const shore = (q) => bottom * (1 - 0.65 * q + 0.053 * rough(q * 12));
    // Project the same rocky outline into the water strip, including the
    // shallower perspective on the left headland in the wide layout.
    const matrix = c.getTransform();
    const density = Math.abs(matrix.a);
    shores.push((q) => [
      (matrix.a * q * a + matrix.e) / density,
      (matrix.d * shore(q) + matrix.f) / density + landTop - sea,
    ]);
    const crest = (q) => -b * 0.65 + (b * 0.65 + bottom * 0.35) * q;
    for (let i = 0; i < 2200; i++) {
      const q = rand();
      oval(
        c,
        q * a,
        shore(q) + rand() * 7,
        between(2, 16),
        between(0.3, 1.5),
        "#fff7d881",
      );
    }
    c.save();
    c.beginPath();
    c.moveTo(0, crest(0));
    c.lineTo(a, crest(1));
    for (let i = 500; i >= 0; i--) c.lineTo((a * i) / 500, shore(i / 500));
    c.closePath();
    c.fillStyle = "#dba36d";
    c.fill();
    c.clip();
    for (let i = 0; i < 3200; i++) {
      const q = rand(),
        x = q * a,
        y = between(crest(q), shore(q)),
        l = between(0.012, 0.14) * a;
      poly(
        c,
        pick(["#ffda96", "#f1b870", "#bd7550", "#85534a", "#e8a55b"]),
        x,
        y,
        x + l * 0.53,
        y - l,
        x + l * 0.23,
        y + l * 0.35,
      );
    }
    for (let j = 0; j < 85; j++) {
      const q = rand() * 0.91,
        Y = between(crest(q), shore(q) * 0.83);
      for (let i = 0; i < 19; i++)
        oval(
          c,
          a * (q + between(-0.05, 0.05)),
          Y + a * between(-0.04, 0.04),
          a * between(0.009, 0.04),
          a * between(0.008, 0.029),
          pick(["#3f664d", "#66814b", "#8c994b", "#345848"]),
        );
    }
    c.restore();
    for (let row = 0; row < 5; row++)
      for (let j = 0; j < 8 - row; j++) {
        const x = j * a * 0.112 - a * 0.02,
          Y =
            -b * 0.53 +
            ((b * 0.53 + bottom * 0.33) * x) / a +
            row * bottom * 0.105,
          A = a * between(0.104, 0.148),
          B = A * between(0.76, 1.6);
        if (!side && row === 0 && x < a * 0.1) continue;
        rect(
          c,
          x,
          Y - B,
          A,
          B,
          pick(["#f8cc75", "#ed8462", "#f5aa86", "#fff1cc", "#fbe5b8"]),
        );
        rect(c, x, Y - B, A * 0.17, B, "#a34f3744");
        poly(
          c,
          "#b6472c",
          x - 2,
          Y - B,
          x + A * 0.5,
          Y - B - A * 0.26,
          x + A + 2,
          Y - B,
        );
        for (let k = 0; k < 2; k++)
          for (let l = 0; l < 2; l++)
            rect(
              c,
              x + A * (0.25 + 0.37 * k),
              Y - B * (0.82 - 0.38 * l),
              A * 0.14,
              B * 0.22,
              "#24556a",
            );
        if (rand() < 0.38)
          oval(c, x, Y - A * 0.28, A * 0.12, A * 0.55, "#315b49");
      }
    c.restore();
  }
  for (const [x, y, a] of [
    [0.38, 0.56, 0.055],
    [0.49, 0.19, 0.023],
    [0.3, 0.82, 0.014],
  ]) {
    if (mobile && x !== 0.38) continue;
    const r = w * a * (mobile ? 1.45 : 1),
      g = layer(
        w * (mobile ? x - 0.104 : x) - r * 0.5,
        sea + (h - sea) * y - r,
        r,
        r * 1.45,
      );
    poly(g, "#fff9dc", r * 0.49, 0, r * 0.12, r * 0.92, r * 0.49, r * 0.9);
    poly(
      g,
      "#fff9dc",
      r * 0.54,
      r * 0.17,
      r * 0.83,
      r * 0.9,
      r * 0.54,
      r * 0.9,
    );
    poly(g, "#253e59", 0, r, r, r, r * 0.8, r * 1.09, r * 0.16, r * 1.09);
    for (let i = 0; i < 14; i++)
      oval(
        g,
        r * between(0.35, 0.65),
        r * between(1.13, 1.43),
        rand() * r * 0.22,
        0.8,
        "#fff7bb8c",
      );
    const swell = Math.min(4, r * 0.065);
    moves.push((t) => {
      const phase = t * 1.53 + x * 11;
      g.canvas.style.transform = `translate(${w * 0.035 * Math.sin(t * 0.13 + x * 11)}px, ${swell * Math.sin(phase)}px) rotate(${1.8 * Math.sin(phase - 0.6)}deg)`;
    });
  }
  moves.push(waves(water, w, h - sea, shores, between, noise, oval));
  const paper = layer(),
    tile = document.createElement("canvas");
  tile.width = tile.height = 384;
  const tc = tile.getContext("2d"),
    pixels = tc.createImageData(384, 384);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = rand() - 0.5;
    pixels.data[i] = v > 0 ? 255 : 42;
    pixels.data[i + 1] = v > 0 ? 250 : 35;
    pixels.data[i + 2] = v > 0 ? 227 : 32;
    pixels.data[i + 3] = Math.abs(v) * 37 * (rand() < 0.018 ? 3 : 1);
  }
  tc.putImageData(pixels, 0, 0);
  rect(paper, 0, 0, w, h, paper.createPattern(tile, "repeat"));
  return (t) => moves.forEach((move) => move(t));
}

// Schedule in scene time so pausing, switching tabs and resizing preserve a pass.
function skyTraffic() {
  const random = (a, b) => a + Math.random() * (b - a);
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const flight = (start, first = false) => ({
    start,
    duration: random(17, 24),
    dir: first || Math.random() < 0.5 ? 1 : -1,
    altitude: random(-0.035, 0.035),
    rise: random(0.11, 0.18),
  });
  const flock = (start, first = false) => ({
    start,
    duration: first ? 29 : random(21, 32),
    dir: first || Math.random() < 0.5 ? -1 : 1,
    altitude: random(-0.025, 0.025),
    birds: Array.from({ length: Math.floor(random(4, 8)) }, (_, i) => ({
      lag: i * 0.63 + random(-0.18, 0.18),
      height: random(-1.1, 1.1) + i * 0.14,
      size: random(0.58, 1.05),
      phase: random(0, 6.28),
      beat: random(5, 8),
    })),
  });
  let jet = flight(-4, true),
    gulls = flock(-8, true);
  const fuselage = new Path2D(
    "M15 0 Q14 -2 10 -2 L4 -2 L-5 -12 L-8 -12 L-4 -2 L-10 -1.5 L-14 -5 L-16 -5 L-14 0 L-16 5 L-14 5 L-10 1.5 L-4 2 L-8 12 L-5 12 L4 2 L10 2 Q14 2 15 0Z",
  );
  let dirty = false;
  return (g, t, w, sea, mobile, clearX, clearY, noise) => {
    if (t > jet.start + jet.duration * 1.4) jet = flight(t + random(25, 58));
    if (t > gulls.start + gulls.duration) gulls = flock(t + random(8, 23));
    if (dirty) g.clearRect(0, 0, w, sea + 1);
    dirty = false;
    const scale = Math.max(0.64, Math.min(1.22, w / 950));
    const p = (t - jet.start) / jet.duration;
    if (p >= 0) {
      dirty = true;
      const left = mobile ? -35 : Math.max(clearX + 36, w * 0.46),
        right = w + 40;
      const u = jet.dir > 0 ? p : 1 - p;
      const low = mobile
        ? Math.min(
            sea * 0.88,
            Math.max(clearY + 36, sea * (0.73 + jet.altitude)),
          )
        : sea * (0.64 + jet.altitude);
      const rise = mobile
        ? Math.max(12, Math.min(sea * jet.rise, low - clearY - 24))
        : sea * 0.39;
      const x = left + (right - left) * u,
        y = low - rise * u;
      const fade = (v) => (mobile ? 1 : clamp(v * 5));
      const length = Math.hypot(right - left, rise);
      g.save();
      g.translate(x, y);
      g.rotate(-Math.atan2(rise, right - left));
      g.scale(jet.dir * scale, scale);
      // Two narrow exhaust strokes spread into broken, translucent chalk.
      const trail = Math.min(330, (length * 0.36) / scale);
      for (let i = 0; i < 120; i++) {
        const a = i / 120,
          dist = 17 + a * trail;
        const opacity =
          fade(u - (jet.dir * dist * scale) / length) * (1 - a) ** 1.6;
        const wind =
          a *
          a *
          (8 * Math.sin(t * 0.45 + a * 5) + 5 * noise(t * 0.21 - a * 4));
        for (const side of [-1, 1]) {
          const y0 = side * (2.4 + a * 3) + wind;
          g.globalAlpha = opacity * 0.68;
          g.fillStyle = "#fff9e6";
          g.fillRect(-dist, y0, trail / 120 + 0.45, 1 + a * 3);
          g.globalAlpha = opacity * 0.25;
          g.fillRect(
            -dist,
            y0 + (2 + a * 9) * noise(i * 0.43 + side * 31 + t * 0.55),
            4 + a * 5,
            1 + a * 5,
          );
        }
      }
      g.globalAlpha = fade(u) * 0.94;
      g.fillStyle = "#47677b";
      g.fill(fuselage);
      g.fillStyle = "#fff6d9";
      g.fillRect(-9, -1.5, 20, 1.6);
      g.fillStyle = "#cf5937";
      g.fillRect(-13, -1.6, 3, 3.2);
      g.restore();
    }
    const f = (t - gulls.start) / gulls.duration;
    if (f < 0) return;
    dirty = true;
    const span = 24 * scale;
    const lead = -span * 2 + f * (w + span * 10);
    for (const bird of gulls.birds) {
      const phase = bird.phase + t * 0.8;
      const dx = lead - span * bird.lag + 4 * Math.sin(phase);
      const x = gulls.dir > 0 ? dx : w - dx;
      const y =
        (mobile
          ? Math.max(sea * (0.86 + gulls.altitude), clearY + 66)
          : sea * (0.84 + gulls.altitude - 0.22 * clamp((x / w - 0.48) * 4))) +
        span * bird.height +
        7 * Math.sin(phase * 0.65) +
        sea * 0.028 * Math.sin(f * 7);
      if (x < -span || x > w + span) continue;
      // Let the flock recede where the desktop copy overlaps the horizon.
      const visibility =
        x > clearX + 50
          ? 1
          : clamp(Math.max((y - clearY - 8) / 32, (x - clearX - 10) / 40));
      const flap =
        Math.max(0, Math.sin(phase)) * Math.sin(t * bird.beat + bird.phase);
      const tip = -0.21 + 0.48 * flap,
        elbow = -0.21 + 0.19 * flap;
      g.save();
      g.translate(x, y);
      g.rotate(0.13 * Math.sin(phase));
      g.scale(span * bird.size, span * bird.size);
      g.globalAlpha = visibility * (0.48 + 0.38 * bird.size);
      g.fillStyle = "#335365";
      g.beginPath();
      g.moveTo(-0.54, tip);
      g.quadraticCurveTo(-0.23, elbow - 0.08, 0, -0.055);
      g.quadraticCurveTo(0.23, elbow - 0.08, 0.54, tip + 0.035);
      g.quadraticCurveTo(0.24, elbow + 0.025, 0.04, 0.042);
      g.quadraticCurveTo(0, 0.09, -0.04, 0.042);
      g.quadraticCurveTo(-0.24, elbow + 0.025, -0.54, tip);
      g.fill();
      g.restore();
    }
  };
}

function waves(g, w, depth, shores, between, noise, oval) {
  // Neighbouring strokes ride the same swell. Perspective compresses the
  // distant ripples, while the sun catches isolated tips on the rising face.
  const strokes = Array.from({ length: Math.round(w * 1.16) }, () => ({
    x: between(0, w),
    z: between(0.01, 1),
    size: between(0.26, 1),
    phase: between(0, 6.28),
  }));
  const foam = shores.flatMap((shore, side) =>
    Array.from({ length: Math.ceil(w * 0.32) }, () => {
      const q = between(0, 1),
        [x, y] = shore(q);
      return { x, y, q, side, offset: between(0, 1), size: between(0.25, 1) };
    }),
  );
  const unit = Math.min(1.5, Math.max(0.75, depth / 230));
  return (t) => {
    g.clearRect(0, 0, w, depth + 1);
    for (const r of strokes) {
      const z = r.z,
        phase = z * 39 + 1.7 * Math.sin(r.x * 0.009 + z * 9) - t * 1.45;
      const swell =
        Math.sin(phase) + 0.38 * Math.sin(phase * 1.6 + r.x * 0.021 + t * 0.36);
      // Groups of highlights travel towards the viewer along a broken crest.
      const crest = Math.max(0, Math.cos(phase)) ** 5;
      const glint = Math.min(
        1,
        0.62 * crest + 0.82 * Math.max(0, Math.sin(r.phase + t * 2.15 + swell)),
      );
      const x =
        r.x + (3 + 10 * z) * Math.cos(phase * 0.65 + r.phase + t * 0.24);
      const y = z * depth + unit * (1 + 5 * z) * swell;
      const width = (4 + 27 * z) * r.size * unit;
      oval(
        g,
        x,
        y,
        width,
        (0.5 + 1.7 * z) * unit,
        swell > 0 ? "#00678530" : "#abf2dc44",
        0.025 * Math.sin(phase),
      );
      if (glint < 0.12) continue;
      g.globalAlpha = glint * (0.42 + 0.35 * r.size);
      oval(
        g,
        x,
        y - 1,
        width * (0.15 + 0.55 * glint + 0.32 * crest),
        (0.43 + 0.65 * z) * unit,
        "#fff7cf",
      );
      if (glint > 0.72)
        oval(
          g,
          x + width * 0.83,
          y + 2 * unit,
          width * 0.21,
          0.55 * unit,
          "#fffde4",
        );
      g.globalAlpha = 1;
    }
    for (const r of foam) {
      const phase = t * 1.56 - r.q * 13 + r.side * 2;
      const rush = 0.5 + 0.5 * Math.sin(phase + noise(r.q * 7 + t * 0.22));
      const spread = (5 + 14 * rush) * unit;
      const y = r.y + spread * r.offset + 2 * noise(r.q * 40 - t);
      g.globalAlpha = (0.28 + 0.52 * rush) * (1 - 0.55 * r.offset);
      oval(
        g,
        r.x,
        y,
        (2 + 8 * r.size) * unit,
        (0.4 + r.size) * unit,
        "#fff8db",
      );
      if (r.offset > 0.76)
        oval(g, r.x, y + 3 * unit, 1.5 * r.size, 0.7, "#ffffff");
    }
    g.globalAlpha = 1;
  };
}
