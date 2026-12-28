import catalog from "./catalog.js";
import { start, painter } from "./runtime.js";

const yard = document.getElementById("yard");
const canvas = yard.querySelector(".field");
const floor = canvas.parentElement;
// The native core still owns all hit tests. These three targets only tell the
// browser where touch gestures can move in both directions.
const handles = matchMedia("(any-pointer:coarse)").matches
  ? [4, 6, 9].map((index) => {
      const el = document.createElement("span");
      el.ariaHidden = "true";
      floor.append(el);
      return { el, index, x: -1, y: -1 };
    })
  : [];
const status = yard.querySelector(".play-status");
const picker = yard.querySelector(".coat-picker");
const rail = yard.querySelector(".gesture-strip");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const dialog = document.getElementById("installers");
const { pets, actions } = catalog;
let coat = 0;
let core, render;
let width,
  height,
  raf,
  previous,
  selection,
  held,
  visible = false;
let remaining = 0,
  quiet = 0,
  sleeping = false;

function select(button, ms = 0) {
  selection?.classList.remove("chosen");
  selection = button;
  selection?.classList.add("chosen");
  remaining = ms / 1000;
}

function setupStrip() {
  const prev = yard.querySelector(".rail-prev"),
    next = yard.querySelector(".rail-next");
  for (const [index, [id, label, ms]] of actions.entries()) {
    const b = document.createElement("button");
    b.dataset.gesture = id;
    if (id === "gentle") b.title = "沿同一方向小幅来回晃动两下";
    if (id === "hard") b.title = "带伙伴在 2 秒内朝同一方向转满三圈（1080°）";
    const picture = document.createElement("i");
    picture.style.setProperty(
      "--tile",
      (100 * index) / (actions.length - 1) + "%",
    );
    b.append(picture, label);
    b.onclick = () => {
      if (!core) return;
      cancel();
      const stop = id === "load" && selection === b;
      core.event(10 + index, 0, 0);
      select(stop ? null : b, stop ? 0 : ms);
      quiet = remaining + 3;
    };
    rail.append(b);
  }
  function arrows() {
    const max = rail.scrollWidth - rail.clientWidth;
    prev.disabled = rail.scrollLeft < 1;
    next.disabled = rail.scrollLeft >= max - 1;
    // Include both buttons when testing the natural width, to avoid toggling
    // between two different layout widths at the breakpoint.
    const available = rail.clientWidth + prev.offsetWidth + next.offsetWidth;
    const style = getComputedStyle(rail);
    const needed =
      rail.firstElementChild.getBoundingClientRect().width * actions.length +
      parseFloat(style.gap) * (actions.length - 1) +
      2 * parseFloat(style.paddingLeft);
    rail.parentNode.toggleAttribute("data-fit", needed <= available);
  }
  const scroll = (dir) =>
    rail.scrollBy({
      left: dir * rail.clientWidth * 0.76,
      behavior: reduced.matches ? "instant" : "smooth",
    });
  prev.onclick = () => scroll(-1);
  next.onclick = () => scroll(1);
  rail.addEventListener("scroll", arrows, { passive: true });
  new ResizeObserver(arrows).observe(rail);
  setupScrolling(rail);
}

