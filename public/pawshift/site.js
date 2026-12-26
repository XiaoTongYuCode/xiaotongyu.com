const cats = ["cinder", "miso", "maple", "atlas"].map((id) => ({
  id,
  ...PawArt.cats[id],
}));
const icon = (d) =>
  `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const dialog = document.querySelector("#installers");
const title = dialog.querySelector("h2");
const packages = dialog.querySelector(".packages");
const builds = Object.fromEntries(
  [...packages.querySelectorAll("[data-build]")].map((link) => [
    link.dataset.build,
    link,
  ]),
);
const panel = document.createElement("div");
dialog.append(panel);

const systemButtons = packages.querySelectorAll(".systems button");
let defaultSystem = "mac-downloads";
function selectSystem(id) {
  for (const button of systemButtons) {
    const section = document.getElementById(
      button.getAttribute("aria-controls"),
    );
    const selected = section.id === id;
    button.setAttribute("aria-pressed", String(selected));
    section.hidden = !selected;
  }
}
for (const button of systemButtons) {
  button.addEventListener("click", () =>
    selectSystem(button.getAttribute("aria-controls")),
  );
}

function directLink(button, build) {
  const link = document.createElement("a");
  link.className = button.className;
  link.href = build.href;
  link.download = "";
  link.title = "下载 PawShift · " + build.querySelector("strong").textContent;
  link.setAttribute("aria-label", link.title);
  link.append(...button.childNodes);
  button.replaceWith(link);
}

async function matchDesktop() {
  const hints = navigator.userAgentData;
  const platform = hints?.platform || navigator.platform || "";
  const ua = navigator.userAgent;
  if (
    hints?.mobile ||
    /Android|iPhone|iPad|iPod/i.test(ua) ||
    (/Mac/i.test(platform) && navigator.maxTouchPoints > 1)
  )
    return;
  const mac = /^Mac/i.test(platform);
  const windows = /^Win/i.test(platform);
  if (!mac && !windows) return;
  if (windows) defaultSystem = "windows-downloads";
  const primary = document.querySelector(".primary");
  const macButton = document.querySelector("[data-mac]");
  if (mac) {
    primary.dataset.mac = "";
    primary.removeAttribute("data-download");
    primary.setAttribute("aria-label", "下载 PawShift，选择 Mac 芯片");
  }
  // Both Mac architectures can report MacIntel. Use explicit architecture hints.
  let cpu = {};
  try {
    cpu =
      (await hints?.getHighEntropyValues?.([
        "architecture",
        "bitness",
        "wow64",
      ])) || {};
  } catch {
    /* Keep the manual chooser when hints are unavailable. */
  }
  if (mac) {
    const build =
      cpu.architecture === "arm"
        ? builds.arm
        : cpu.architecture === "x86" && cpu.bitness !== "32"
          ? builds.intel
          : null;
    if (build) {
      build.classList.add("recommended");
      const hint = document.createElement("span");
      hint.className = "device-match";
      hint.textContent = "适合本机";
      build.querySelector("strong").after(hint);
      directLink(primary, build);
      directLink(macButton, build);
    }
  } else if (
    cpu.wow64 ||
    (cpu.architecture === "x86" && cpu.bitness === "64") ||
    (!cpu.architecture && !/ARM/i.test(ua) && /Win64|WOW64|x64/i.test(ua))
  ) {
    directLink(primary, builds.windows);
  }
}
matchDesktop();

function show(mode) {
  packages.hidden = mode === "info";
  dialog.querySelector(".release-version").hidden = packages.hidden;
  panel.replaceChildren();
  if (mode === "info") {
    title.textContent = "和小猫一起工作";
    panel.innerHTML = `
      <h3>第一次打开</h3>
      <p>Mac 上打开 DMG，将 PawShift 拖进「应用程序」再启动。macOS 14 及以上版本新装后会自动开启鼠标伙伴，打字猫默认关闭。把指针移出工作台，带伙伴在桌面上走走。</p>
      <h3>让打字猫上班</h3>
      <p>从菜单栏打开工作台，开启「打字猫」，再点「连接键鼠」。Mac 会提示你授权「输入监控」。两位伙伴可分别开关，升级会保留你的选择。macOS 13 和 Windows 仅提供打字猫。</p>
      <h3>在这里试一试</h3>
      <p>拖动玩具让伙伴推球，点空碗添水或加粮。停下来，看看它会自己做什么。切换到打字猫，可以敲字、摸头或给它换班。</p>
      <button data-download>选择下载版本 →</button>`;
  } else {
    title.textContent = "下载 PawShift";
    packages.querySelector("details").open = false;
    selectSystem(mode === "mac" ? "mac-downloads" : defaultSystem);
  }
  if (!dialog.open) dialog.showModal();
  else dialog.querySelector(".close").focus();
  dialog.scrollTop = 0;
}
function setupAgentSlip() {
  const trigger = document.querySelector("[data-agent]");
  const slip = document.querySelector("#agent-slip");
  if (!slip.showPopover) return;
  const button = slip.querySelector("button");
  const request = slip.querySelector(".install-request");
  const status = slip.querySelector('[role="status"]');
  const copyLabel = icon("M8 8h12v13H8z M15 5V3H3v13h2") + "复制";
  const guide = document.createElement("span");
  const url = new URL(trigger.href);
  guide.append(url.origin, document.createElement("wbr"), url.pathname);
  request.replaceChildren(
    "请按安装指南（",
    guide,
    "）下载、校验并安装适合这台电脑的 PawShift。若已安装较新版本，请保留。",
  );
  slip.querySelector(".local-hint").hidden = ![
    "localhost",
    "127.0.0.1",
    "[::1]",
  ].includes(location.hostname);
  trigger.setAttribute("aria-controls", slip.id);
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-expanded", "false");

  function place() {
    if (!slip.matches(":popover-open")) return;
    const r = trigger.getBoundingClientRect();
    const left = r.left + (r.width - slip.offsetWidth) / 2;
    slip.style.left =
      Math.max(14, Math.min(innerWidth - slip.offsetWidth - 14, left)) + "px";
    const above = r.top - slip.offsetHeight - 4;
    slip.style.top =
      (r.bottom + 4 + slip.offsetHeight > innerHeight && above >= 8
        ? above
        : r.bottom + 4) + "px";
  }
  trigger.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    if (slip.matches(":popover-open")) return slip.hidePopover();
    status.textContent = "";
    button.innerHTML = copyLabel;
    button.setAttribute("aria-label", "复制安装指令");
    slip.showPopover({ source: trigger });
    place();
    button.focus({ preventScroll: true });
  });
  slip.addEventListener("toggle", () => {
    trigger.setAttribute(
      "aria-expanded",
      String(slip.matches(":popover-open")),
    );
  });
  function dismissOutside(event) {
    if (
      slip.matches(":popover-open") &&
      !trigger.contains(event.target) &&
      !slip.contains(event.target)
    )
      slip.hidePopover();
  }
  document.addEventListener("pointerdown", dismissOutside);
  document.addEventListener("focusin", dismissOutside);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && slip.matches(":popover-open")) {
      event.preventDefault();
      slip.hidePopover();
      trigger.focus({ preventScroll: true });
    }
  });
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(request.textContent);
      button.innerHTML = icon("m4 12 5 5L20 6") + "已复制";
      button.setAttribute("aria-label", "已复制");
      status.textContent = "粘贴到 Agent 对话中即可。";
    } catch {
      request.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNodeContents(request);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "请手动复制选中的内容，粘贴给 Agent。";
    }
  });
  new ResizeObserver(place).observe(slip);
  window.addEventListener("resize", place);
  window.addEventListener("scroll", place, { passive: true });
}
setupAgentSlip();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const main = document.querySelector("main");
const typing = document.querySelector("#typing");
const yard = document.querySelector("#yard");
let pet;
function createCat() {
  pet = new PawScene(document.querySelector("[data-cat]"), {
    cat: cats[0].id,
    platform: "darwin",
    lang: "zh",
    reducedMotion: reduced.matches,
  });
}
let demo = [];
function cancelDemo() {
  demo.forEach(clearTimeout);
  demo = [];
}
function key(code) {
  pet.input({ type: "key", code, held: true });
  setTimeout(() => pet.input({ type: "keyUp", code }), 95);
}
function switchDemo(mode) {
  if (main.dataset.mode === mode) return;
  cancelDemo();
  main.dataset.mode = mode;
  for (const button of document.querySelectorAll("button[data-mode]")) {
    button.setAttribute("aria-pressed", button.dataset.mode === mode);
  }
  const active = mode === "typing";
  typing.inert = !active;
  yard.inert = active;
  const first = active && !pet;
  if (first) createCat();
  pet?.setVisible(active && !document.hidden);
  typing.querySelector("coast-view").sync();
  yard.dispatchEvent(new Event("modechange"));
  if (first && !reduced.matches)
    demo = [..."PAWSHIFT"].map((c, i) =>
      setTimeout(() => key("Key" + c), 420 + i * 185),
    );
}
for (const button of document.querySelectorAll("button[data-mode]")) {
  button.onclick = () => switchDemo(button.dataset.mode);
}
reduced.addEventListener("change", () => {
  if (!pet) return;
  cancelDemo();
  pet.conf.reducedMotion = reduced.matches;
  pet.wake();
});
document.addEventListener("click", (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  }
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (b.matches(".close")) dialog.close();
  if ("mac" in d) show("mac");
  if ("download" in d || "info" in d) show("download" in d ? "all" : "info");
  if ("step" in d) {
    cancelDemo();
    const p = pet,
      i = (+p.canvas.dataset.cat + Number(d.step) + 4) % 4,
      c = cats[i];
    p.canvas.dataset.cat = i;
    p.canvas.setAttribute("aria-label", c.zh + "，可摸头或敲键互动");
    p.conf.reducedMotion = reduced.matches;
    if (p.shift) {
      p.shift = null;
      p.queued = null;
    }

    p.change(c.id);
    typing.querySelector("output").textContent = c.zh + " · " + c.en;
  }
});
document.addEventListener("keydown", (e) => {
  if (
    typing.inert ||
    !pet ||
    dialog.open ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.repeat
  )
    return;
  if (e.target === pet.canvas && ["Enter", "Space"].includes(e.code)) {
    e.preventDefault();
    cancelDemo();
    pet.input({ type: "petHead" }, performance.now(), true);
    return;
  }
  if (e.target.closest("button,a") && e.code === "Space") return;
  if (/^Key[A-Z]$/.test(e.code) || e.code === "Space") {
    cancelDemo();
    key(e.code);
  }
});
document.addEventListener("pointermove", (e) => {
  if (!typing.inert && pet && !dialog.open && !pet.action)
    pet.input({
      type: "gaze",
      x: (2 * e.clientX) / innerWidth - 1,
      y: (2 * e.clientY) / innerHeight - 1,
    });
});
document.addEventListener("visibilitychange", () =>
  pet?.setVisible(!typing.inert && !document.hidden),
);
document.addEventListener("touchstart", () => {}, { passive: true });
