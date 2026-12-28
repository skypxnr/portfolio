/* Core: DOM helper, settings, transitions, scene manager, lists, typewriter. */
(function () {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props) for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k === "html") el.innerHTML = v;
      else if (k === "style") el.style.cssText = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }

  /* ---------- settings (per-viewer, optional) ---------- */
  const settings = { sound: true, speed: "med", shell: "indigo" };
  try { Object.assign(settings, JSON.parse(localStorage.getItem("ldpocket") || "{}")); } catch (e) {}
  function saveSettings() { try { localStorage.setItem("ldpocket", JSON.stringify(settings)); } catch (e) {} }
  SND.state.on = settings.sound;

  const SPEEDS = { slow: 32, med: 12, fast: 4 };

  /* ---------- typewriter ---------- */
  function type(el, text, onDone) {
    const ctl = { done: false, finish() {}, cancel() {} };
    el.textContent = "";
    el.setAttribute("aria-label", text);
    const delay = SPEEDS[settings.speed] ?? 16;
    if (reduced) { el.textContent = text; ctl.done = true; onDone && onDone(); return ctl; }
    // invisible full copy keeps the box height stable while typing
    const shown = document.createElement("span");
    const ghost = document.createElement("span");
    ghost.style.visibility = "hidden";
    ghost.textContent = text;
    el.append(shown, ghost);
    let i = 0, timer = 0;
    const per = delay < 8 ? 3 : 1;
    const end = () => {
      clearTimeout(timer);
      el.textContent = text;
      ctl.done = true; onDone && onDone();
    };
    const step = () => {
      i = Math.min(text.length, i + per);
      shown.textContent = text.slice(0, i);
      ghost.textContent = text.slice(i);
      if (i % 4 === 0 && text[i - 1] !== " ") SND.play("tick");
      if (i >= text.length) return end();
      timer = setTimeout(step, /[.,:;!?]/.test(text[i - 1]) ? delay * 6 : delay);
    };
    timer = setTimeout(step, 140);
    ctl.finish = () => { if (ctl.done) return false; end(); return true; };
    ctl.cancel = () => clearTimeout(timer);
    return ctl;
  }

  /* ---------- pixel wipe transition ---------- */
  const wipeCv = document.getElementById("wipe");
  const wx = wipeCv.getContext("2d");
  const CELL = 20, COLS = 20, ROWS = 15;
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function drawWipe(p, cover) {
    wx.clearRect(0, 0, 400, 300);
    wx.fillStyle = "#1d1830";
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const order = (i + j) / (COLS + ROWS - 2);
      let t = Math.max(0, Math.min(1, (p - order * 0.55) / 0.45));
      t = ease(t);
      const s = Math.round(CELL * (cover ? t : 1 - t) / 2) * 2;
      if (s <= 0) continue;
      const o = (CELL - s) / 2;
      wx.fillRect(i * CELL + o, j * CELL + o, s, s);
    }
  }
  function animateWipe(cover, ms) {
    return new Promise((res) => {
      const t0 = performance.now();
      let finished = false;
      const end = () => { if (finished) return; finished = true; drawWipe(1, cover); res(); };
      const frame = () => {
        if (finished) return;
        const p = Math.min(1, (performance.now() - t0) / ms);
        drawWipe(p, cover);
        if (p < 1) requestAnimationFrame(frame); else end();
      };
      requestAnimationFrame(frame);
      setTimeout(end, ms + 120); // background tabs pause rAF; never get stuck mid-wipe
    });
  }

  /* ---------- scene manager ---------- */
  const sceneRoot = document.getElementById("scene");
  const SCENES = {};
  const G = {
    h, settings, saveSettings, type, reduced, SCENES,
    current: null, name: null, params: {}, busy: false,
    power: "off", startedAt: Date.now(), memory: {}
  };

  function routeOf(name, params) {
    return "#/" + name + (params && params.id != null ? "/" + params.id : "");
  }

  async function go(name, params = {}, opts = {}) {
    if (G.busy) return;
    const { transition = "wipe", push = true } = opts;
    G.busy = true;
    const build = () => {
      if (G.current && G.current.destroy) G.current.destroy();
      sceneRoot.innerHTML = "";
      G.name = name; G.params = params;
      G.current = SCENES[name](sceneRoot, params) || {};
      if (push && G.power === "on" && SCENES[name].routable) {
        const r = routeOf(name, params);
        if (location.hash !== r) history.pushState(null, "", r);
      }
    };
    if (transition === "wipe" && !reduced) {
      await animateWipe(true, 300);
      build();
      await new Promise((r) => setTimeout(r, 60));
      await animateWipe(false, 340);
    } else build();
    G.busy = false;
    // replay one button pressed during the transition
    if (G.queued) { const q = G.queued; G.queued = null; G.dispatch && G.dispatch(q); }
  }
  G.go = go;

  /* update route without rebuilding (e.g. dex entry index) */
  G.setRoute = (name, params) => {
    const r = routeOf(name, params);
    if (G.power === "on" && location.hash !== r) history.replaceState(null, "", r);
  };

  G.parseRoute = () => {
    const m = location.hash.match(/^#\/([a-z]+)(?:\/(\d+))?/);
    if (!m || !SCENES[m[1]] || !SCENES[m[1]].routable) return null;
    return { name: m[1], params: m[2] != null ? { id: +m[2] } : {} };
  };

  /* ---------- shared chrome ---------- */
  const pad = (n) => String(n).padStart(2, "0");
  G.clockText = () => { const d = new Date(); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
  G.playTime = () => {
    const s = Math.floor((Date.now() - G.startedAt) / 1000);
    return pad(Math.floor(s / 3600)) + ":" + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60);
  };
  G.topbar = (title) => h("div", { class: "topbar" },
    h("span", { text: title }),
    h("span", { class: "tb-right" }, h("span", { class: "clock", text: G.clockText() }), h("span", { class: "batt" }, h("i")))
  );
  G.hintbar = (pairs, left) => h("div", { class: "hintbar" },
    left ? h("span", { class: "hb-l", text: left }) : null,
    pairs.map(([k, label]) => h("span", { "data-act": { A: "a", B: "b" }[k], style: "cursor:pointer" },h("span", { class: "k" + (k.length > 1 ? " sq" : ""), text: k.length > 1 ? "" : k, style: k.length > 1 ? "width:auto;padding:0 3px;border-radius:2px;font-size:7px" : "" }, k.length > 1 ? k : null), label))
  );
  setInterval(() => {
    document.querySelectorAll(".clock").forEach((c) => (c.textContent = G.clockText()));
    document.querySelectorAll(".playtime").forEach((c) => (c.textContent = G.playTime()));
  }, 1000);

  /* ---------- vertical list with sliding highlight ---------- */
  G.list = function (container, items, opts) {
    const { rowH = 24, render, onChange, onPick, start = 0, wrap = false } = opts;
    const box = h("div", { class: "list" });
    const track = h("div", { class: "list-track" });
    const hl = h("div", { class: "list-hl", style: "height:" + rowH + "px" });
    track.append(hl);
    const rows = items.map((it, i) => {
      const r = h("div", { class: "list-row", style: "height:" + rowH + "px" }, render(it, i));
      r.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && !G.busy) api.set(i); });
      r.addEventListener("click", () => { if (G.busy) return; api.set(i, true); onPick && onPick(i); });
      track.append(r);
      return r;
    });
    box.append(track);
    container.append(box);
    let idx = -1, scroll = 0;
    const api = {
      rows, el: box,
      get index() { return idx; },
      set(i, silent) {
        const n = items.length;
        if (wrap) i = (i + n) % n; else i = Math.max(0, Math.min(n - 1, i));
        if (i === idx) return false;
        const first = idx === -1;
        if (!first && !silent) SND.play("move");
        idx = i;
        rows.forEach((r, j) => r.classList.toggle("on", j === i));
        hl.style.transform = "translateY(" + i * rowH + "px)";
        const viewH = box.clientHeight || rowH * n;
        // keep one row of look-ahead above and below the cursor
        if ((i - 1) * rowH < scroll) scroll = (i - 1) * rowH;
        if ((i + 2) * rowH > scroll + viewH) scroll = (i + 2) * rowH - viewH;
        scroll = Math.max(0, Math.min(Math.max(0, n * rowH - viewH), scroll));
        track.style.transform = "translateY(" + -scroll + "px)";
        onChange && onChange(i, first);
        return true;
      },
      move(d) { return api.set(idx + d); }
    };
    // first highlight without animation
    hl.style.transition = "none"; track.style.transition = "none";
    api.set(start, true);
    requestAnimationFrame(() => requestAnimationFrame(() => { hl.style.transition = ""; track.style.transition = ""; }));
    return api;
  };

  /* open a link from inside the game */
  G.open = (url) => {
    SND.play("select");
    if (url.startsWith("mailto:")) location.href = url;
    else window.open(url, "_blank", "noopener");
  };

  /* blinking eyes for any sprite on screen */
  setInterval(() => {
    const imgs = [...sceneRoot.querySelectorAll("img[data-sprite]")];
    if (!imgs.length) return;
    const pick = imgs[Math.floor(Math.random() * imgs.length)];
    const name = pick.dataset.sprite;
    const open = PX.sprite(name).url, shut = PX.sprite(name, { blink: true }).url;
    pick.src = shut;
    setTimeout(() => { if (pick.src === shut) pick.src = open; }, 140);
  }, 1300);

  G.mon = (name, scale, cls) => {
    const el = PX.img(name, scale, { cls });
    el.dataset.sprite = name;
    return el;
  };

  window.G = G;
})();
