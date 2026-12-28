/* Wiring: fit-to-window, controls, power, routing, plain version. */
(function () {
  const { h } = G;
  const D = window.DATA;
  const device = document.getElementById("device");
  const plain = document.getElementById("plain");

  /* ---------- scale the device to the window ---------- */
  function fit() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const portrait = vw / vh < 1.05;
    device.classList.toggle("portrait", portrait);
    device.style.setProperty("--fit", 1);
    const W = device.offsetWidth, H = device.offsetHeight;
    const footer = 34;
    const s = Math.min((vw - (portrait ? 8 : 48)) / W, (vh - footer - (portrait ? 8 : 40)) / H, 2.4);
    device.style.setProperty("--fit", s.toFixed(4));
    device.style.top = ((vh - footer) / 2) + "px";
  }
  window.addEventListener("resize", fit);

  /* ---------- settings ---------- */
  G.applySettings = () => {
    SND.state.on = G.settings.sound;
    device.classList.remove("shell-indigo", "shell-coral", "shell-mint", "shell-smoke");
    device.classList.add("shell-" + G.settings.shell);
  };
  G.applySettings();

  /* ---------- power ---------- */
  let pending = null;
  function powerOn() {
    if (G.power !== "off") return;
    SND.unlock();
    SND.play("power");
    G.power = "booting";
    device.classList.add("on");
    pending = G.parseRoute();
    G.go("boot", {}, { transition: "none" });
  }
  G.afterBoot = () => {
    G.power = "on";
    if (pending && pending.name !== "boot") G.go(pending.name, pending.params, { push: false });
    else G.go("title", {}, { push: false });
    pending = null;
  };
  G.powerOff = () => {
    G.go("off", {}, { push: false }).then(() => {
      G.power = "off";
      device.classList.remove("on");
      history.replaceState(null, "", location.pathname + location.search);
    });
  };

  /* ---------- input ---------- */
  const KEYS = {
    ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
    w: "up", s: "down", a: "left", d: "right", W: "up", S: "down", A: "left", D: "right",
    Enter: "a", " ": "a", z: "a", Z: "a", j: "a", J: "a",
    Escape: "b", Backspace: "b", x: "b", X: "b", k: "b", K: "b",
    Shift: "select", Tab: null
  };
  const dpad = device.querySelector(".dpad");
  function flash(act) {
    const btn = device.querySelector('[data-act="' + act + '"]');
    if (["up", "down", "left", "right"].includes(act)) {
      dpad.className = "dpad tilt-" + act;
      clearTimeout(flash.t); flash.t = setTimeout(() => (dpad.className = "dpad"), 120);
    } else if (btn) {
      btn.classList.add("pressed");
      setTimeout(() => btn.classList.remove("pressed"), 110);
    }
  }
  function dispatch(act) {
    if (plain.classList.contains("open")) return;
    if (G.lightbox && G.lightbox.isOpen) {
      if (act === "left" || act === "up") G.lightbox.step(-1);
      else if (act === "right" || act === "down") G.lightbox.step(1);
      else if (act === "a" || act === "b" || act === "start") G.lightbox.close();
      return;
    }
    flash(act);
    if (G.power === "off") return powerOn();
    if (G.busy) { if (G.power === "on") G.queued = act; return; }
    if (act === "start" && G.name !== "title" && G.name !== "boot") act = G.name === "menu" ? "a" : "b";
    if (G.current && G.current.input) G.current.input(act);
  }
  G.dispatch = dispatch;

  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (plain.classList.contains("open")) { if (e.key === "Escape") G.hidePlain(); return; }
    if (e.target.closest && e.target.closest("#footer")) return;
    let act = KEYS[e.key];
    if (e.key === "Enter" && G.name === "title") act = "start";
    if (act === undefined) { if (G.power === "off" && e.key.length === 1) powerOn(); return; }
    if (act === null) return;
    e.preventDefault();
    if (e.repeat && !["up", "down", "left", "right"].includes(act)) return;
    dispatch(act);
  });

  // on-shell buttons, with hold-to-repeat for the d-pad
  device.querySelectorAll(".shell [data-act]").forEach((btn) => {
    const act = btn.dataset.act;
    let rep = 0, hold = 0;
    const stop = () => { clearTimeout(hold); clearInterval(rep); };
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      dispatch(act);
      if (["up", "down", "left", "right"].includes(act)) {
        hold = setTimeout(() => (rep = setInterval(() => dispatch(act), 110)), 380);
      }
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => btn.addEventListener(ev, stop));
    btn.addEventListener("click", (e) => e.preventDefault());
  });

  // hint-bar labels inside the screen act like buttons
  document.getElementById("screen").addEventListener("click", (e) => {
    if (G.power === "off") return powerOn();
    const t = e.target.closest(".hintbar [data-act]");
    if (t) dispatch(t.dataset.act);
  });
  // a tap anywhere on the shell or page powers on
  document.getElementById("stage").addEventListener("pointerdown", (e) => {
    if (G.power === "off" && !e.target.closest("#footer")) powerOn();
  });

  // browser back / forward
  window.addEventListener("popstate", () => {
    if (G.power !== "on") return;
    const r = G.parseRoute();
    if (!r) { if (G.name !== "title") G.go("title", {}, { push: false }); return; }
    if (r.name !== G.name || (r.params.id || 0) !== (G.params.id || 0)) G.go(r.name, r.params, { push: false });
  });

  /* ---------- plain version (also what screen readers and search engines read) ---------- */
  function renderPlain() {
    const P = D.player;
    const a = (url, text) => h("a", { href: url, target: url.startsWith("mailto") ? null : "_blank", rel: "noopener" }, text);
    plain.append(h("div", { class: "wrap" },
      h("button", { class: "close", type: "button", text: "Back to the handheld ✕", onclick: () => G.hidePlain() }),
      h("h1", { text: P.fullName }),
      h("p", { class: "meta", text: P.klass + " · " + P.school + " · " + P.home }),
      h("p", { text: P.tagline }),
      h("h2", { text: "Projects" }),
      D.dex.filter((d) => !d.mystery).map((d) => [
        h("h3", { text: d.project }),
        h("p", { class: "meta", text: d.types.join(" · ") + " · " + d.caught }),
        h("p", { text: d.summary + " " + d.role + " " + d.status }),
        d.links.length ? h("p", null, d.links.map((l, i) => [i ? " · " : "", a(l.url, l.label.toLowerCase())])) : null
      ]),
      h("h2", { text: "Photography" }),
      h("div", { class: "plain-photos" }, D.photos.map((p) => h("figure", null,
        h("a", { href: "photos/full/" + p.file, target: "_blank", rel: "noopener" },
          h("img", { src: "photos/thumb/" + p.file, alt: p.title + ". " + p.note, loading: "lazy" })),
        h("figcaption", { text: p.title })))),
      h("h2", { text: "Milestones" }),
      h("ul", null, D.quests.map((q) => h("li", null, (q.done ? "" : "In progress: ") + q.text + " ", q.link ? a(q.link.url, q.link.label.toLowerCase()) : null))),
      h("h2", { text: "Skills" }),
      D.bag.map((p) => h("p", null, h("b", { text: p.pocket.charAt(0) + p.pocket.slice(1).toLowerCase() + ": " }), p.items.map((i) => i.name).join(", "))),
      h("h2", { text: "About" }),
      P.about.map((t) => h("p", { text: t })),
      h("h2", { text: "Contact" }),
      h("ul", null, D.mail.map((m) => h("li", null, m.label.charAt(0) + m.label.slice(1).toLowerCase() + ": ", a(m.url, m.value))))));
  }
  renderPlain();
  G.showPlain = () => { plain.classList.add("open"); plain.focus(); };
  G.hidePlain = () => { plain.classList.remove("open"); };
  document.getElementById("plainBtn").addEventListener("click", G.showPlain);

  /* ---------- start ---------- */
  G.go("off", {}, { transition: "none", push: false });
  const ready = () => { fit(); requestAnimationFrame(() => device.classList.add("ready")); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ready); else ready();
  fit();
})();
