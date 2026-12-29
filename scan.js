// Reads the small print in a card's bottom-left corner, e.g. "SV2aF 007/165". Pictures never leave the device.
const CDN = 'https://cdn.jsdelivr.net/npm/';
let worker;
export async function reader(onLoad) {
  return worker ??= (async () => {
    const { createWorker } = (await import(CDN + 'tesseract.js@7.0.0/dist/tesseract.esm.min.js')).default;
    const w = await createWorker('eng', 1, {
      workerPath: CDN + 'tesseract.js@7.0.0/dist/worker.min.js', corePath: CDN + 'tesseract.js-core@7.0.0',
      langPath: CDN + '@tesseract.js-data/eng@1.0.0/4.0.0_best_int',
      logger: m => { if (/load|initializ/.test(m.status) && !/recogniz/.test(m.status)) onLoad?.(m.progress || 0) }
    });
    await w.setParameters({ tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/- ', tessedit_pageseg_mode: '11' });
    return w;
  })().catch(e => { worker = null; throw e });
}

// Box blur over a grey image, used to remove camera noise and to sharpen
function blur(a, W, H, r) {
  const t = new Float32Array(W * H), o = new Float32Array(W * H), n = 2 * r + 1;
  for (let y = 0; y < H; y++) { let q = 0; const at = x => a[y * W + Math.max(0, Math.min(W - 1, x))]; for (let x = -r; x <= r; x++) q += at(x); for (let x = 0; x < W; x++) { t[y * W + x] = q / n; q += at(x + r + 1) - at(x - r) } }
  for (let x = 0; x < W; x++) { let q = 0; const at = y => t[Math.max(0, Math.min(H - 1, y)) * W + x]; for (let y = -r; y <= r; y++) q += at(y); for (let y = 0; y < H; y++) { o[y * W + x] = q / n; q += at(y + r + 1) - at(y - r) } }
  return o;
}
// Cut out part of a picture, enlarge it, smooth the noise, sharpen the letters and stretch the contrast
function prepare(src, x, y, w, h) {
  const c = document.createElement('canvas'), k = Math.min(4, Math.max(Math.min(1, 2000 / w), 1300 / w));
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d', { willReadFrequently: true }), W = c.width, H = c.height;
  g.imageSmoothingQuality = 'high'; g.drawImage(src, x, y, w, h, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H), p = d.data; let a = new Float32Array(W * H);
  for (let i = 0; i < a.length; i++) a[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11;
  a = blur(a, W, H, 2); const b = blur(a, W, H, 8), hist = new Uint32Array(256);
  for (let i = 0; i < a.length; i++) { a[i] = Math.max(0, Math.min(255, a[i] + 1.2 * (a[i] - b[i]))); hist[a[i] | 0]++ }
  let lo = 0, hi = 255, n = 0; while ((n += hist[lo]) < a.length * .02) lo++; n = 0; while ((n += hist[hi]) < a.length * .02) hi--;
  const s = 255 / Math.max(20, hi - lo);
  for (let i = 0; i < a.length; i++) p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = Math.max(0, Math.min(255, (a[i] - lo) * s));
  g.putImageData(d, 0, 0); return c;
}
const words = d => (d.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words)));
// The set code is often white letters in a dark box just left of the number. Find that box, and return only its inside as dark on light.
function codeBox(c, n) {
  const h = n.y1 - n.y0, x0 = Math.max(0, Math.round(n.x0 - h * 6)), x1 = Math.round(n.x0), y0 = Math.max(0, Math.round(n.y0 - h * .5)), y1 = Math.min(c.height, Math.round(n.y1 + h * .5));
  const w = x1 - x0, H = y1 - y0; if (w < 10 || H < 8) return null;
  const p = c.getContext('2d').getImageData(x0, y0, w, H).data, dark = (x, y) => p[(y * w + x) * 4] < 110;
  // the padding above and below the letters is one unbroken dark run, as wide as the box
  const t = Math.round(H * .5), runs = [];
  for (let y = 0; y < H; y++) { let from = -1, light = 0, top = [0, 0]; for (let x = 0; x <= w; x++) { const on = x < w && dark(x, y); if (on) { if (from < 0) from = x; light = 0 } else if (from >= 0 && (++light > 2 || x == w)) { const to = x - light + 1; if (to - from > top[1] - top[0]) top = [from, to]; from = -1; light = 0 } } runs.push(top) }
  const best = runs.reduce((m, r) => r[1] - r[0] > m[1] - m[0] ? r : m, [0, 0]);
  const o = document.createElement('canvas'), k = Math.max(1, 60 / h), boxed = best[1] - best[0] > h * 1.3;
  const X = boxed ? x0 + best[0] : x0, W = boxed ? best[1] - best[0] : w, pad = 24;
  // keep the rows that are mostly dark, so nothing outside the box is left
  let ya = y0, yb = y1; if (boxed) { const q = c.getContext('2d').getImageData(X, y0, W, H).data, r = y => { let k = 0; for (let x = 0; x < W; x++) k += q[(y * W + x) * 4] < 110; return k / W }; let i = t, j = t; while (i > 0 && r(i - 1) > .4) i--; while (j < H - 1 && r(j + 1) > .4) j++; ya = y0 + i; yb = y0 + j + 1 }
  o.width = Math.round(W * k) + pad * 2; o.height = Math.round((yb - ya) * k) + pad * 2;
  const g = o.getContext('2d'); g.fillStyle = boxed ? '#000' : '#fff'; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, X, ya, W, yb - ya, pad, pad, o.width - pad * 2, o.height - pad * 2);
  if (boxed) { const d = g.getImageData(0, 0, o.width, o.height); for (let i = 0; i < d.data.length; i += 4) d.data[i] = d.data[i + 1] = d.data[i + 2] = 255 - d.data[i]; g.putImageData(d, 0, 0) }
  return o;
}
const ALL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/- ', NUMS = '0123456789/ ';
const mode = (r, psm, chars) => r.setParameters({ tessedit_pageseg_mode: psm, tessedit_char_whitelist: chars });
// Digits only first, since that reads the number best; then all letters, which promo numbers such as 120/SV-P need.
// the last picture given to the reader, shown to the user so they can judge the focus
export let seen = null;
export async function read(src, x, y, w, h, totals) {
  const r = await reader(), known = new Set(totals), c = seen = prepare(src, x, y, w, h); let t = '';
  for (const [psm, chars] of [['6', NUMS], ['11', ALL]]) {
    await mode(r, psm, chars);
    const { data } = await r.recognize(c, {}, { text: true, blocks: true }); if (chars == ALL) t = data.text;
    for (const q of words(data)) {
      // the slash is sometimes seen as a 1 or 7: accept that only when what follows is a real set total
      const m = digits(q.text).match(/(\d{3})([\/17])(\d{3})$/); if (!m || !known.has(+m[3]) || m.index > 3) continue;
      const box = { ...q.bbox, x0: (q.symbols?.[m.index] || q).bbox.x0 }, b = codeBox(c, box); let code = '';
      if (b) { await mode(r, '7', ALL); code = (await r.recognize(b)).data.text }
      return code + '\n' + m[1] + '/' + m[3];
    }
  }
  return t;
}