function setupScrolling(rail) {
  rail.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const before = rail.scrollLeft;
      rail.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      if (rail.scrollLeft !== before) e.preventDefault();
    },
    { passive: false },
  );
  rail.addEventListener("keydown", (e) => {
    const n = rail.children.length - 1,
      i = Array.from(rail.children).indexOf(e.target);
    const index = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n }[
      e.key
    ];
    if (!Number.isInteger(index)) return;
    e.preventDefault();
    const target = rail.children[Math.max(0, Math.min(n, index))];
    target.focus({ preventScroll: true });
    rail.scrollTo({
      left: target.offsetLeft + (target.offsetWidth - rail.clientWidth) / 2,
      behavior: reduced.matches ? "instant" : "smooth",
    });
  });
  // Keep native inertial scrolling on touch. A captured mouse scrub ends on
  // the strip itself, so releasing over a thumbnail cannot play it.
  let drag,
    pulled = false;
  rail.addEventListener(
    "click",
    (e) => {
      if (pulled && e.detail) {
        e.preventDefault();
        e.stopImmediatePropagation();
        pulled = false;
      }
    },
    true,
  );
  rail.onpointerdown = (e) => {
    pulled = false;
    if (
      e.pointerType === "mouse" &&
      e.button === 0 &&
      rail.scrollWidth > rail.clientWidth
    )
      drag = { x: e.clientX, left: rail.scrollLeft };
  };
  rail.onpointermove = (e) => {
    if (!drag || !e.buttons) return;
    const dx = e.clientX - drag.x;
    if (!rail.hasPointerCapture(e.pointerId)) {
      if (Math.abs(dx) < 5) return;
      pulled = true;
      rail.setPointerCapture(e.pointerId);
      rail.classList.add("scrubbing");
    }
    rail.scrollLeft = drag.left - dx;
  };
  rail.onpointerleave =
    rail.onlostpointercapture =
    rail.onpointerup =
    rail.onpointercancel =
      () => {
        drag = null;
        rail.classList.remove("scrubbing");
      };
}

