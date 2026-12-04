// Exercise the public installation path from raw HTML, without browser scripts.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const page = new URL(process.argv[2] ?? "http://localhost:3107/pawshift");
async function read(path) {
  const response = await fetch(new URL(path, page));
  assert.equal(response.status, 200, String(response.url));
  return response;
}
const html = await (await read(page)).text();
const manifestPath = html.match(
  /<link\s+rel="describedby"[^>]*href="([^"]+)"/,
)?.[1];
assert.ok(manifestPath, "Release manifest link");
const release = await (await read(manifestPath)).json();
if (process.argv[3]) assert.equal(release.version, process.argv[3]);
assert.ok(html.includes(release.installationGuide));
const app = JSON.parse(
  html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1],
);
assert.equal(app["@type"], "SoftwareApplication");
assert.equal(app.softwareVersion, release.version);
assert.equal(app.url, "https://www.xiaotongyu.com/pawshift");
assert.ok(html.includes('rel="canonical" href="' + app.url + '"'));
assert.deepEqual(
  app.downloadUrl,
  release.packages.map((pkg) => new URL(pkg.url, app.url).href),
);
assert.ok(html.includes('content="' + app.image + '"'));
assert.match(
  (await read(new URL(app.image).pathname)).headers.get("content-type"),
  /^image\/jpeg/,
);
assert.ok(
  (await (await read("/sitemap.xml")).text()).includes(
    "<loc>" + app.url + "</loc>",
  ),
);
assert.ok(
  (await (await read("/llms.txt")).text()).includes(app.url + "/release.json"),
);
const guide = await (await read(release.installationGuide)).text();
const sums = await (await read(release.checksums)).text();
assert.deepEqual(release.packages.map((p) => p.os + "/" + p.arch).sort(), [
  "Windows/x64",
  "macOS/arm64",
  "macOS/x64",
]);
for (const pkg of release.packages) {
  const file = pkg.url.split("/").at(-1);
  assert.ok(file.includes(release.version));
  assert.ok(html.includes(`href="${pkg.url}"`));
  assert.ok(
    guide.includes("(" + pkg.url.replace(/^\/pawshift\//, "./") + ")") &&
      guide.includes(pkg.sha256),
  );
  assert.ok(sums.split(/\r?\n/).includes(`${pkg.sha256}  ${file}`));
  const hash = createHash("sha256");
  let bytes = 0;
  for await (const chunk of (await read(pkg.url)).body) {
    hash.update(chunk);
    bytes += chunk.length;
  }
  assert.equal(bytes, pkg.bytes, file);
  assert.equal(hash.digest("hex"), pkg.sha256, file);
  console.log(file, bytes, "SHA-256 OK");
}
