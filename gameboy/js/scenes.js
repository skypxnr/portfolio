/* Every screen of the handheld. Each scene builds its DOM and returns { input(action), destroy() }. */
(function () {
  const { h, SCENES } = G;
  const D = window.DATA;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dexCount = D.photos.length;
  const projCount = D.dex.filter((d) => !d.mystery).length;
  const questsDone = D.quests.filter((q) => q.done).length;

  const TYPE_COLORS = {
    EVENT: "#e5484d", AI: "#b04a6c", SECURITY: "#2a4fa8", HARDWARE: "#7a7391", TEACHING: "#3cc0a0", EDUCATION: "#3a9e5c",
    WEB: "#1f8fb0", TOOL: "#6b3fa0", "C++": "#4a6cd4", CIVIC: "#c98a1b", APP: "#e07030", PEOPLE: "#d45a8a",
    SCRIPTS: "#463f5c", DESKTOP: "#2a8a78", FUN: "#e06a9a", PARTY: "#d4a017", DESIGN: "#8a4fc0", UNKNOWN: "#463f5c"
  };
  const STAT_COLORS = { SEC: "#4a9dff", CODE: "#c56be0", TEACH: "#3cc0a0" };
  const chip = (t) => h("span", { class: "chip", text: t, style: "background:" + (TYPE_COLORS[t] || "#7a7391") });
  const num = (i) => "No." + String(i + 1).padStart(3, "0");

  function frame(root, title, hints, hintLeft) {
    const body = h("div", { class: "body" });
    let hb = G.hintbar(hints, hintLeft);
    const sc = h("div", { class: "scene" }, h("div", { class: "bgpat" }), G.topbar(title), body, hb);
    root.append(sc);
    return { sc, body, setHints(p, l) { const n = G.hintbar(p, l); hb.replaceWith(n); hb = n; } };
  }

  /* ================= OFF ================= */
  SCENES.off = (root) => {
    root.append(h("div", { class: "scene off" }, h("div", { class: "off-msg", text: "PRESS ANY BUTTON" })));
    return {};
  };

  /* ================= BOOT ================= */
  SCENES.boot = (root) => {
    root.append(h("div", { class: "scene boot" },
      h("div", { class: "boot-inner" },
        h("div", { class: "boot-logo" }, PX.img("logo", 6)),
        h("div", { class: "boot-word", text: "POCKET" }),
        h("div", { class: "boot-sub", text: "Iyad Imtiyaz Sheikh" }))));
    let finished = false;
    const t1 = setTimeout(() => SND.play("boot"), 1250);
    const t2 = setTimeout(() => done(), 3100);
    function done() {
      if (finished) return; finished = true;
      clearTimeout(t1); clearTimeout(t2);
      G.afterBoot();
    }
    return {
      input(a) { if (a === "a" || a === "start") done(); },
      destroy() { clearTimeout(t1); clearTimeout(t2); }
    };
  };

  /* ================= TITLE ================= */
  SCENES.title = (root) => {
    const cv = h("canvas", { class: "bg", width: 200, height: 150 });
    const cx = cv.getContext("2d");
    cx.imageSmoothingEnabled = false;

    // dithered dusk sky, drawn once
    const sky = document.createElement("canvas"); sky.width = 200; sky.height = 112;
    const sx = sky.getContext("2d");
    const stops = ["#1d1830", "#2a2346", "#4a2f6b", "#8a3f7a", "#d9607a", "#ff9a6a"];
    const B = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
    for (let y = 0; y < 112; y++) {
      const f = (y / 111) * (stops.length - 1), i = Math.floor(f), fr = f - i;
      for (let x = 0; x < 200; x++) {
        sx.fillStyle = fr > (B[y % 4][x % 4] + .5) / 16 ? stops[Math.min(i + 1, stops.length - 1)] : stops[i];
        sx.fillRect(x, y, 1, 1);
      }
    }
    const stars = Array.from({ length: 34 }, () => ({ x: Math.random() * 200 | 0, y: Math.random() * 55 | 0, p: Math.random() * 6 }));
    const CLOUD = ["...wwww.....", ".wwwwwwww.w.", "wwwwwwwwwwww", ".gggggggggg."];
    const clouds = [{ x: 20, y: 30, s: 5 }, { x: 120, y: 46, s: 3 }, { x: 180, y: 20, s: 7 }];
    const load = (n, o) => { const im = new Image(); im.src = PX.sprite(n, o).url; return im; };
    const pl = [load("player"), load("player", { blink: true })];
    const fb = [load("flagbit"), load("flagbit", { blink: true })];
    const far = (x) => 22 + 9 * Math.sin(x * .031) + 6 * Math.sin(x * .073 + 1) + 2 * Math.sin(x * .19);
    const mid = (x) => 10 + 5 * Math.sin(x * .052 + 2) + 3 * Math.sin(x * .13);

    let raf = 0; const t0 = performance.now();
    function draw(now) {
      const t = (now - t0) / 1000;
      cx.drawImage(sky, 0, 0);
      for (const s of stars) {
        cx.fillStyle = Math.sin(t * 2.2 + s.p) > .2 ? "#fff4e0" : "#7d74a8";
        cx.fillRect(s.x, s.y, 1, 1);
      }
      // striped sun
      for (let dy = -22; dy <= 0; dy++) {
        if (dy > -12 && ((-dy) % 4 === 1)) continue;
        const w = Math.floor(Math.sqrt(22 * 22 - dy * dy));
        cx.fillStyle = dy < -14 ? "#ffd34e" : dy < -7 ? "#ffb347" : "#ff7e5f";
        cx.fillRect(150 - w, 100 + dy, w * 2, 1);
      }
      for (const c of clouds) {
        const x = Math.floor(((c.x - t * c.s) % 236 + 236) % 236) - 24;
        for (let r = 0; r < CLOUD.length; r++) for (let q = 0; q < 12; q++) {
          const ch = CLOUD[r][q]; if (ch === ".") continue;
          cx.fillStyle = ch === "w" ? "#ffd9e6" : "#d59ab8";
          cx.fillRect(x + q, c.y + r, 1, 1);
        }
      }
      const o1 = t * 4, o2 = t * 11, o3 = t * 26;
      cx.fillStyle = "#3b2a63";
      for (let x = 0; x < 200; x++) { const hh = far(x + o1) | 0; cx.fillRect(x, 104 - hh, 1, hh); }
      cx.fillStyle = "#4b3a7a";
      for (let x = 0; x < 200; x++) { const hh = far(x + o1) | 0; if (hh > 27) cx.fillRect(x, 104 - hh, 1, 2); }
      cx.fillStyle = "#24474f";
      for (let x = 0; x < 200; x++) { const hh = mid(x + o2) | 0; cx.fillRect(x, 114 - hh, 1, hh); }
      // ground
      cx.fillStyle = "#3a9e5c"; cx.fillRect(0, 114, 200, 6);
      cx.fillStyle = "#c07a4a"; cx.fillRect(0, 120, 200, 8);
      cx.fillStyle = "#7a4630"; cx.fillRect(0, 128, 200, 22);
      const g = o3 % 8;
      cx.fillStyle = "#8be06a";
      for (let x = -g; x < 200; x += 8) { cx.fillRect(Math.round(x), 114, 2, 1); cx.fillRect(Math.round(x) + 4, 116, 1, 1); }
      cx.fillStyle = "#a8643c";
      for (let x = -(o3 % 12); x < 200; x += 12) { cx.fillRect(Math.round(x), 123, 3, 1); cx.fillRect(Math.round(x) + 7, 125, 2, 1); }
      cx.fillStyle = "#5a3020";
      for (let x = -(o3 % 16); x < 200; x += 16) { cx.fillRect(Math.round(x) + 3, 134, 1, 1); cx.fillRect(Math.round(x) + 10, 142, 2, 1); }
      // walkers
      const step = Math.floor(t * 6) % 2;
      const blink = (t % 3.2) < .12;
      cx.drawImage(fb[blink ? 1 : 0], 58, 106 + (1 - step));
      cx.drawImage(pl[blink ? 1 : 0], 86, 106 + step);
      raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);

    const letters = (word, delay) => word.split("").map((ch, i) => h("span", { text: ch === " " ? " " : ch, style: "animation-delay:" + (delay + i * 0.07) + "s" }));
    root.append(h("div", { class: "scene title" }, cv,
      h("div", { class: "title-logo" },
        h("div", { class: "title-name" }, letters("IYAD IMTIYAZ", 0.15)),
        h("div", { class: "title-name l2" }, letters("SHEIKH", 0.9)),
        h("div", { class: "title-sub", text: "SECURITY · NOC | SOC · NETWORKING" })),
      h("div", { class: "press", style: "top:146px;bottom:auto" }, h("span", { text: "PRESS START" })),
      h("div", { class: "title-foot" }, h("span", { text: "© 2026 IYAD IMTIYAZ SHEIKH" }), h("span", { text: "SRINAGAR, IN" }))));

    const start = () => { SND.play("select"); G.go("menu"); };
    root.querySelector(".scene").addEventListener("click", start);
    return {
      input(a) { if (a === "a" || a === "start") start(); },
      destroy() { cancelAnimationFrame(raf); }
    };
  };

  /* ================= MENU ================= */
  const MENU = [
    { id: "card", label: "PLAYER", icon: "i_card", desc: "Who I am, where I'm from, and what I do." },
    { id: "dex", label: "PHOTO DEX", icon: "i_cam", desc: "Every shot I've caught on camera, catalogued." },
    { id: "lab", label: "PROJECTS", icon: "i_dex", desc: "Things I've built: creatures from the lab." },
    { id: "quests", label: "QUESTS", icon: "i_quest", desc: "Milestones I've finished, and the ones I'm on now." },
    { id: "badges", label: "BADGES", icon: "i_badge", desc: "Awards and recognition earned along the way." },
    { id: "bag", label: "BAG", icon: "i_bag", desc: "The skills and tools I carry." },
    { id: "mail", label: "MAIL", icon: "i_mail", desc: "Ways to reach me. Email is best." },
    { id: "options", label: "OPTIONS", icon: "i_opt", desc: "Sound, text speed, and shell color." }
  ];
  SCENES.menu = (root) => {
    const f = frame(root, "MENU", [["A", "OPEN"], ["B", "TITLE"]], "ARROWS MOVE");
    const listPanel = h("div", { class: "panel menu-list in-left" });
    const descText = h("div", { class: "desc-text" });
    const descIcon = h("div", { class: "desc-icon" });
    const side = h("div", { class: "menu-side" },
      h("div", { class: "panel save in-up" },
        G.mon("player", 3),
        h("div", null,
          h("div", { class: "who", text: D.player.name }),
          h("dl", null,
            h("dt", { text: "DEX" }), h("dd", { text: dexCount }),
            h("dt", { text: "BADGES" }), h("dd", { text: D.badges.length }),
            h("dt", { text: "QUESTS" }), h("dd", { text: questsDone + "/" + D.quests.length }),
            h("dt", { text: "TIME" }), h("dd", { class: "playtime", text: G.playTime() })))),
      h("div", { class: "panel desc in-up", style: "animation-delay:.08s" }, descIcon, descText));
    f.body.append(listPanel, side);

    let swapT = 0;
    function showDesc(i, first) {
      const it = MENU[i];
      const apply = () => {
        descText.textContent = it.desc;
        descIcon.innerHTML = ""; descIcon.append(PX.img(it.icon, 3));
        descText.classList.remove("swap"); descIcon.classList.remove("swap");
      };
      if (first) return apply();
      descText.classList.add("swap"); descIcon.classList.add("swap");
      clearTimeout(swapT); swapT = setTimeout(apply, 120);
    }
    const open = (i) => { SND.play("select"); G.go(MENU[i].id); };
    const list = G.list(listPanel, MENU, {
      rowH: 28, wrap: true, start: G.memory.menu || 0,
      render: (it) => [PX.img(it.icon, 1), h("span", { text: it.label })],
      onChange: (i, first) => { G.memory.menu = i; showDesc(i, first); },
      onPick: open
    });
    return {
      input(a) {
        if (a === "up") list.move(-1);
        else if (a === "down") list.move(1);
        else if (a === "a" || a === "start") open(list.index);
        else if (a === "b") { SND.play("back"); G.go("title"); }
      },
      destroy() { clearTimeout(swapT); }
    };
  };
  SCENES.menu.routable = true;

  /* ================= DEX ================= */
  SCENES.lab = (root, params) => {
    const f = frame(root, "PROJECTS · " + projCount + " FOUND", [["A", "VIEW"], ["B", "MENU"]], "ARROWS MOVE");
    const slider = h("div", { class: "slider" });
    const s1 = h("div", { class: "slide" }), s2 = h("div", { class: "slide" });
    slider.append(s1, s2);
    f.body.style.padding = "0";
    f.body.append(slider);

    const listPanel = h("div", { class: "panel dex-list in-left" });
    const show = h("div", { class: "panel dex-show in-right" });
    s1.append(listPanel, show);
    const entry = h("div", { class: "panel entry" });
    s2.append(entry);

    // showcase skeleton
    const stage = h("div", { class: "stagebox" });
    const nameEl = h("div", { class: "mon-name" });
    const projEl = h("div", { class: "mon-proj" });
    const chipsEl = h("div", { class: "chips" });
    const caughtEl = h("div", { class: "caught" });
    const statsEl = h("dl", { class: "stats" });
    const bars = {};
    for (const k of ["SEC", "CODE", "TEACH"]) {
      const i = h("i", { style: "background:" + STAT_COLORS[k] });
      bars[k] = i;
      statsEl.append(h("dt", { text: k }), h("dd", null, i));
    }
    show.append(stage, nameEl, projEl, chipsEl, caughtEl, statsEl);

    function stageFor(d, i, scale) {
      const box = h("div", { class: "stagebox" + (d.mystery ? " mystery" : "") },
        h("span", { class: "num", text: num(i) }), h("div", { class: "plat" }),
        h("div", { class: "mon in-pop" }, G.mon(d.sprite, scale)));
      return box;
    }
    function showcase(i) {
      const d = D.dex[i];
      const fresh = stageFor(d, i, 5);
      show.firstChild.replaceWith(fresh);
      nameEl.textContent = d.name;
      projEl.textContent = d.project;
      chipsEl.innerHTML = ""; d.types.forEach((t) => chipsEl.append(chip(t)));
      caughtEl.textContent = "Caught: " + d.caught;
      requestAnimationFrame(() => { for (const k in bars) bars[k].style.width = ((d.stats[k] || 0) / 5 * 100) + "%"; });
    }

    let view = "list", typer = null, linkIdx = 0, links = [], scrollEl = null, cue = null;
    let idx = params.id ? clamp(params.id - 1, 0, D.dex.length - 1) : (G.memory.lab || 0);

    const list = G.list(listPanel, D.dex, {
      rowH: 24, start: idx,
      render: (d, i) => [h("span", { class: "no", text: String(i + 1).padStart(3, "0") }), PX.img(d.sprite, 1), h("span", { text: d.name })],
      onChange: (i) => { idx = i; G.memory.lab = i; showcase(i); },
      onPick: () => openEntry()
    });

    function updateCue() {
      if (!scrollEl) return;
      cue.classList.toggle("show", scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight > 4);
    }
    function setLink(i) {
      if (!links.length) return;
      linkIdx = clamp(i, 0, links.length - 1);
      links.forEach((l, j) => l.classList.toggle("on", j === linkIdx));
    }
    function openEntry(instant) {
      const d = D.dex[idx];
      entry.innerHTML = "";
      const sum = h("p");
      const rest = h("div", { style: "opacity:0;transition:opacity .4s" },
        h("div", { class: "label", text: "WHAT I DID" }), h("p", { text: d.role }),
        h("div", { class: "label", text: "STATUS" }), h("p", { text: d.status }));
      scrollEl = h("div", { class: "entry-scroll" }, h("div", { class: "label", text: "ENTRY" }), sum, rest);
      cue = h("div", { class: "scrollcue" });
      scrollEl.addEventListener("scroll", updateCue);
      const linkRow = h("div", { class: "links" });
      links = d.links.map((l, j) => {
        const a = h("a", { class: "lnk", href: l.url, target: "_blank", rel: "noopener", text: l.label + " ↗" });
        a.addEventListener("pointerenter", () => setLink(j));
        a.addEventListener("click", (e) => { e.preventDefault(); G.open(l.url); });
        linkRow.append(a);
        return a;
      });
      if (!links.length) linkRow.append(h("span", { class: "nolinks", text: d.mystery ? "Nothing to see yet." : "No public link yet." }));
      entry.append(
        h("div", { class: "entry-head" }, stageFor(d, idx, 3),
          h("div", null,
            h("div", { class: "label", text: num(idx) }),
            h("div", { class: "mon-name", text: d.name }),
            h("div", { class: "mon-proj", text: d.project }),
            h("div", { class: "chips" }, d.types.map(chip)))),
        h("div", { class: "entry-body" }, scrollEl, cue),
        linkRow);
      setLink(0);
      if (instant) { slider.style.transition = "none"; requestAnimationFrame(() => requestAnimationFrame(() => (slider.style.transition = ""))); }
      slider.classList.add("at2");
      view = "entry";
      f.setHints(links.length ? [["A", "OPEN"], ["B", "BACK"]] : [["B", "BACK"]], links.length > 1 ? "◀▶ LINKS  ▲▼ SCROLL" : "▲▼ SCROLL");
      G.setRoute("lab", { id: idx + 1 });
      if (!instant) SND.play("page");
      typer = G.type(sum, d.summary, () => { rest.style.opacity = "1"; setTimeout(updateCue, 50); });
    }
    function closeEntry() {
      if (typer) typer.cancel();
      slider.classList.remove("at2");
      view = "list";
      f.setHints([["A", "VIEW"], ["B", "MENU"]], "ARROWS MOVE");
      G.setRoute("lab", {});
      SND.play("back");
    }
    showcase(idx);
    if (params.id) openEntry(true);

    return {
      input(a) {
        if (view === "list") {
          if (a === "up") list.move(-1);
          else if (a === "down") list.move(1);
          else if (a === "left") list.move(-5);
          else if (a === "right") list.move(5);
          else if (a === "a" || a === "start") openEntry();
          else if (a === "b") { SND.play("back"); G.go("menu"); }
        } else {
          if (a === "b") return closeEntry();
          if (a === "a" || a === "start") {
            if (typer && typer.finish()) return;
            if (links.length) G.open(D.dex[idx].links[linkIdx].url);
            else SND.play("deny");
          }
          else if (a === "up") { scrollEl.scrollBy({ top: -40 }); }
          else if (a === "down") { scrollEl.scrollBy({ top: 40 }); }
          else if (a === "left" && links.length > 1) { SND.play("move"); setLink(linkIdx - 1); }
          else if (a === "right" && links.length > 1) { SND.play("move"); setLink(linkIdx + 1); }
        }
      },
      destroy() { if (typer) typer.cancel(); }
    };
  };
  SCENES.lab.routable = true;

  /* ================= QUESTS ================= */
  const CHECK = '<svg width="10" height="10" viewBox="0 0 5 5" shape-rendering="crispEdges"><path fill="#3a9e5c" d="M4 0h1v2H4zM3 2h1v1H3zM2 3h1v1H2zM1 2h1v1H1zM0 1h1v1H0z"/></svg>';
  SCENES.quests = (root) => {
    const f = frame(root, "QUESTS · " + questsDone + "/" + D.quests.length, [["A", "OPEN"], ["B", "MENU"]], "ARROWS MOVE");
    const listPanel = h("div", { class: "panel q-list in-left" });
    const stamp = h("div", { class: "stamp" });
    const title = h("div", { class: "q-title" });
    const when = h("div", { class: "q-when" });
    const text = h("div", { class: "q-text" });
    const linkRow = h("div", { class: "links" });
    f.body.append(listPanel, h("div", { class: "panel q-show in-right" }, stamp, title, when, text, linkRow));
    let typer = null;
    function detail(i) {
      const q = D.quests[i];
      stamp.className = "stamp " + (q.done ? "done" : "act");
      stamp.textContent = q.done ? "COMPLETE" : "IN PROGRESS";
      void stamp.offsetWidth; stamp.classList.add("pop");
      title.textContent = q.title;
      when.textContent = q.when === "x3" ? "Three seasons" : q.when === "NOW" ? "Happening now" : q.when;
      if (typer) typer.cancel();
      typer = G.type(text, q.text);
      linkRow.innerHTML = "";
      if (q.link) {
        const a = h("a", { class: "lnk on", href: q.link.url, target: "_blank", rel: "noopener", text: q.link.label + " ↗" });
        a.addEventListener("click", (e) => { e.preventDefault(); G.open(q.link.url); });
        linkRow.append(a);
      }
    }
    const list = G.list(listPanel, D.quests, {
      rowH: 24, start: G.memory.quest || 0,
      render: (q) => [h("span", { class: "q-ico", html: q.done ? CHECK : '<span class="blinktxt" style="display:block;width:6px;height:6px;background:#e5484d"></span>' }), h("span", { text: q.title })],
      onChange: (i) => { G.memory.quest = i; detail(i); }
    });
    return {
      input(a) {
        if (a === "up") list.move(-1);
        else if (a === "down") list.move(1);
        else if (a === "a" || a === "start") {
          if (typer && typer.finish()) return;
          const q = D.quests[list.index];
          if (q.link) G.open(q.link.url); else SND.play("deny");
        }
        else if (a === "b") { SND.play("back"); G.go("menu"); }
      },
      destroy() { if (typer) typer.cancel(); }
    };
  };
  SCENES.quests.routable = true;

  /* ================= BADGES ================= */
  SCENES.badges = (root) => {
    const f = frame(root, "BADGES · " + D.badges.length, [["B", "MENU"]], "ARROWS MOVE");
    const grid = h("div", { class: "case-grid" });
    const cursor = h("div", { class: "case-cursor" });
    const slots = D.badges.map((b, i) => {
      const s = h("div", { class: "slot in-pop", style: "animation-delay:" + (i * 0.03) + "s" }, PX.img(null, 3, { badge: [b.emblem, b.color] }));
      s.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") sel(i); });
      s.addEventListener("click", () => sel(i));
      grid.append(s);
      return s;
    });
    grid.append(cursor);
    const name = h("div", { class: "badge-name" });
    const text = h("div", { style: "font-size:13px;margin-top:4px" });
    f.body.append(h("div", { class: "panel dark case in-up" }, grid), h("div", { class: "panel badge-info in-up", style: "animation-delay:.1s" }, name, text));
    let idx = -1, typer = null;
    function sel(i, first) {
      i = clamp(i, 0, slots.length - 1);
      if (i === idx) return;
      if (!first) SND.play("move");
      idx = i;
      slots.forEach((s, j) => s.classList.toggle("on", j === i));
      const s = slots[i];
      cursor.style.width = (s.offsetWidth - 8) + "px";
      cursor.style.height = (s.offsetHeight - 8) + "px";
      cursor.style.transform = "translate(" + (s.offsetLeft + 4) + "px," + (s.offsetTop + 4) + "px)";
      const b = D.badges[i];
      name.textContent = b.name;
      if (typer) typer.cancel();
      typer = G.type(text, b.text);
    }
    cursor.style.transition = "none";
    sel(0, true);
    requestAnimationFrame(() => requestAnimationFrame(() => (cursor.style.transition = "")));
    return {
      input(a) {
        if (a === "left") sel(idx - 1);
        else if (a === "right") sel(idx + 1);
        else if (a === "up") sel(idx - 6);
        else if (a === "down") sel(idx + 6);
        else if (a === "a") { if (!(typer && typer.finish())) SND.play("deny"); }
        else if (a === "b") { SND.play("back"); G.go("menu"); }
      },
      destroy() { if (typer) typer.cancel(); }
    };
  };
  SCENES.badges.routable = true;

  /* ================= BAG ================= */
  SCENES.bag = (root) => {
    const f = frame(root, "BAG", [["B", "MENU"]], "◀▶ POCKET  ▲▼ ITEM");
    const ul = h("div", { class: "pocket-ul" });
    const tabs = D.bag.map((p, i) => {
      const t = h("div", { class: "pocket", text: p.pocket });
      t.addEventListener("click", () => setPocket(i));
      return t;
    });
    const pockets = h("div", { class: "panel pockets in-up" }, tabs, ul);
    const listPanel = h("div", { class: "panel bag-list in-up", style: "animation-delay:.05s" });
    const dIcon = h("div");
    const dText = h("div");
    f.body.append(pockets, listPanel, h("div", { class: "panel bag-desc in-up", style: "animation-delay:.1s" }, dIcon, dText));
    let p = -1, list = null, typer = null;
    function describe(item) {
      dIcon.innerHTML = ""; dIcon.append(PX.img(item.icon, 3, { cls: "in-pop" }));
      if (typer) typer.cancel();
      typer = G.type(dText, item.text);
    }
    function setPocket(i, first) {
      i = (i + D.bag.length) % D.bag.length;
      if (i === p) return;
      const dir = i > p ? 1 : -1;
      p = i;
      tabs.forEach((t, j) => t.classList.toggle("on", j === i));
      const t = tabs[i];
      ul.style.width = t.offsetWidth + "px";
      ul.style.transform = "translateX(" + t.offsetLeft + "px)";
      const build = () => {
        listPanel.innerHTML = "";
        const items = D.bag[i].items;
        list = G.list(listPanel, items, {
          rowH: 26,
          render: (it) => [PX.img(it.icon, 2), h("span", { text: it.name })],
          onChange: (k) => describe(items[k])
        });
        if (!first) list.el.classList.add(dir > 0 ? "in-right" : "in-left");
      };
      if (first) return build();
      SND.play("page");
      list.el.classList.add(dir > 0 ? "out-l" : "out-r");
      setTimeout(build, 170);
    }
    ul.style.transition = "none";
    setPocket(0, true);
    requestAnimationFrame(() => requestAnimationFrame(() => (ul.style.transition = "")));
    return {
      input(a) {
        if (a === "left") setPocket(p - 1);
        else if (a === "right") setPocket(p + 1);
        else if (a === "up") list && list.move(-1);
        else if (a === "down") list && list.move(1);
        else if (a === "a") { if (!(typer && typer.finish())) SND.play("deny"); }
        else if (a === "b") { SND.play("back"); G.go("menu"); }
      },
      destroy() { if (typer) typer.cancel(); }
    };
  };
  SCENES.bag.routable = true;

  /* ================= PLAYER CARD ================= */
  SCENES.card = (root) => {
    const f = frame(root, "PLAYER CARD", [["A", "FLIP"], ["B", "MENU"]]);
    const P = D.player;
    const row = (k, v) => h("div", null, h("b", { text: k }), h("span", { text: v }));
    const back = h("div", { class: "back-scroll" },
      h("p", { class: "tag", text: P.tagline }),
      h("div", { class: "label", text: "ROLES" }),
      h("ul", { class: "roles" }, P.roles.map((r) => h("li", { text: r }))),
      h("div", { class: "label", text: "ABOUT" }),
      P.about.map((t) => h("p", { text: t })));
    const card = h("div", { class: "card" },
      h("div", { class: "face front" },
        h("div", { class: "card-top" }, h("span", { text: "PLAYER CARD" }), h("span", { text: "ID No." + P.idNo })),
        h("div", { class: "card-main" },
          h("div", { class: "card-pic" }, G.mon("player", 4)),
          h("div", { class: "card-rows" },
            row("NAME", P.fullName), row("HOME", P.home), row("SCHOOL", P.school), row("CLASS", P.klass))),
        h("div", { class: "card-stats" },
          h("div", null, h("b", { text: "DEX" }), dexCount),
          h("div", null, h("b", { text: "BADGES" }), D.badges.length),
          h("div", null, h("b", { text: "PLAY TIME" }), h("span", { class: "playtime", text: G.playTime() }))),
        h("div", { class: "card-flip", text: "A: FLIP ▶" })),
      h("div", { class: "face back" },
        h("div", { class: "card-top" }, h("span", { text: "ABOUT ME" }), h("span", { text: "▲▼ SCROLL" })),
        back));
    card.addEventListener("click", () => flip());
    f.body.append(h("div", { class: "card-wrap" }, card));
    let flipped = false;
    let flipping = false;
    function flip() {
      if (flipping) return;
      flipping = true;
      flipped = !flipped;
      SND.play("page");
      if (G.reduced) { card.classList.toggle("show-back", flipped); flipping = false; return; }
      card.classList.remove("turn-in");
      card.classList.add("turn-out");                // 1. turn edge-on
      setTimeout(() => {
        card.classList.toggle("show-back", flipped); // 2. swap faces while edge-on
        card.classList.remove("turn-out");
        card.classList.add("from-left");             // 3. jump to the other edge
        void card.offsetWidth;
        card.classList.remove("from-left");
        card.classList.add("turn-in");               // 4. turn back in
        setTimeout(() => { card.classList.remove("turn-in"); flipping = false; }, 360);
      }, 200);
    }
    return {
      input(a) {
        if (a === "a" || a === "left" || a === "right") flip();
        else if (a === "up" && flipped) back.scrollBy({ top: -40 });
        else if (a === "down" && flipped) back.scrollBy({ top: 40 });
        else if (a === "b") { SND.play("back"); G.go("menu"); }
      }
    };
  };
  SCENES.card.routable = true;

  /* ================= MAIL ================= */
  SCENES.mail = (root) => {
    const f = frame(root, "MAIL", [["A", "OPEN"], ["B", "MENU"]], "ARROWS MOVE");
    const letter = h("div", { class: "panel letter" }, h("div", { class: "letter-head", text: "LET'S MAKE SOMETHING USEFUL." }));
    const env = h("div", { class: "envelope" }, h("div", { class: "env-body" }), h("div", { class: "env-flap" }));
    f.body.append(letter, env);
    const list = G.list(letter, D.mail, {
      rowH: 27,
      render: (m) => [h("b", { text: m.label }), h("span", { text: m.value })],
      onPick: (i) => G.open(D.mail[i].url)
    });
    return {
      input(a) {
        if (a === "up") list.move(-1);
        else if (a === "down") list.move(1);
        else if (a === "a" || a === "start") G.open(D.mail[list.index].url);
        else if (a === "b") { SND.play("back"); G.go("menu"); }
      }
    };
  };
  SCENES.mail.routable = true;

  /* ================= OPTIONS ================= */
  const SHELL_SW = { indigo: "#3b3670", coral: "#e2685b", mint: "#6fcfb3", smoke: "#5a5670" };
  SCENES.options = (root) => {
    const f = frame(root, "OPTIONS", [["A", "CHANGE"], ["B", "MENU"]], "◀▶ CHANGE");
    const S = G.settings;
    const OPTS = [
      { label: "SOUND", key: "sound", values: [true, false], show: (v) => (v ? "ON" : "OFF") },
      { label: "TEXT SPEED", key: "speed", values: ["slow", "med", "fast"], show: (v) => v.toUpperCase() },
      { label: "SHELL", key: "shell", values: ["indigo", "coral", "mint", "smoke"], show: (v) => v.toUpperCase(), swatch: true },
      { label: "PLAIN VERSION", action: () => G.showPlain() },
      { label: "POWER OFF", action: () => G.powerOff() }
    ];
    const vals = [];
    const panel = h("div", { class: "panel opts in-up" });
    f.body.append(panel);
    const list = G.list(panel, OPTS, {
      rowH: 36,
      render: (o, i) => {
        if (o.action) return [h("span", { text: o.label }), h("span", { class: "opt-val" }, h("span", { class: "arr", text: "▶" }))];
        const v = h("span", { class: "v", text: o.show(S[o.key]) });
        const sw = o.swatch ? h("span", { class: "swatch", style: "background:" + SHELL_SW[S[o.key]] }) : null;
        vals[i] = { v, sw };
        return [h("span", { text: o.label }), h("span", { class: "opt-val" }, h("span", { class: "arr", text: "◀" }), sw, v, h("span", { class: "arr", text: "▶" }))];
      },
      onPick: (i) => activate(i, 1)
    });
    function activate(i, d) {
      const o = OPTS[i];
      if (o.action) { SND.play("select"); return o.action(); }
      const n = o.values.length;
      const next = o.values[(o.values.indexOf(S[o.key]) + d + n) % n];
      S[o.key] = next;
      G.applySettings();
      G.saveSettings();
      const { v, sw } = vals[i];
      v.textContent = o.show(next);
      v.classList.remove("bump"); void v.offsetWidth; v.classList.add("bump");
      if (sw) sw.style.background = SHELL_SW[next];
      SND.play("move");
    }
    return {
      input(a) {
        if (a === "up") list.move(-1);
        else if (a === "down") list.move(1);
        else if (a === "left" && !OPTS[list.index].action) activate(list.index, -1);
        else if (a === "right" && !OPTS[list.index].action) activate(list.index, 1);
        else if (a === "a" || a === "start") activate(list.index, 1);
        else if (a === "b") { SND.play("back"); G.go("menu"); }
      }
    };
  };
  SCENES.options.routable = true;
})();
