// Sync a reviewed release. Public assets must match the published release checksums.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";

const root = new URL("../public/pawshift/", import.meta.url);
const read = (name) => readFile(new URL(name, root), "utf8");
const old = JSON.parse(await read("release.json"));
const next = structuredClone(old);
const [version, confirmation, ...extra] = process.argv.slice(2);
const page = "https://www.xiaotongyu.com/pawshift";
let html = await read("index.html");
let guide = await read("install.md");
const relative = (url) => url.replace(/^\/pawshift\//, "./");
const size = (bytes) => Math.round(bytes / 1e6) + " MB";
function replace(text, from, to) {
  assert.ok(text.includes(from), "Missing release field: " + from);
  return text.replaceAll(from, () => to);
}

// Retry transient transport failures, including interruptions while streaming.
async function readRelease(url, consume) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(15 * 60_000),
      });
      if (res.status >= 500) throw new Error("HTTP " + res.status);
      assert.ok(
        res.status === 200 && res.url.startsWith("https:"),
        url + " HTTP " + res.status,
      );
      return await consume(res);
    } catch (error) {
      if (attempt >= 3 || error instanceof assert.AssertionError) throw error;
      console.warn("Retrying", String(url), error.message);
      await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
    }
  }
}

if (version !== "--render") {
  assert.ok(
    /^\d+\.\d+\.\d+$/.test(version) &&
      confirmation === "--same-signing-and-requirements" &&
      !extra.length,
    "Usage: npm run pawshift:update -- VERSION --same-signing-and-requirements (see docs/pawshift.md)",
  );
  const base = new URL(
    "https://github.com/XiaoTongYuCode/PawShift/releases/download/v" +
      version +
      "/",
  );
  const checksums = await readRelease(new URL("SHA256SUMS.txt", base), (res) =>
    res.text(),
  );
  const sums = checksums.split(/\r?\n/);
  next.version = version;
  html = replace(html, "PAWSHIFT · " + old.version, "PAWSHIFT · " + version);
  guide = replace(
    guide,
    "# PawShift " + old.version + " ·",
    "# PawShift " + version + " ·",
  );
  const checked = await Promise.all(
    next.packages.map(async (pkg) => {
      const file = replace(
        basename(pkg.url),
        "-" + old.version + "-",
        "-" + version + "-",
      );
      const matches = sums
        .map((line) => line.match(/^([a-f0-9]{64})\s+\*?(.+)$/i))
        .filter((match) => match?.[2] === file);
      assert.equal(
        matches.length,
        1,
        "Expected one trusted checksum for " + file,
      );
      const url = new URL(file, base).href;
      console.log("Checking", file);
      const { bytes, sha256 } = await readRelease(url, async (res) => {
        const hash = createHash("sha256");
        let bytes = 0;
        for await (const chunk of res.body) {
          hash.update(chunk);
          bytes += chunk.length;
        }
        return { bytes, sha256: hash.digest("hex") };
      });
      assert.ok(
        bytes > 0 && sha256 === matches[0][1].toLowerCase(),
        "Checksum mismatch: " + file,
      );
      return { pkg, file, url, bytes, sha256 };
    }),
  );
  for (const { pkg, file, url, bytes, sha256 } of checked) {
    html = replace(html, 'href="' + pkg.url + '"', 'href="' + url + '"');
    const build =
      pkg.os === "Windows" ? "windows" : pkg.arch === "arm64" ? "arm" : "intel";
    const block = html.match(
      new RegExp('data-build="' + build + '"[^]*?</a>'),
    )?.[0];
    assert.ok(block?.includes(url), "Check platform link for " + file);
    html = replace(html, block, replace(block, size(pkg.bytes), size(bytes)));
    guide = replace(guide, "(" + relative(pkg.url) + ")", "(" + url + ")");
    guide = replace(guide, pkg.sha256, sha256);
    Object.assign(pkg, { url, bytes, sha256 });
    console.log(file, bytes, "SHA-256 OK");
  }
}

const app = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "@id": page + "#app",
  name: next.name,
  url: page,
  mainEntityOfPage: page,
  description: html.match(/<meta\s+name="description"\s+content="([^"]+)"/)[1],
  image: page + "/share.jpg",
  softwareVersion: next.version,
  author: {
    "@type": "Person",
    "@id": "https://www.xiaotongyu.com/#person",
    name: "XiaoTongYu",
    alternateName: "肖彤宇",
    url: "https://www.xiaotongyu.com/zh/about",
  },
  license: "https://github.com/XiaoTongYuCode/PawShift/blob/main/LICENSE",
  sameAs: "https://github.com/XiaoTongYuCode/PawShift",
  applicationCategory: "EntertainmentApplication",
  operatingSystem: [
    "macOS 13 or later (Apple silicon, Intel)",
    "Windows 10 or 11 (x64)",
  ],
  featureList: ["键鼠动作同步", "四只桌面猫咪", "照片自定义皮肤"],
  softwareHelp: {
    "@type": "CreativeWork",
    url: new URL(next.installationGuide, page).href,
  },
  downloadUrl: next.packages.map((pkg) => new URL(pkg.url, page).href),
};
const tag = /<script type="application\/ld\+json">[^]*?<\/script>/;
assert.ok(tag.test(html));
html = html.replace(
  tag,
  () =>
    '<script type="application/ld+json">\n' +
    JSON.stringify(app, null, 2).replaceAll("<", "\\u003c") +
    "\n    </script>",
);
const sums = [...next.packages]
  .sort((a, b) =>
    Buffer.compare(Buffer.from(basename(a.url)), Buffer.from(basename(b.url))),
  )
  .map((pkg) => pkg.sha256 + "  " + basename(pkg.url));
for (const [name, content] of Object.entries({
  "index.html": html,
  "install.md": guide,
  "downloads/SHA256SUMS.txt": sums.join("\n") + "\n",
  "release.json": JSON.stringify(next, null, 2) + "\n",
})) {
  if (content !== (await read(name)))
    await writeFile(new URL(name, root), content);
}
