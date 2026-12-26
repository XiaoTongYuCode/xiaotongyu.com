// Stateless WASI host for the Swift animation core. No filesystem or network.
export async function start(bytes) {
  let memory;
  const denied = () => 8; // EBADF
  function emptyList(a, b) {
    const view = new DataView(memory.buffer);
    view.setUint32(a, 0, true);
    view.setUint32(b, 0, true);
    return 0;
  }
  const { instance } = await WebAssembly.instantiate(bytes, {
    wasi_snapshot_preview1: {
      args_get: () => 0,
      args_sizes_get: emptyList,
      environ_get: () => 0,
      environ_sizes_get: emptyList,
      fd_close: denied,
      fd_fdstat_get: denied,
      fd_prestat_get: denied,
      fd_prestat_dir_name: denied,
      fd_read: denied,
      fd_seek: denied,
      fd_write: denied,
      path_open: denied,
      proc_exit(code) {
        throw Error("PawShift exited with code " + code);
      },
      random_get(ptr, size) {
        crypto.getRandomValues(new Uint8Array(memory.buffer, ptr, size));
        return 0;
      },
    },
  });
  const engine = instance.exports;
  memory = engine.memory;
  engine._initialize();
  return {
    layout: engine.layout,
    event: engine.event,
    frame(dt) {
      const ptr = engine.frame(dt);
      return new Float32Array(
        memory.buffer,
        ptr,
        new Float32Array(memory.buffer, ptr, 1)[0],
      );
    },
  };
}

// Paths can contain hundreds of points. Replay them directly from the Swift
// buffer, without allocating a JS object per vertex or transferring RGBA frames.
export function painter(canvas) {
  const g = canvas.getContext("2d");
  const shade = document.createElement("canvas");
  const ctx = shade.getContext("2d");
  const colors = new Map();
  function color(rgb, alpha) {
    if (alpha !== 1)
      return (
        "rgba(" +
        (rgb >> 16) +
        "," +
        ((rgb >> 8) & 255) +
        "," +
        (rgb & 255) +
        "," +
        alpha +
        ")"
      );
    if (!colors.has(rgb))
      colors.set(rgb, "#" + rgb.toString(16).padStart(6, "0"));
    return colors.get(rgb);
  }
  function ellipse(x, y, w, h) {
    g.moveTo(x + w, y);
    g.ellipse(x, y, Math.abs(w), Math.abs(h), 0, 0, 2 * Math.PI);
  }
  const se = Math.sin((22 * Math.PI) / 180);
  let pixels;
  return function render(f, width, height) {
    g.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    g.clearRect(0, 0, width, height);
    g.beginPath();
    for (let i = 15; i < f.length; ) {
      const op = f[i++];
      switch (op) {
        case 1:
          g.moveTo(f[i++], f[i++]);
          break;
        case 2:
          g.lineTo(f[i++], f[i++]);
          break;
        case 3:
          g.quadraticCurveTo(f[i++], f[i++], f[i++], f[i++]);
          break;
        case 4:
          g.bezierCurveTo(f[i++], f[i++], f[i++], f[i++], f[i++], f[i++]);
          break;
        case 5:
          g.closePath();
          break;
        case 6:
          g.beginPath();
          break;
        case 7:
          g.save();
          break;
        case 8:
          g.restore();
          break;
        case 9:
          g.translate(f[i++], f[i++]);
          break;
        case 10:
          g.scale(f[i++], f[i++]);
          break;
        case 11:
          g.rotate(f[i++]);
          break;
        case 12:
          g.globalAlpha = f[i++];
          break;
        case 13:
          g.fillStyle = color(f[i++], f[i++]);
          break;
        case 14:
          g.strokeStyle = color(f[i++], f[i++]);
          break;
        case 15:
          g.lineWidth = f[i++];
          break;
        case 16:
          g.lineCap = "round";
          break;
        case 17:
          g.lineJoin = "round";
          break;
        case 18:
          g.fill(f[i++] ? "evenodd" : "nonzero");
          g.beginPath();
          break;
        case 19:
          g.stroke();
          g.beginPath();
          break;
        case 20:
          g.clip(f[i++] ? "evenodd" : "nonzero");
          g.beginPath();
          break;
        case 21:
          ellipse(f[i++], f[i++], f[i++], f[i++]);
          break;
        case 22:
          g.rect(f[i++], f[i++], f[i++], f[i++]);
          break;
        case 23:
          g.arc(f[i++], f[i++], f[i++], f[i++], f[i++], !!f[i++]);
          break;
        case 24: {
          const ptr = f[i++] * 4,
            w = f[i++],
            h = f[i++],
            x = f[i++],
            y = f[i++],
            step = f[i++];
          if (!pixels || shade.width !== w || shade.height !== h) {
            shade.width = w;
            shade.height = h;
            pixels = ctx.createImageData(w, h);
          }
          pixels.data.set(new Uint8ClampedArray(f.buffer, ptr, w * h * 4));
          ctx.putImageData(pixels, 0, 0);
          g.drawImage(shade, x, y, w * step, h * step * se);
          break;
        }
        default:
          throw Error("Unknown PawShift draw operation " + op);
      }
    }
  };
}