const digits = s => s.replace(/[OoQD]/g, '0').replace(/[Il]/g, '1').replace(/[Zz]/g, '2').replace(/[Ss]/g, '5').replace(/B/g, '8');
const same = s => s.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/[oq]/g, '0').replace(/[il]/g, '1').replace(/s/g, '5').replace(/z/g, '2').replace(/b/g, '8');
// has(set, number) says whether that card exists. Returns null when no card number can be read.
export function parse(text, sets, has) {
  const promo = text.match(/([0-9OoIlSB]{3})\s*\/\s*(SV|SM|S|M)\s*-?\s*P\b/i);
  if (promo) { const n = digits(promo[1]), id = sets.map(s => s.id).find(i => i.toLowerCase() == promo[2].toLowerCase() + '-p');
    // promo numbering differs between languages, so the language is left to the user
    return id && has(id, n) ? { n, total: promo[2].toUpperCase() + '-P', sets: [id], lang: null, code: '' } : null; }
  const seen = {}; for (const m of text.matchAll(/(?<![0-9])([0-9OoQDIlZSB]{3})\s*\/\s*([0-9OoQDIlZSB]{3})(?![0-9])/g)) { const k = digits(m[1]) + '/' + digits(m[2]); if (/^\d{3}\/\d{3}$/.test(k)) seen[k] = (seen[k] || 0) + 1; }
  for (const [k] of Object.entries(seen).sort((a, b) => b[1] - a[1])) {
    const [n, total] = k.split('/'), l = sets.filter(s => s.off == +total && has(s.id, n)).map(s => s.id); if (!l.length) continue;
    const words = text.split(/[\s/]+/).map(w => [w, same(w)]).filter(w => w[1].length > 1), hit = {};
    for (const id of l) for (const [w, c] of words) for (const [end, lang] of [['f', 't'], ['t', 'x'], ['1', 'x'], ['', 'j']]) {
      // one stray letter may be stuck in front: the regulation mark
      if (c == same(id) + end || c.length == same(id).length + end.length + 1 && c.endsWith(same(id) + end)) { hit[id] ??= { lang, code: w }; break; }
    }
    // a longer code wins over one it contains
    const ids = Object.keys(hit).sort((a, b) => b.length - a.length);
    if (ids.length) return { n, total, sets: [ids[0]], ...hit[ids[0]] };
    return { n, total, sets: l, lang: null, code: '' };
  }
  return null;
}
