import {
  EDGE_BY_ID,
  EDGE_INSTRUCTION,
  EXCLUSION_TEXT,
  MONITORED_EDGE,
  PROFILES,
  beaconBlocked,
  clearRampCounterfactual,
  routeLabel,
} from "./world.js";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function formatDuration(seconds) {
  if (seconds === null || seconds === undefined) return "—";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `${rest}s`;
  return rest === 0 ? `${minutes} min` : `${minutes} min ${rest}s`;
}

function signed(value, unit) {
  const rounded = Math.round(value);
  return rounded === 0 ? "no change" : `${rounded > 0 ? "+" : ""}${rounded} ${unit}`;
}

function flash(element) {
  element.removeAttribute("data-flash");
  void element.offsetWidth;
  element.setAttribute("data-flash", "");
}

function routeNotice(previous, next, northRamp, cause) {
  const from = routeLabel(previous.edgeIds);
  const to = routeLabel(next.edgeIds);
  let reason = cause === "profile" ? "Your reviewed walking needs changed this route." : "Live route changed from the venue stream.";
  let tone = cause === "profile" ? "good" : "warn";
  if (cause === "venue" && from === "North Ramp" && to === "East Path") {
    reason = `${northRamp === "blocked" ? "North Ramp obstructed" : "North Ramp status unknown"}. Rerouting via East Path.`;
  } else if (cause === "venue" && from === "East Path" && to === "North Ramp") {
    reason = "North Ramp is clear again. Restoring the shorter step-free path.";
    tone = "good";
  }
  const delta = `${signed(next.distanceM - previous.distanceM, "m")} · ${signed(next.estimatedTimeSec - previous.estimatedTimeSec, "s")}`;
  return { reason, tone, delta };
}

