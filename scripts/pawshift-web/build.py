"""Compile the macOS playground sources against a browser display list."""

from pathlib import Path
import os, subprocess, re, sys, json, tempfile, gzip

here = Path(__file__).resolve().parent
dest = here.parents[1] / "public/pawshift/play"
app = Path(sys.argv[1]).resolve()
core = app / "native/companion"
source = core / "core"
preview = core / "preview"
art = subprocess.check_output(["node", here / "assets.cjs", app, sys.argv[2], dest])
catalog = json.loads(art)
coats = [row[2] for row in catalog["pets"]]
gestures = [row[0] for row in catalog["actions"]]
for row in catalog["pets"]:
    row.pop()


def cut(s, start, end, text=""):
    i = s.index(start)
    return s[:i] + text + s[s.index(end, i) :]


def generate():
    for name in [
        "Pose",
        "Brain",
        "Clips",
        "Studies",
        "Dish",
        "Yarn",
        "Meals",
        "IdlePlay",
        "Rig",
        "Stage",
    ]:
        s = (source / (name + ".swift")).read_text()
        if name in ["Stage", "Brain"]:
            s += "\n" + (preview / (name + "Preview.swift")).read_text()
        if name == "Stage":
            s = s[s.index("final class Stage") :]
            s = cut(s, "; let none: [String:", "rig.transparentSurface", "\n        ")
            s = cut(s, "spot.shadowPath =", "wire()")
            s = cut(s, "    var info: String", "\n}")
            s = s.replace(
                " || NSWorkspace.shared.accessibilityDisplayShouldReduceMotion", ""
            )
            s = s.replace("puffs.forEach { $0.contentsScale = d }", "")
            s = re.sub(
                r"\w+\.actions = (none|\[.*?\]); |\w+\.contentsScale = d(?:ensity)?;?",
                "",
                s,
            )
            s = s.replace(", sound = Sound()", "").replace("; sound.change(s, p)", "")
            s = cut(s, "cat.onMeow =", "cat.onHit =")
            s = re.sub(
                r"sound\.(orange|on) =?.*?\n|sound\.on=n.sound|sound\.(quiet|paw|frame)\(.*?\);?",
                "",
                s,
            )
        if name == "Rig":
            # Preserve the Swift shadow pixels. Canvas does the final upscale.
            s = cut(s, "// Retain the rig's floor", "// Geometry follows")
            s = cut(
                s, "shade = CGContext(", "; soft =", "shade = Shadow(shadeW,shadeH)"
            )
            s = cut(
                s,
                "guard let to = shade,",
                "; let sw = shadeW",
                "guard let to = shade else {return}; let bytes=to.data.assumingMemoryBound(to:UInt8.self)",
            )
            s = cut(
                s,
                "if compositeShadow(",
                "shadeW = 0",
                "ctx.shadow(to,x0,y0,g)\n    }\n    private var shade: Shadow?, ",
            )
            # A clipped fill keeps the bib inside the silhouette on Canvas.
            s = cut(
                s,
                "let bounds=fur.boundingBoxOfPath",
                "} else {\n            ctx.addPath(fur)",
                "ctx.saveGState();ctx.addPath(fur);ctx.clip();ctx.fill(CGRect(x:-150,y:-200,width:300,height:300))\n        ",
            )
            s = s.replace("ctx.endTransparencyLayer();", "")
        yield re.sub(r"^import .*$", "", s, flags=re.M)
    studio = (preview / "Studio.swift").read_text()
    driver = studio[
        studio.index("    func advance(") : studio.index("private weak var current")
    ]
    driver = cut(driver, "        lastInput=t", '        if id=="cancel"')
    yield (
        """final class Playground {
    let stage=Stage()
    var bounds=CGRect.zero, size=1.0
    private var lastPointer: CGPoint?
    private var roamDelay:Double?
"""
        + driver
    )
    yield (
        "let coats = " + json.dumps(coats) + "\nlet gestures = " + json.dumps(gestures)
    )


with tempfile.TemporaryDirectory() as temp:
    f = Path(temp) / "Core.swift"
    swift = [
        "swiftc",
        "-swift-version",
        "5",
        "-parse-as-library",
        "-whole-module-optimization",
    ]
    checking = "--check" in sys.argv
    files = [f, *sorted(here.glob("*.swift"))]
    f.write_text(
        ("import Darwin" if checking else "import WASILibc")
        + "\n"
        + "\n".join(generate()).replace(
            "ProcessInfo.processInfo.systemUptime", "clockSeconds"
        )
    )
    if checking:
        subprocess.run([*swift, "-typecheck", *files], check=True)
        sys.exit()
    sdk = Path(os.environ["WASM_SDK"])
    wasm = Path(temp) / "play.wasm"
    args = [
        "-O",
        "-target",
        "wasm32-unknown-wasip1",
        "-static-stdlib",
        "-sdk",
        sdk / "WASI.sdk",
        "-resource-dir",
        sdk / "swift.xctoolchain/usr/lib/swift_static",
        "-Xclang-linker",
        "-mexec-model=reactor",
        "-Xclang-linker",
        "-resource-dir=" + str(sdk / "swift.xctoolchain/usr/lib/clang"),
        "-Xlinker",
        "--strip-all",
        "-Xlinker",
        "-z",
        "-Xlinker",
        "stack-size=1048576",
    ]
    for sym in ["frame", "event", "layout"]:
        args.extend(["-Xlinker", "--export=" + sym])
    subprocess.run([*swift, *args, *files, "-o", wasm], check=True)
    (dest / "play.wasm.gz").write_bytes(gzip.compress(wasm.read_bytes(), mtime=0))
    (dest / "catalog.js").write_text(
        "export default " + json.dumps(catalog, ensure_ascii=False, indent=2) + ";\n"
    )
