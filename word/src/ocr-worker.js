// Reads a formula from a picture.  Runs in a worker, on this computer only.
// Models: LaTeX-OCR (pix2tex) by Lukas Blecher, as ONNX files from RapidLaTeXOCR; both MIT.
// The steps before the model follow RapidLaTeXOCR, so that it sees what it was trained on.
import { INPUT, toGray, crop, prepare, scaled, tokens, useful } from './ocr-steps.js';

/* global importScripts, ort */
let models;

function load(progress) {
  if (models) return models;
  importScripts('ort.wasm.min.js');
  const base = self.location.href.replace(/[^/]*$/, '');
  ort.env.wasm.wasmPaths = base;
  if (!self.crossOriginIsolated) ort.env.wasm.numThreads = 1;
  const fetchFile = (name) => fetch(base + name).then((r) => {
    if (!r.ok) throw new Error('missing');
    return r;
  });
  models = (async () => {
    const vocab = (await (await fetchFile('tokenizer.json')).json()).model.vocab, words = [];
    Object.keys(vocab).forEach((w) => { words[vocab[w]] = w; });
    const out = { words };
    for (const name of ['image_resizer', 'encoder', 'decoder']) {
      progress('load');
      out[name] = await ort.InferenceSession.create(new Uint8Array(await (await fetchFile(name + '.onnx')).arrayBuffer()));
    }
    return out;
  })();
  models.catch(() => { models = null; });
  return models;
}

const run = async (session, feeds) => (await session.run(feeds))[session.outputNames[0]];

function best(data, from, to) {
  let k = from;
  for (let i = from + 1; i < to; i++) if (data[i] > data[k]) k = i;
  return k - from;
}

/** Prepared picture -> { latex, sure }; sure: mean log probability of its words.  Not finished by the time `until`: no latex. */
async function readOnce(m, input, tensor, until) {
  const context = await run(m.encoder, { input: tensor(input) });
  const seq = [INPUT.begin];
  let sum = 0;
  while (seq.length < INPUT.longest) {
    if (Date.now() > until) return { sure: -99, latex: '' };
    const n = seq.length;
    const out = await run(m.decoder, {
      x: new ort.Tensor('int64', BigInt64Array.from(seq.map(BigInt)), [1, n]),
      mask: new ort.Tensor('bool', new Uint8Array(n).fill(1), [1, n]),
      context,
    });
    const size = out.dims[2], from = (n - 1) * size, next = best(out.data, from, from + size);
    let all = 0;
    for (let i = 0; i < size; i++) all += Math.exp(out.data[from + i] - out.data[from + next]);
    sum -= Math.log(all);
    seq.push(next);
    if (next === INPUT.end) break;
    if (useful(seq) < seq.length) { // stuck
      seq.length = useful(seq);
      sum -= seq.length;
      break;
    }
  }
  return { sure: sum / seq.length, latex: tokens(seq.slice(1).filter((i) => i !== INPUT.end).map((i) => m.words[i] || '')) };
}

const SIZES = [0.85, 0.7, 0.6, 0.5, 0.42]; // of the size that the resizer picks
const PATIENCE = 12000; // milliseconds for all sizes
const FIRST = 40000; // for the first one, on a slow computer

/** The model depends on the size of the writing, so several are tried; the surest reading comes first. */
async function recognise(image, progress) {
  const m = await load(progress), began = Date.now();
  progress('read');
  const tensor = (g) => new ort.Tensor('float32', g.data, [1, 1, g.height, g.width]);
  const cropped = crop(toGray(image));
  if (!cropped) throw new Error('blank');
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
  recognise(data, (step) => self.postMessage({ step }))
    .then((latex) => self.postMessage({ latex }), (e) => self.postMessage({ error: String((e && e.message) || e) }));
};
