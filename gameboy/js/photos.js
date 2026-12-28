/* Photo Dex: every photo is an entry. Photos "develop" from big pixels into the real shot. */
(function () {
  const { h, SCENES } = G;
  const P = window.DATA.photos;
  const thumbSrc = (p) => "photos/thumb/" + p.file;
  const fullSrc = (p) => "photos/full/" + p.file;
  const num = (i) => "No." + String(i + 1).padStart(3, "0");
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const TYPE_COLORS = {
    LANDSCAPE: "#3a9e5c", "GOLDEN HOUR": "#d98a1b", "BLUE HOUR": "#4a6cd4", AUTUMN: "#c0622e", NATURE: "#2a8a78",
    MOODY: "#463f5c", STREET: "#7a7391", NIGHT: "#2a2346", HISTORY: "#8a5a3a", INDOORS: "#6b3fa0",
    "LOW LIGHT": "#3b3670", FOOD: "#e07030", WILDLIFE: "#5a8a2a", PORTRAIT: "#d45a8a", WATER: "#1f8fb0", MACRO: "#c56be0"
  };
  const chip = (t) => h("span", { class: "chip", text: t, style: "background:" + (TYPE_COLORS[t] || "#7a7391") });

  /* image cache */
  const cache = {};
  function load(src) {
    if (cache[src]) return cache[src];
    const im = new Image();
    im.decoding = "async";
    im.src = src;
    cache[src] = im;
    return im;
  }
  G.preloadPhotos = () => P.forEach((p) => load(thumbSrc(p)));

  /* draw an image into a canvas, stepping from chunky pixels to the full photo */
  function develop(cv, src, fit, fast) {
    const token = {};
    cv._tok = token;
    const img = load(src);
    const cx = cv.getContext("2d");
    const W = cv.width, H = cv.height;
    cx.fillStyle = "#0d0b14"; cx.fillRect(0, 0, W, H);
    const run = () => {
      if (cv._tok !== token) return;
      const ir = img.naturalWidth / img.naturalHeight, cr = W / H;
      let dw, dh;
      if ((fit === "cover") === (ir > cr)) { dh = H; dw = H * ir; } else { dw = W; dh = W / ir; }
      const dx = (W - dw) / 2, dy = (H - dh) / 2;
      const steps = G.reduced ? [1] : fast ? [12, 5, 1] : [36, 22, 13, 8, 4, 2, 1];
      const tmp = document.createElement("canvas");
      const tx = tmp.getContext("2d");
      let k = 0;
      const frame = () => {
        if (cv._tok !== token) return;
        const s = steps[k];
        cx.fillStyle = "#0d0b14"; cx.fillRect(0, 0, W, H);
        if (s === 1) {
          cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = "high";
          cx.drawImage(img, dx, dy, dw, dh);
          return;
        }
        const sw = Math.max(1, Math.ceil(dw / s)), sh = Math.max(1, Math.ceil(dh / s));
        tmp.width = sw; tmp.height = sh;
        tx.imageSmoothingEnabled = true;
        tx.drawImage(img, 0, 0, sw, sh);
        cx.imageSmoothingEnabled = false;
        cx.drawImage(tmp, 0, 0, sw, sh, dx, dy, dw, dh);
        k++;
        setTimeout(() => requestAnimationFrame(frame), 50);
      };
      frame();
    };
    if (img.complete && img.naturalWidth) run(); else img.addEventListener("load", run, { once: true });
  }

  /* tiny pixel thumbnail for list rows */
  function miniThumb(p) {
    const cv = h("canvas", { class: "ph-mini", width: 18, height: 12 });
    const img = load(thumbSrc(p));
    const draw = () => {
      const cx = cv.getContext("2d");
      const ir = img.naturalWidth / img.naturalHeight;
      let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
      if (ir > 1.5) { sw = sh * 1.5; sx = (img.naturalWidth - sw) / 2; } else { sh = sw / 1.5; sy = (img.naturalHeight - sh) / 2; }
      cx.drawImage(img, sx, sy, sw, sh, 0, 0, 18, 12);
    };
    if (img.complete && img.naturalWidth) draw(); else img.addEventListener("load", draw, { once: true });
    return cv;
  }

  const corners = () => ["tl", "tr", "bl", "br"].map((c) => h("i", { class: "vf-c " + c }));

  /* ================= PHOTO DEX ================= */
  SCENES.dex = (root, params) => {
    G.preloadPhotos();
    const body = h("div", { class: "body", style: "padding:0" });
    let hb = G.hintbar([["A", "VIEW"], ["B", "MENU"]], "ARROWS MOVE");
    const sc = h("div", { class: "scene" }, h("div", { class: "bgpat" }), G.topbar("PHOTO DEX · " + P.length + " SHOTS"), body, hb);
    root.append(sc);
    const setHints = (p, l) => { const n = G.hintbar(p, l); hb.replaceWith(n); hb = n; };

    const slider = h("div", { class: "slider" });
    const s1 = h("div", { class: "slide" }), s2 = h("div", { class: "slide" });
    slider.append(s1, s2);
    body.append(slider);

    // list view
    const listPanel = h("div", { class: "panel ph-list in-left" });
    const vfCanvas = h("canvas", { width: 404, height: 270 });
    const vfNum = h("span", { class: "vf-num" });
    const vf = h("div", { class: "vf" }, vfCanvas, corners(), vfNum, h("span", { class: "vf-rec" }, h("b"), "REC"));
    const tEl = h("div", { class: "ph-title" });
    const cEl = h("div", { class: "chips" });
    const hEl = h("div", { class: "caught" });
    const show = h("div", { class: "panel ph-show in-right" }, vf, tEl, cEl, hEl);
    s1.append(listPanel, show);

    // full view
    const bigCanvas = h("canvas", { width: 800, height: 512 });
    const fNum = h("span", { class: "pf-num" });
    const fTitle = h("div", { class: "pf-title" });
    const fChips = h("div", { class: "chips" });
    const fNote = h("div", { class: "pf-note" });
    const prev = h("button", { class: "pf-arrow l", "aria-label": "Previous photo", text: "◀" });
    const next = h("button", { class: "pf-arrow r", "aria-label": "Next photo", text: "▶" });
    const full = h("div", { class: "ph-full" }, bigCanvas, corners(),
      h("div", { class: "pf-top" }, fNum, fChips),
      prev, next,
      h("div", { class: "pf-cap" }, fTitle, fNote));
    s2.append(full);
    prev.addEventListener("click", () => step(-1));
    next.addEventListener("click", () => step(1));
    bigCanvas.addEventListener("click", () => openLight());

    let view = "list", typer = null;
    let idx = params.id ? clamp(params.id - 1, 0, P.length - 1) : (G.memory.dex || 0);

    function showcase(i) {
      const p = P[i];
      vfNum.textContent = num(i);
      tEl.textContent = p.title;
      cEl.innerHTML = ""; p.types.forEach((t) => cEl.append(chip(t)));
      hEl.textContent = "Habitat: " + p.habitat + (p.where ? " · " + p.where : "");
      vf.classList.remove("snap"); void vf.offsetWidth; vf.classList.add("snap");
      develop(vfCanvas, thumbSrc(p), "cover");
    }
    const list = G.list(listPanel, P, {
      rowH: 24, start: idx,
      render: (p, i) => [h("span", { class: "no", text: String(i + 1).padStart(3, "0") }), miniThumb(p), h("span", { class: "ph-name", text: p.title })],
      onChange: (i) => { idx = i; G.memory.dex = i; showcase(i); },
      onPick: () => openFull()
    });

    function fillFull(dir) {
      const p = P[idx];
      fNum.textContent = num(idx) + "  ·  " + (idx + 1) + "/" + P.length;
      fChips.innerHTML = ""; p.types.forEach((t) => fChips.append(chip(t)));
      fTitle.textContent = p.title;
      if (typer) typer.cancel();
      typer = G.type(fNote, p.note + (p.where ? " (" + p.where + ")" : ""));
      if (dir) { full.classList.remove("nudge-l", "nudge-r"); void full.offsetWidth; full.classList.add(dir > 0 ? "nudge-r" : "nudge-l"); }
      develop(bigCanvas, fullSrc(p), "contain", !!dir);
      // warm up neighbors
      load(fullSrc(P[(idx + 1) % P.length])); load(fullSrc(P[(idx - 1 + P.length) % P.length]));
      G.setRoute("dex", { id: idx + 1 });
    }
    function openFull(instant) {
      if (instant) { slider.style.transition = "none"; requestAnimationFrame(() => requestAnimationFrame(() => (slider.style.transition = ""))); }
      slider.classList.add("at2");
      view = "full";
      setHints([["A", "ENLARGE"], ["B", "BACK"]], "◀▶ BROWSE");
      if (!instant) SND.play("page");
      fillFull(0);
    }
    function closeFull() {
      if (typer) typer.cancel();
      slider.classList.remove("at2");
      view = "list";
      setHints([["A", "VIEW"], ["B", "MENU"]], "ARROWS MOVE");
      list.set(idx, true);
      G.setRoute("dex", {});
      SND.play("back");
    }
    function step(d) {
      idx = (idx + d + P.length) % P.length;
      G.memory.dex = idx;
      SND.play("move");
      fillFull(d);
    }
    function openLight() {
      SND.play("select");
      G.lightbox.open(idx, (i) => { if (i !== idx) { idx = i; G.memory.dex = i; fillFull(0); } });
    }

    showcase(idx);
    if (params.id) openFull(true);

    return {
      input(a) {
        if (view === "list") {
          if (a === "up") list.move(-1);
          else if (a === "down") list.move(1);
          else if (a === "left") list.move(-5);
          else if (a === "right") list.move(5);
          else if (a === "a" || a === "start") openFull();
          else if (a === "b") { SND.play("back"); G.go("menu"); }
        } else {
          if (a === "left" || a === "up") step(-1);
          else if (a === "right" || a === "down") step(1);
          else if (a === "a" || a === "start") { if (typer && typer.finish()) return; openLight(); }
          else if (a === "b") closeFull();
        }
      },
      destroy() { if (typer) typer.cancel(); vfCanvas._tok = null; bigCanvas._tok = null; }
    };
  };
  SCENES.dex.routable = true;

  /* ================= LIGHTBOX (outside the device, full size) ================= */
  const lb = h("div", { id: "lightbox", role: "dialog", "aria-modal": "true", "aria-label": "Photo viewer", tabindex: "-1" });
  const lbImg = h("img", { alt: "" });
  const lbCap = h("div", { class: "lb-cap" });
  const lbClose = h("button", { class: "lb-close", type: "button", text: "✕ CLOSE" });
  const lbPrev = h("button", { class: "lb-arrow l", type: "button", "aria-label": "Previous photo", text: "◀" });
  const lbNext = h("button", { class: "lb-arrow r", type: "button", "aria-label": "Next photo", text: "▶" });
  lb.append(h("figure", null, lbImg, lbCap), lbPrev, lbNext, lbClose);
  document.body.append(lb);
  let lbIdx = 0, lbDone = null;
  function lbShow(i, dir) {
    lbIdx = (i + P.length) % P.length;
    const p = P[lbIdx];
    lbImg.classList.remove("swap-l", "swap-r");
    void lbImg.offsetWidth;
    if (dir) lbImg.classList.add(dir > 0 ? "swap-r" : "swap-l");
    lbImg.src = fullSrc(p);
    lbImg.alt = p.title + ". " + p.note;
    lbCap.innerHTML = "";
    lbCap.append(h("b", { text: num(lbIdx) + "  " + p.title }), h("span", { text: p.note }));
  }
  G.lightbox = {
    get isOpen() { return lb.classList.contains("open"); },
    open(i, onClose) { lbDone = onClose; lbShow(i); lb.classList.add("open"); lb.focus(); },
    close() { lb.classList.remove("open"); SND.play("back"); if (lbDone) lbDone(lbIdx); lbDone = null; },
    step(d) { SND.play("move"); lbShow(lbIdx + d, d); }
  };
  lbClose.addEventListener("click", () => G.lightbox.close());
  lbPrev.addEventListener("click", () => G.lightbox.step(-1));
  lbNext.addEventListener("click", () => G.lightbox.step(1));
  lb.addEventListener("click", (e) => { if (e.target === lb) G.lightbox.close(); });
})();
