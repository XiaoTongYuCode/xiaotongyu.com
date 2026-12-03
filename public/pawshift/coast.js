// Fixed seeds keep the print stable across resizes. Only small transparent
// strips move. The expensive landscape and paper are printed once per size.
customElements.define(
  "coast-view",
  class extends HTMLElement {
    connectedCallback() {
      this.time = 0;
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
      this.resize = new ResizeObserver(() => this.print());
      this.resize.observe(this);
      this.sync();
    }
    disconnectedCallback() {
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
      if (this.paused || document.hidden) return;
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
      this.animatePrint = drawCoast({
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
  const c = layer(),
    moves = [];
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
    drift(g, w * 0.035, 1.6, 0.13, x * 11);
  }
  const gleam = layer(0, sea, w, h - sea);
  for (let i = 0; i < 350; i++)
    oval(
      gleam,
      w * between(0.28, 0.77),
      rand() * (h - sea),
      between(1, 12),
      0.65,
      "#fffce0ba",
    );
  moves.push((t) => {
    gleam.canvas.style.opacity = 0.55 + 0.26 * Math.sin(t * 1.3);
    gleam.canvas.style.transform = `translateX(${9 * Math.sin(t * 0.47)}px)`;
  });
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
