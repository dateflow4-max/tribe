/* Photo to 3D: removes a plain background from a photo and inflates the cut-out into a 3D shape.
   Also loads ready-made .glb models. Used by the store and by the admin. */
window.Photo3D = (function () {
   const cv = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c };
   function fit(im, max) { const k = Math.min(1, max / Math.max(im.width, im.height)), c = cv(Math.max(1, Math.round(im.width * k)), Math.max(1, Math.round(im.height * k))); c.getContext("2d", { willReadFrequently: true }).drawImage(im, 0, 0, c.width, c.height); return c }
   function blur(a, w, h, r) {
      const t = new Float32Array(a.length), o = new Float32Array(a.length), n = 2 * r + 1, cl = (v, m) => Math.min(m, Math.max(0, v));
      for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++)s += a[y * w + cl(x, w - 1)]; for (let x = 0; x < w; x++) { t[y * w + x] = s / n; s += a[y * w + cl(x + r + 1, w - 1)] - a[y * w + cl(x - r, w - 1)] } }
      for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++)s += t[cl(y, h - 1) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = s / n; s += t[cl(y + r + 1, h - 1) * w + x] - t[cl(y - r, h - 1) * w + x] } } return o
   }
   function keyColour(d, w, h) { let r = 0, g = 0, b = 0, n = 0; const add = (x, y) => { const i = (y * w + x) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ }; for (let x = 0; x < w; x += 3) { add(x, 0); add(x, h - 1) } for (let y = 0; y < h; y += 3) { add(0, y); add(w - 1, y) } return [r / n, g / n, b / n] }
   /* o: {tol 0-100, soft 0-4, key:[r,g,b] or empty for automatic} -> canvas with a transparent background, cropped to the item */
   function cutout(src, o) {
      o = o || {};
      const w = src.width, h = src.height, c = cv(w, h), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(src, 0, 0); const im = x.getImageData(0, 0, w, h), d = im.data, N = w * h;
      const k = o.key || keyColour(d, w, h), tol = (o.tol == null ? 30 : o.tol) * 4.4, t2 = tol * tol, bg = new Uint8Array(N), st = new Int32Array(N); let sp = 0;
      const near = i => { const j = i * 4, a = d[j] - k[0], b = d[j + 1] - k[1], e = d[j + 2] - k[2]; return d[j + 3] < 10 || a * a + b * b + e * e < t2 };
      const push = i => { if (!bg[i] && near(i)) { bg[i] = 1; st[sp++] = i } };
      for (let X = 0; X < w; X++) { push(X); push((h - 1) * w + X) } for (let Y = 0; Y < h; Y++) { push(Y * w); push(Y * w + w - 1) }
      while (sp) { const i = st[--sp], X = i % w, Y = (i / w) | 0; if (X > 0) push(i - 1); if (X < w - 1) push(i + 1); if (Y > 0) push(i - w); if (Y < h - 1) push(i + w) }
      const lab = new Int32Array(N); let best = 0, bestN = 0, L = 0;
      for (let s = 0; s < N; s++) {
         if (bg[s] || lab[s]) continue; L++; let n = 0; sp = 0; st[sp++] = s; lab[s] = L;
         while (sp) {
            const i = st[--sp]; n++; const X = i % w, Y = (i / w) | 0;
            if (X > 0 && !bg[i - 1] && !lab[i - 1]) { lab[i - 1] = L; st[sp++] = i - 1 } if (X < w - 1 && !bg[i + 1] && !lab[i + 1]) { lab[i + 1] = L; st[sp++] = i + 1 }
            if (Y > 0 && !bg[i - w] && !lab[i - w]) { lab[i - w] = L; st[sp++] = i - w } if (Y < h - 1 && !bg[i + w] && !lab[i + w]) { lab[i + w] = L; st[sp++] = i + w }
         }
         if (n > bestN) { bestN = n; best = L }
      }
      let a = new Float32Array(N); for (let i = 0; i < N; i++)a[i] = lab[i] == best ? 1 : 0;
      /* Erode 1px fringe on sharp contrast edges, then blur smoothly */
      const r = Math.round(o.soft == null ? 1 : o.soft);
      if (r > 0) a = blur(a, w, h, r);
      /* Decontaminate semi-transparent edge pixels using nearest solid foreground colour */
      for (let y = 1; y < h - 1; y++)for (let x2 = 1; x2 < w - 1; x2++) {
         const i = y * w + x2;
         if (a[i] > 0.02 && a[i] < 0.98) {
            let sr = 0, sg = 0, sb = 0, cnt = 0;
            for (let dy = -2; dy <= 2; dy++)for (let dx = -2; dx <= 2; dx++) {
               const nx = x2 + dx, ny = y + dy;
               if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
                  const ni = ny * w + nx;
                  if (lab[ni] == best && a[ni] > 0.95) { const nj = ni * 4; sr += d[nj]; sg += d[nj + 1]; sb += d[nj + 2]; cnt++ }
               }
            }
            if (cnt) { const j = i * 4; d[j] = Math.round(sr / cnt); d[j + 1] = Math.round(sg / cnt); d[j + 2] = Math.round(sb / cnt) }
         }
      }
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let i = 0; i < N; i++) { d[i * 4 + 3] = Math.round(a[i] * 255); if (a[i] > .5) { const X = i % w, Y = (i / w) | 0; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y } }
      x.putImageData(im, 0, 0);
      if (x1 < 0) { c.ox = 0; c.oy = 0; return c }
      const p = 4; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(w - 1, x1 + p); y1 = Math.min(h - 1, y1 + p);
      const out = cv(x1 - x0 + 1, y1 - y0 + 1); out.getContext("2d").drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height); out.ox = x0; out.oy = y0; return out
   }
   /* o: {depth 0-1, puff 0-1, bump 0-1} -> THREE.Group, about 1.4 units tall, centred */
   function mesh(T3, src, o) {
      o = o || {};
      /* If the image has opaque corners (e.g. a raw JPG/PNG on white), auto-cutout the background first */
      try {
         const tc = src.getContext ? src.getContext("2d", { willReadFrequently: true }) : null;
         if (tc) {
            const w = src.width, h = src.height, c0 = tc.getImageData(0, 0, 1, 1).data[3], c1 = tc.getImageData(w - 1, 0, 1, 1).data[3], c2 = tc.getImageData(0, h - 1, 1, 1).data[3], c3 = tc.getImageData(w - 1, h - 1, 1, 1).data[3];
            if (c0 > 200 && c1 > 200 && c2 > 200 && c3 > 200) src = cutout(src, o)
         }
      } catch (e) { }
      const W = src.width, H = src.height, asp = W / H; let mh = 1.4, mw = mh * asp; if (mw > 1.15) { mw = 1.15; mh = mw / asp }
      const gw = Math.max(12, Math.round(asp >= 1 ? 120 : 120 * asp)), gh = Math.max(12, Math.round(asp >= 1 ? 120 / asp : 120)), N = gw * gh;
      const s = cv(gw, gh), sx = s.getContext("2d", { willReadFrequently: true }); sx.drawImage(src, 0, 0, gw, gh); const px = sx.getImageData(0, 0, gw, gh).data, D = new Float32Array(N);
      for (let i = 0; i < N; i++)D[i] = px[i * 4 + 3] > 100 ? 1e6 : 0;
      for (let y = 0; y < gh; y++)for (let x = 0; x < gw; x++) { const i = y * gw + x; if (!D[i]) continue; let v = D[i]; if (x > 0) v = Math.min(v, D[i - 1] + 1); if (y > 0) { v = Math.min(v, D[i - gw] + 1); if (x > 0) v = Math.min(v, D[i - gw - 1] + 1.4); if (x < gw - 1) v = Math.min(v, D[i - gw + 1] + 1.4) } D[i] = v }
      for (let y = gh - 1; y >= 0; y--)for (let x = gw - 1; x >= 0; x--) { const i = y * gw + x; if (!D[i]) continue; let v = D[i]; if (x < gw - 1) v = Math.min(v, D[i + 1] + 1); if (y < gh - 1) { v = Math.min(v, D[i + gw] + 1); if (x < gw - 1) v = Math.min(v, D[i + gw + 1] + 1.4); if (x > 0) v = Math.min(v, D[i + gw - 1] + 1.4) } D[i] = v }
      let mx = 2; for (let i = 0; i < N; i++)if (D[i] < 1e5 && D[i] > mx) mx = D[i];
      const dep = o.depth == null ? .5 : o.depth, pf = o.puff == null ? .5 : o.puff, bp = o.bump == null ? .3 : o.bump, e = 1.3 - 0.7 * pf, zm = .02 + dep * .24, Z = new Float32Array(N);
      for (let i = 0; i < N; i++) { if (!D[i]) continue; const u = Math.min(1, D[i] / (mx * .85)), pr = Math.pow(Math.sin(u * Math.PI * 0.5), e), l = (.3 * px[i * 4] + .59 * px[i * 4 + 1] + .11 * px[i * 4 + 2]) / 255 - .5; Z[i] = pr * (zm + bp * .035 * l) }
      const Zs = blur(Z, gw, gh, 2), geo = new T3.PlaneGeometry(mw, mh, gw - 1, gh - 1), pos = geo.attributes.position;
      for (let i = 0; i < N; i++)pos.setZ(i, Zs[i]); geo.computeVertexNormals();
      const tex = new T3.CanvasTexture(src); tex.anisotropy = 4;
      const fm = new T3.Mesh(geo, new T3.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: .1, roughness: .92, metalness: 0 })),
         bm = new T3.Mesh(geo, new T3.MeshStandardMaterial({ map: tex, color: 0xd6d6d6, transparent: true, alphaTest: .1, roughness: .95, metalness: 0, side: T3.BackSide })); bm.scale.z = -1;
      const g = new T3.Group(); g.add(fm, bm); return g
   }
   /* put a model so it hangs from the origin (hang) or stands on it */
   function place(T3, n, hang) { const b = new T3.Box3().setFromObject(n); n.position.x -= (b.min.x + b.max.x) / 2; n.position.z -= (b.min.z + b.max.z) / 2; n.position.y += hang ? -b.max.y - .12 : -b.min.y + .03 }
   function glb(T3, url, ok, bad) { try { new T3.GLTFLoader().load(url, g => { const o = g.scene, b = new T3.Box3().setFromObject(o), s = b.getSize(new T3.Vector3()), w = new T3.Group(); o.scale.setScalar(1.2 / Math.max(s.x, s.y, s.z, .001)); w.add(o); ok(w) }, undefined, () => bad && bad()) } catch (e) { bad && bad() } }
   return { fit, cutout, mesh, place, glb };
})();
