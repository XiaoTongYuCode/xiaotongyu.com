// Build a small transparent strip for each coat from the packaged icon painter.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
const [root, motion, dest] = process.argv.slice(2);
const skins = require(path.join(root, "ui/cursor-skins.js"));
const gestures = fs.readFileSync(path.join(root, "ui/gestures.js"), "utf8");
const actions = [
  ...gestures.matchAll(/\['(\w+)','([^']+)','[^']+',(\d+)\]/g),
].map(([, id, label, ms]) => [id, label, Number(ms)]);
if (actions.length !== 18)
  throw Error("Review the action list before exporting");
const pets = skins.presets.map(({ id, zh }) => [
  id,
  zh,
  skins.renderKey(id, [], {}),
]);
async function exportArt() {
  // Match the studio's portrait preference, including bust-style portraits.
  const faces = skins.presets.map(({ id, skin }, i) => {
    const suffix = skin.avatar === "head" ? "head" : "icon-" + skin.avatar;
    return {
      input: path.join(root, "ui/poses", id + "-" + suffix + ".png"),
      left: 168 * i,
      top: 0,
    };
  });
  await sharp({
    create: {
      width: 168 * faces.length,
      height: 168,
      channels: 4,
      background: "#0000",
    },
  })
    .composite(faces)
    .webp({ lossless: true })
    .toFile(path.join(dest, "portraits.webp"));
  if (motion === "--portraits") return;
  for (const [id, , key] of pets) {
    const images = JSON.parse(
      execFileSync(motion, ["--skin-icons", key.split(":")[0]], {
        maxBuffer: 4e6,
      }),
    );
    const tiles = actions.map(([name], i) => ({
      input: Buffer.from(images[name].split(",")[1], "base64"),
      left: i * 168,
      top: 0,
    }));
    await sharp({
      create: {
        width: 168 * actions.length,
        height: 168,
        channels: 4,
        background: "#0000",
      },
    })
      .composite(tiles)
      .webp({ quality: 90, alphaQuality: 98 })
      .toFile(path.join(dest, id + ".webp"));
  }
}
if (motion !== "-")
  exportArt().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
console.log(JSON.stringify({ actions, pets }));
