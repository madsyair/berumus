(() => {
  // src/ocr-steps.js
  var INPUT = { maxWidth: 672, maxHeight: 192, min: 32, step: 32, begin: 1, end: 2, longest: 512, mean: 0.7931, deviation: 0.1738 };
  var gray = (width, height, fill) => ({ width, height, data: new Float32Array(width * height).fill(fill === void 0 ? 255 : fill) });
  function toGray({ width, height, data }) {
    const g = gray(width, height);
    let low = 255, high = 0;
    for (let i = 0; i < g.data.length; i++) {
      const a = data[i * 4 + 3] / 255;
      const v = Math.round((data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114) * a + 255 * (1 - a));
      g.data[i] = v;
      low = Math.min(low, v);
      high = Math.max(high, v);
    }
    if (high - low < 8) for (let i = 0; i < g.data.length; i++) g.data[i] = 255 - data[i * 4 + 3];
    return g;
  }
  function crop(g) {
    let low = 255, high = 0, sum = 0;
    g.data.forEach((v) => {
      low = Math.min(low, v);
      high = Math.max(high, v);
    });
    if (high - low < 1) return null;
    const d = g.data.map((v) => (v - low) / (high - low) * 255);
    d.forEach((v) => {
      sum += v;
    });
    const light = sum / d.length > 128;
    let x0 = g.width, y0 = g.height, x1 = -1, y1 = -1;
    for (let y = 0; y < g.height; y++) {
      for (let x = 0; x < g.width; x++) {
        const i = y * g.width + x;
        if (light ? d[i] < 128 : d[i] > 128) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
      }
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, out = gray(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = d[(y + y0) * g.width + x + x0];
        out.data[y * out.width + x] = Math.floor(light ? v : 255 - v);
      }
    }
    return out;
  }
  function sheet(g) {
    const up = (n) => Math.ceil(n / INPUT.step) * INPUT.step, out = gray(up(g.width), up(g.height));
    for (let y = 0; y < g.height; y++) out.data.set(g.data.subarray(y * g.width, (y + 1) * g.width), y * out.width);
    return out;
  }
  function pad(g) {
    const c = crop(g);
    return c && sheet(c);
  }
  var sinc = (x) => x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
  var FILTERS = {
    bilinear: [1, (x) => Math.max(0, 1 - Math.abs(x))],
    lanczos: [3, (x) => Math.abs(x) < 3 ? sinc(x) * sinc(x / 3) : 0]
  };
  function pass(g, size, [reach, weight]) {
    const out = gray(g.height, size), scale = g.width / size, wide = Math.max(1, scale);
    for (let i = 0; i < size; i++) {
      const mid = (i + 0.5) * scale;
      const a = Math.max(0, Math.round(mid - reach * wide)), b = Math.min(g.width, Math.round(mid + reach * wide));
      const w = [];
      let total = 0;
      for (let k = a; k < b; k++) {
        w.push(weight((k + 0.5 - mid) / wide));
        total += w[w.length - 1];
      }
      for (let y = 0; y < g.height; y++) {
        let v = 0;
        for (let k = a; k < b; k++) v += g.data[y * g.width + k] * w[k - a];
        out.data[i * g.height + y] = Math.min(255, Math.max(0, Math.round(v / total)));
      }
    }
    return out;
  }
  var resize = (g, width, height, filter) => g.width === width && g.height === height ? g : pass(pass(g, width, FILTERS[filter]), height, FILTERS[filter]);
  function fit(g) {
    const over = Math.max(g.width / INPUT.maxWidth, g.height / INPUT.maxHeight);
    let r = g;
    if (over > 1) r = resize(g, Math.max(1, Math.floor(g.width / over)), Math.max(1, Math.floor(g.height / over)), "bilinear");
    if (r.width >= INPUT.min && r.height >= INPUT.min) return r;
    const out = gray(Math.max(r.width, INPUT.min), Math.max(r.height, INPUT.min));
    for (let y = 0; y < r.height; y++) out.data.set(r.data.subarray(y * r.width, (y + 1) * r.width), y * out.width);
    return out;
  }
  var numbers = (g) => ({ width: g.width, height: g.height, data: g.data.map((v) => (v / 255 - INPUT.mean) / INPUT.deviation) });
  function scaled(cropped, chosen, factor) {
    const r = Math.min(chosen / cropped.width, 4) * factor, side = (n) => Math.max(1, Math.round(n * r));
    return numbers(sheet(fit(resize(cropped, side(cropped.width), side(cropped.height), "lanczos"))));
  }
  async function prepare(cropped, widthClass) {
    const start = fit(sheet(cropped));
    let ratio = 1, w = start.width, h = start.height, input;
    for (let i = 0; i < 10; i++) {
      h = Math.max(1, Math.trunc(h * ratio));
      const padded = pad(fit(resize(start, w, h, ratio > 1 ? "bilinear" : "lanczos")));
      if (!padded) throw new Error("blank");
      const g = fit(padded);
      input = numbers(g);
      w = (await widthClass(input) + 1) * INPUT.step;
      if (w === g.width) break;
      ratio = w / g.width;
    }
    return input;
  }
  function tokens(list) {
    const s = list.join("").replace(/\u0120/g, " ").replace(/\[(EOS|BOS|PAD)\]/g, "").trim();
    const t = s.replace(
      /(\\(?:operatorname|mathrm|text|mathbf)\s?\*?\s*)\{([^{}]*)\}/g,
      (_, c, t2) => c.replace(/\s/g, "") + "{" + (/^\S( \S)+$/.test(t2.trim()) ? t2.replace(/ (?!~)/g, "") : t2.trim()) + "}"
    );
    const tidy = t.replace(/\\(large|Large|small|scriptsize|footnotesize|normalsize|tiny|boldmath|nonumber)(?![A-Za-z])/g, "").replace(/\\\^/g, "").replace(/\\mathsf\s*\{\s*T\s*\}/g, "\\top ").replace(/(\\[,!;:]|\\q?quad|~|\{\s*\}|\s)+$/, "");
    const open = (tidy.match(/\\left(?![A-Za-z])/g) || []).length - (tidy.match(/\\right(?![A-Za-z])/g) || []).length;
    return tidy + (open > 0 ? new Array(open + 1).join(" \\right.") : "");
  }
  function useful(seq) {
    for (let step = 1; step <= 6; step++) {
      let same = 0;
      while (same < step * 8 && seq.length - 1 - same - step >= 0 && seq[seq.length - 1 - same] === seq[seq.length - 1 - same - step]) same++;
      if (same >= step * 8) return seq.length - same;
    }
    return seq.length;
  }

  // src/ocr-worker.js
  var models;
  function load(progress) {
    if (models) return models;
    importScripts("ort.wasm.min.js");
    const base = self.location.href.replace(/[^/]*$/, "");
    ort.env.wasm.wasmPaths = base;
    if (!self.crossOriginIsolated) ort.env.wasm.numThreads = 1;
    const fetchFile = (name) => fetch(base + name).then((r) => {
      if (!r.ok) throw new Error("missing");
      return r;
    });
    models = (async () => {
      const vocab = (await (await fetchFile("tokenizer.json")).json()).model.vocab, words = [];
      Object.keys(vocab).forEach((w) => {
        words[vocab[w]] = w;
      });
      const out = { words };
      for (const name of ["image_resizer", "encoder", "decoder"]) {
        progress("load");
        out[name] = await ort.InferenceSession.create(new Uint8Array(await (await fetchFile(name + ".onnx")).arrayBuffer()));
      }
      return out;
    })();
    models.catch(() => {
      models = null;
    });
    return models;
  }
  var run = async (session, feeds) => (await session.run(feeds))[session.outputNames[0]];
  function best(data, from, to) {
    let k = from;
    for (let i = from + 1; i < to; i++) if (data[i] > data[k]) k = i;
    return k - from;
  }
  async function readOnce(m, input, tensor, until) {
    const context = await run(m.encoder, { input: tensor(input) });
    const seq = [INPUT.begin];
    let sum = 0;
    while (seq.length < INPUT.longest) {
      if (Date.now() > until) return { sure: -99, latex: "" };
      const n = seq.length;
      const out = await run(m.decoder, {
        x: new ort.Tensor("int64", BigInt64Array.from(seq.map(BigInt)), [1, n]),
        mask: new ort.Tensor("bool", new Uint8Array(n).fill(1), [1, n]),
        context
      });
      const size = out.dims[2], from = (n - 1) * size, next = best(out.data, from, from + size);
      let all = 0;
      for (let i = 0; i < size; i++) all += Math.exp(out.data[from + i] - out.data[from + next]);
      sum -= Math.log(all);
      seq.push(next);
      if (next === INPUT.end) break;
      if (useful(seq) < seq.length) {
        seq.length = useful(seq);
        sum -= seq.length;
        break;
      }
    }
    return { sure: sum / seq.length, latex: tokens(seq.slice(1).filter((i) => i !== INPUT.end).map((i) => m.words[i] || "")) };
  }
  var SIZES = [0.85, 0.7, 0.6, 0.5, 0.42];
  var PATIENCE = 12e3;
  var FIRST = 4e4;
  async function recognise(image, progress) {
    const m = await load(progress), began = Date.now();
    progress("read");
    const tensor = (g) => new ort.Tensor("float32", g.data, [1, 1, g.height, g.width]);
    const cropped = crop(toGray(image));
    if (!cropped) throw new Error("blank");
    const input = await prepare(cropped, async (g) => {
      const out = await run(m.image_resizer, { input: tensor(g) });
      return best(out.data, 0, out.data.length);
    });
    const found = {};
    const note = ({ latex, sure }) => {
      if (latex) found[latex] = latex in found ? Math.max(found[latex], sure) + 0.02 : sure;
    };
    note(await readOnce(m, input, tensor, began + FIRST));
    for (const factor of SIZES) {
      if (Date.now() - began > PATIENCE) break;
      note(await readOnce(m, scaled(cropped, input.width, factor), tensor, began + PATIENCE));
    }
    return Object.keys(found).sort((a, b) => found[b] - found[a]);
  }
  self.onmessage = ({ data }) => {
    recognise(data, (step) => self.postMessage({ step })).then((latex) => self.postMessage({ latex }), (e) => self.postMessage({ error: String(e && e.message || e) }));
  };
})();