export function createUi({ session, reducedMotion }) {
  const state = session.state;
  const el = {
    canvas: $("#twin-canvas"),
    readout: $("[data-readout]"),
    boxButton: $('[data-action="box"]'),
    resetButton: $('[data-action="reset-view"]'),
    toggles: $$("[data-panel]"),
    panels: { phone: $("#panel-phone"), operator: $("#panel-operator") },
    update: $("[data-update]"),
    instruction: $("[data-instruction]"),
    routeMetrics: $("[data-route-metrics]"),
    steps: $("[data-steps]"),
    notTakenSection: $("[data-not-taken-section]"),
    notTaken: $("[data-not-taken]"),
    beaconState: $("[data-beacon-state]"),
    beaconMm: $("[data-beacon-mm]"),
    spark: $("[data-spark]"),
    help: $("[data-help]"),
    overrideButton: $('[data-action="override"]'),
    pipeline: $("[data-pipeline]"),
    stages: $$("[data-pipeline] li"),
    pipelineRev: $("[data-pipeline-rev]"),
    pipelineProfile: $("[data-pipeline-profile]"),
    viewNote: $("[data-view-note]"),
    log: $("[data-log]"),
  };

  let twin = null;
  let panel = null;
  let lastLogId = 0;
  let lastText = 0;
  let pipelineTimer = 0;
  let currentStep = -1;
  let boxOnRamp = null;
  let readoutKey = "";

  const renderReadout = () => {
    const route = state.route;
    if (!route) return;
    const blocked = state.world.northRamp === "blocked";
    const ok = route.status === "ok";
    const label = ok ? routeLabel(route.edgeIds) : route.status === "no_route" ? "No route" : "Needs a venue check";
    const metrics = ok ? `· ${route.distanceM} m · ${route.estimatedTimeSec} s` : "";
    const key = `${label}|${metrics}|${blocked}`;
    if (key === readoutKey) return;
    const first = readoutKey === "";
    readoutKey = key;
    const name = document.createElement("b");
    name.textContent = label;
    const ramp = document.createElement("span");
    ramp.className = "ramp";
    ramp.textContent = "· ramp blocked";
    el.readout.replaceChildren(name, ...(metrics ? [" ", metrics] : []), ...(blocked ? [" ", ramp] : []));
    if (!first && !reducedMotion) flash(el.readout);
  };

  const renderRoute = () => {
    const route = state.route;
    if (!route) return;
    const ok = route.status === "ok";
    el.routeMetrics.textContent = ok ? `${route.distanceM} m · ${formatDuration(route.estimatedTimeSec)}` : "No route fits these walking needs right now.";
    el.pipelineProfile.textContent = `${PROFILES[state.profileId].label} route`;
    el.steps.replaceChildren(...route.edgeIds.map((edgeId) => {
      const li = document.createElement("li");
      li.textContent = EDGE_INSTRUCTION[edgeId];
      return li;
    }));
    currentStep = -1;
    el.notTaken.replaceChildren(...route.exclusions.map((exclusion) => {
      const li = document.createElement("li");
      const name = document.createElement("b");
      name.textContent = EDGE_BY_ID[exclusion.edgeId].label;
      li.append(name, EXCLUSION_TEXT[exclusion.reason]);
      return li;
    }));
    el.notTakenSection.hidden = route.exclusions.length === 0;
    renderReadout();
    renderHelp();
    describeCanvas();
  };

  const renderHelp = () => {
    const blocked = state.world.northRamp === "blocked";
    el.help.hidden = !blocked;
    if (blocked) el.help.textContent = clearRampCounterfactual({ [MONITORED_EDGE]: state.world.northRamp }, PROFILES[state.profileId], state.route).headline;
  };

  const renderWorld = () => {
    el.pipelineRev.textContent = `world revision ${state.world.revision}`;
    renderReadout();
    renderHelp();
    describeCanvas();
  };

  const renderBeacon = () => {
    const blocked = beaconBlocked(state.beacon);
    el.beaconState.textContent = blocked ? "Blocked" : "Open";
    el.beaconState.dataset.state = blocked ? "blocked" : "open";
    el.overrideButton.setAttribute("aria-pressed", String(state.beacon.manualOverride));
  };

  const logLine = (entry) => {
    if (entry.kind === "world") return `#${entry.sequence} world.state.updated · rev ${entry.revision} · North Ramp ${entry.northRamp}`;
    if (entry.kind === "route") return `#${entry.sequence} route.updated · ${routeLabel(entry.route.edgeIds)} · ${entry.route.distanceM} m / ${entry.route.estimatedTimeSec} s`;
    if (entry.kind === "device") return `ESP32 serial · ${entry.text}`;
    if (entry.kind === "conduit") return `Conduit obstruction.distance · ${entry.text}`;
    if (entry.kind === "profile") return `#${entry.sequence} profile.applied · ${entry.text}`;
    return entry.text;
  };

  const renderLog = () => {
    const fresh = state.log.filter((entry) => entry.id > lastLogId);
    if (!fresh.length) return;
    lastLogId = fresh[fresh.length - 1].id;
    for (const entry of fresh) {
      const li = document.createElement("li");
      const time = document.createElement("time");
      time.textContent = new Date().toLocaleTimeString([], { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });
      const text = document.createElement("span");
      text.textContent = logLine(entry);
      const blocked = (entry.kind === "world" && entry.northRamp === "blocked") || (entry.kind === "device" && entry.text.includes("BLOCKED"));
      if (blocked) li.dataset.tone = "blocked";
      li.append(time, text);
      el.log.prepend(li);
    }
    while (el.log.children.length > 24) el.log.lastElementChild.remove();
  };

  const renderPipeline = (stage, kind) => {
    el.pipeline.dataset.kind = kind;
    el.stages.forEach((li, index) => li.toggleAttribute("data-on", index === stage || index === stage - 1));
    clearTimeout(pipelineTimer);
    pipelineTimer = setTimeout(() => el.stages.forEach((li) => li.removeAttribute("data-on")), stage === 4 ? 1500 : 4000);
  };

  const showUpdate = (cause) => {
    if (!state.previousRoute || state.previousRoute.status !== "ok" || state.route.status !== "ok") return;
    const notice = routeNotice(state.previousRoute, state.route, state.world.northRamp, cause);
    const reason = document.createElement("b");
    reason.textContent = notice.reason;
    el.update.replaceChildren(reason, notice.delta);
    el.update.dataset.tone = notice.tone;
    el.update.hidden = false;
    flash(el.update);
  };

  function describeCanvas() {
    const route = state.route;
    if (!route) return;
    el.canvas.setAttribute("aria-label", `3D twin of the Seaside Market model. Active route: ${routeLabel(route.edgeIds)}${route.distanceM ? `, ${route.distanceM} metres` : ""}. North Ramp ${state.world.northRamp}. Drag the box onto the ramp or press Space to place it.`);
  }

  session.subscribe((event) => {
    if (event.type === "boot") {
      renderWorld();
      renderRoute();
      renderBeacon();
    }
    if (event.type === "world") renderWorld();
    if (event.type === "beacon") renderBeacon();
    if (event.type === "route") {
      renderRoute();
      if (event.changed) showUpdate(event.cause);
    }
    if (event.type === "pipeline") renderPipeline(event.stage, event.kind);
    renderLog();
  });

  const setView = (mode) => {
    twin?.setMode(mode);
    $(`input[name="view"][value="${mode}"]`).checked = true;
    el.viewNote.hidden = mode !== "perception";
  };

  const setPanel = (next) => {
    if (panel === "operator" && next !== "operator") setView("access");
    panel = next;
    for (const toggle of el.toggles) toggle.setAttribute("aria-expanded", String(toggle.dataset.panel === next));
    for (const [name, element] of Object.entries(el.panels)) element.hidden = name !== next;
  };

  for (const toggle of el.toggles) {
    toggle.addEventListener("click", () => setPanel(panel === toggle.dataset.panel ? null : toggle.dataset.panel));
  }
  const closeAndReturnFocus = () => {
    const toggle = el.toggles.find((button) => button.dataset.panel === panel);
    setPanel(null);
    toggle?.focus();
  };
  for (const button of $$("[data-close]")) button.addEventListener("click", closeAndReturnFocus);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && panel) closeAndReturnFocus();
  });

  for (const input of $$('input[name="profile"]')) {
    input.closest("label").title = PROFILES[input.value].summary;
    input.addEventListener("change", () => session.setProfile(input.value));
  }
  for (const input of $$('input[name="view"]')) input.addEventListener("change", () => setView(input.value));
  el.overrideButton.addEventListener("click", () => session.toggleOverride());

  const sparkCtx = el.spark.getContext("2d");
  const drawSpark = () => {
    const rect = el.spark.getBoundingClientRect();
    if (rect.width === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(rect.width * dpr), h = Math.round(rect.height * dpr);
    if (el.spark.width !== w || el.spark.height !== h) {
      el.spark.width = w;
      el.spark.height = h;
    }
    const ctx = sparkCtx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    const top = 6, bottom = rect.height - 4, right = rect.width - 58;
    const y = (mm) => bottom - (Math.min(Math.max(mm, 0), 130) / 130) * (bottom - top);
    ctx.font = "10px -apple-system, BlinkMacSystemFont, Arial, sans-serif";
    ctx.textBaseline = "middle";
    for (const [mm, label] of [[110, "110 open"], [90, "90 block"]]) {
      ctx.strokeStyle = "#c3cbc4";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(0, Math.round(y(mm)) + 0.5);
      ctx.lineTo(right, Math.round(y(mm)) + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#66736b";
      ctx.fillText(label, right + 5, y(mm) + (mm === 110 ? -4 : 4));
    }
    const history = session.historyInOrder();
    ctx.strokeStyle = "#24372d";
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < history.length; i += 1) {
      const x = (i / (history.length - 1)) * right;
      if (i === 0) ctx.moveTo(x, y(history[i]));
      else ctx.lineTo(x, y(history[i]));
    }
    ctx.stroke();
    ctx.fillStyle = "#24372d";
    ctx.beginPath();
    ctx.arc(right, y(history[history.length - 1]), 3, 0, Math.PI * 2);
    ctx.fill();
  };

  const followTraveler = () => {
    if (panel !== "phone" || !twin || !state.route) return;
    const step = reducedMotion ? 0 : twin.travelerStep();
    if (step === currentStep || step === null) return;
    currentStep = step;
    [...el.steps.children].forEach((li, index) => {
      li.toggleAttribute("data-current", index === step);
      li.toggleAttribute("data-done", index < step);
    });
    el.instruction.textContent = step >= state.route.edgeIds.length ? "You have arrived at Harbor Market" : EDGE_INSTRUCTION[state.route.edgeIds[step]];
  };

  return {
    attachTwin(api) {
      twin = api;
      const section = $(".twin");
      const dock = $(".dock");
      const toggles = $(".toggles");
      const fitScene = () => {
        const frame = section.getBoundingClientRect();
        twin.setInsets(toggles.getBoundingClientRect().bottom - frame.top, frame.bottom - dock.getBoundingClientRect().top);
      };
      const observer = new ResizeObserver(fitScene);
      observer.observe(section);
      observer.observe(dock);
      el.boxButton.addEventListener("click", () => twin.toggleBox());
      el.resetButton.addEventListener("click", () => {
        twin.resetView();
        el.canvas.focus();
      });
    },
    frame(now) {
      if (twin) {
        if (twin.boxOnRamp !== boxOnRamp) {
          boxOnRamp = twin.boxOnRamp;
          el.boxButton.textContent = boxOnRamp ? "Take box off ramp" : "Put box on ramp";
          el.boxButton.toggleAttribute("data-on", boxOnRamp);
        }
        el.resetButton.hidden = !twin.viewMoved;
      }
      followTraveler();
      if (panel === "operator") {
        if (now - lastText > 120) {
          lastText = now;
          el.beaconMm.textContent = `${state.distanceMm} mm`;
        }
        drawSpark();
      }
    },
  };
}
