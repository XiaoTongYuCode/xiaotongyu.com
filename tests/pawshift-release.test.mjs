import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  copyFile,
  readFile,
  writeFile,
  rm,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

test("a failed last asset preserves the previous release, then two upgrades stay consistent", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "pawshift-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const site = join(dir, "public/pawshift");
  await mkdir(join(site, "downloads"), { recursive: true });
  await mkdir(join(dir, "scripts"));
  const script = "scripts/pawshift-release.mjs";
  await copyFile(script, join(dir, script));
  const files = [
    "release.json",
    "index.html",
    "install.md",
    "downloads/SHA256SUMS.txt",
  ];
  for (const file of files)
    await copyFile("public/pawshift/" + file, join(site, file));
  const snapshot = () =>
    Promise.all(files.map((f) => readFile(join(site, f), "utf8")));
  await writeFile(
    join(dir, "mock.mjs"),
    `
 import {createHash} from "node:crypto";
 global.fetch=async input=>{
 const url=String(input), version=process.argv[2];
 const names=["macOS-arm64.dmg","macOS-x64.dmg","Windows-x64-setup.exe"].map(s=>"PawShift-"+version+"-"+s);
 const sums=names.map(n=>createHash("sha256").update(n).digest("hex")+"  "+n).join("\\n");
 const name=url.split("/").pop();
 const data=process.env.BAD && name.endsWith(".exe")?"bad":name;
 return {ok:true,status:200,url,text:async()=>sums,body:[Buffer.from(data)]};
 };`,
  );
  const run = (version, bad = "") =>
    spawnSync(
      process.execPath,
      [
        "--import",
        "./mock.mjs",
        script,
        version,
        "--same-signing-and-requirements",
      ],
      { cwd: dir, encoding: "utf8", env: { ...process.env, BAD: bad } },
    );
  const index = join(site, "index.html");
  await writeFile(index, (await readFile(index, "utf8")).replace(
    '"featureList": [', '"featureList": ["Editorial fixture", ',
  ));
  const before = await snapshot();
  assert.match(run("8.0.1", "yes").stderr, /Checksum mismatch/);
  assert.deepEqual(await snapshot(), before);
  for (const v of ["8.0.1", "8.0.2"]) {
    const result = run(v);
    assert.equal(result.status, 0, result.stderr);
    const [manifest, html, guide, sums] = await snapshot();
    const release = JSON.parse(manifest);
    assert.equal(release.version, v);
    assert.ok(html.includes(`<small class="release-version">v${v}</small>`));
    const schema = JSON.parse(
      html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1],
    );
    assert.equal(schema.softwareVersion, v);
    assert.equal(schema.featureList[0], "Editorial fixture");
    for (const pkg of release.packages) {
      assert.ok(pkg.url.includes("/download/v" + v + "/PawShift-" + v + "-"));
      assert.ok(
        html.includes('href="' + pkg.url + '"') &&
          schema.downloadUrl.includes(pkg.url),
      );
      assert.ok(
        guide.includes(pkg.url) &&
          guide.includes(pkg.sha256) &&
          sums.includes(pkg.sha256),
      );
    }
  }
});