function resize() {
  if (!core) return;
  const box = canvas.getBoundingClientRect();
  width = box.width;
  height = box.height;
  if (width < 41 || height < 41) return;
  const scale = Math.min(
    devicePixelRatio || 1,
    2,
    Math.sqrt(4000000 / (width * height)),
  );
  const w = Math.round(width * scale),
    h = Math.round(height * scale);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  core.layout(width, height, scale, coat, +reduced.matches);
}
function setupPicker() {
  function fades() {
    picker.classList.toggle("fade-start", picker.scrollLeft > 1);
    picker.classList.toggle(
      "fade-end",
      picker.scrollWidth - picker.clientWidth - picker.scrollLeft > 1,
    );
  }
  function reveal(button, smooth) {
    const left = button.offsetLeft - picker.scrollLeft;
    const gap = button.offsetWidth * 0.6;
    if (left < gap || left + button.offsetWidth > picker.clientWidth - gap) {
      picker.scrollTo({
        left: button.offsetLeft + (button.offsetWidth - picker.clientWidth) / 2,
        behavior: smooth && !reduced.matches ? "smooth" : "instant",
      });
    }
  }
  function selectCoat(i) {
    picker.children[coat].setAttribute("aria-pressed", "false");
    const button = picker.children[i];
    button.setAttribute("aria-pressed", "true");
    reveal(button, true);
    rail.style.setProperty("--atlas", 'url("./' + pets[i][0] + '.webp")');
    if (coat !== i) {
      coat = i;
      resize();
    }
  }
  picker.style.setProperty("--count", pets.length);
  for (const [i, [id, name]] of pets.entries()) {
    const b = document.createElement("button");
    b.dataset.coat = id;
    b.title = name;
    b.setAttribute("aria-label", name);
    b.setAttribute("aria-pressed", "false");
    b.style.setProperty("--portrait", (100 * i) / (pets.length - 1) + "%");
    b.onclick = () => {
      b.focus({ preventScroll: true });
      selectCoat(i);
    };
    b.onfocus = () => {
      if (b.matches(":focus-visible")) reveal(b, true);
    };
    picker.append(b);
  }
  setupScrolling(picker);
  picker.addEventListener("scroll", fades, { passive: true });
  new ResizeObserver(() => {
    reveal(picker.children[coat], false);
    fades();
  }).observe(picker);
  selectCoat(coat);
  fades();
}
function point(e, kind) {
  const box = canvas.getBoundingClientRect();
  core.event(kind, e.clientX - box.left, e.clientY - box.top, e.timeStamp);
  if (selection?.dataset.gesture !== "load") select(null);
  quiet = 4;
}
function cancel() {
  if (held == null) return;
  core.event(5, 0, 0);
  const id = held;
  held = null;
  if (floor.hasPointerCapture(id)) floor.releasePointerCapture(id);
  canvas.classList.remove("dragging");
}
function roam() {
  if (held != null || !core) return;
  if (quiet > 0 && !selection) {
    quiet = 0;
    core.event(7, 0, 0);
  }
}
function setupField() {
  floor.onpointermove = (e) => {
    if (!core || !e.isPrimary || (held != null && held !== e.pointerId)) return;
    point(e, 0);
  };
  floor.onpointerdown = (e) => {
    if (!core || !e.isPrimary || held != null || e.button > 2) return;
    e.preventDefault();
    held = e.pointerId;
    floor.setPointerCapture(held);
    point(e, e.ctrlKey ? 2 : [1, 3, 2][e.button]);
  };
  floor.onpointerup = (e) => {
    if (e.pointerId !== held) return;
    held = null;
    core.event(4, 0, 0);
    quiet = 4;
  };
  floor.onpointercancel = floor.onlostpointercapture = (e) => {
    if (held === e.pointerId) cancel();
  };
  floor.onpointerleave = roam;
  floor.oncontextmenu = floor.onauxclick = (e) => e.preventDefault();
  floor.addEventListener(
    "wheel",
    (e) => {
      if (!core || e.ctrlKey) return;
      core.event(6, e.deltaX, e.deltaY);
      select(null);
      quiet = 4;
    },
    { passive: true },
  );
  window.addEventListener("blur", cancel);
}
function draw(dt) {
  if (width < 41 || height < 41) return;
  if (remaining > 0 && (remaining -= dt) <= 0) select(null);
  if (held == null && quiet > 0 && (quiet -= dt) <= 0) core.event(8, 0, 0);
  const f = core.frame(dt);
  render(f, width, height);
  sleeping = f[1] === 6;
  for (const handle of handles) {
    const x = Math.round(f[handle.index]),
      y = Math.round(f[handle.index + 1]);
    if (handle.x === x && handle.y === y) continue;
    handle.x = x;
    handle.y = y;
    handle.el.style.transform =
      "translate(" +
      x +
      "px," +
      y +
      "px) translate(-50%," +
      (handle.index === 4 ? "-50%" : "-68%") +
      ")";
  }
  canvas.classList.toggle("over-toy", !!f[14]);
  canvas.classList.toggle("dragging", !!f[12] || (held != null && !!f[14]));
}
function tick(now) {
  // Let breathing run at a lower rate. Pointer input or a new action uses
  // the very next display frame, including when the companion is asleep.
  if (
    sleeping &&
    previous &&
    quiet <= 0 &&
    !selection &&
    held == null &&
    now - previous < 38
  ) {
    raf = requestAnimationFrame(tick);
    return;
  }
  const dt = previous
    ? Math.max(0.001, Math.min(0.05, (now - previous) / 1000))
    : 1 / 60;
  previous = now;
  draw(dt);
  raf = requestAnimationFrame(tick);
}
function sync() {
  if (core && visible && !yard.inert && !document.hidden && !dialog.open) {
    if (!raf) raf = requestAnimationFrame(tick);
  } else {
    cancel();
    cancelAnimationFrame(raf);
    previous = raf = 0;
  }
}
async function load() {
  status.textContent = "伙伴正在赶来…";
  try {
    const res = await fetch(new URL("./play.wasm.gz", import.meta.url));
    if (!res.ok) throw Error("PawShift " + res.status);
    let bytes = await res.arrayBuffer();
    // Some CDNs already remove the gzip wrapper.
    if (new Uint8Array(bytes)[0] === 31)
      bytes = await new Response(
        new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
      ).arrayBuffer();
    render = painter(canvas);
    core = await start(bytes);
    resize();

    quiet = 3;
    draw(1 / 60);
    status.textContent = "";
    sync();
  } catch (error) {
    console.error(error);
    core = null;
    const button = document.createElement("button");
    button.textContent = "重新加载";
    button.onclick = load;
    status.replaceChildren("暂时没能载入伙伴，", button);
  }
}
setupStrip();
setupField();
setupPicker();
new ResizeObserver(resize).observe(canvas);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  sync();
}).observe(yard);
new MutationObserver(sync).observe(dialog, {
  attributes: true,
  attributeFilter: ["open"],
});
reduced.addEventListener("change", resize);
yard.addEventListener("modechange", sync);
document.addEventListener("visibilitychange", sync);
load();
