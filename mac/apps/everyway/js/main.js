import { createSession } from "./session.js";
import { createTwin } from "./twin.js";
import { createUi } from "./ui.js";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const session = createSession();
const ui = createUi({ session, reducedMotion });
const loading = document.querySelector("[data-twin-loading]");
session.start(performance.now());

// One unattended pass of the HackGT demo: drop the box on the ramp, let the
// venue reroute, lift it off, let it restore. Any input on the twin hands control over.
const autoplay = [];
const stopAutoplay = () => {
  autoplay.length = 0;
};

let twin = null;
try {
  twin = await createTwin({ canvas: document.querySelector("#twin-canvas"), session, reducedMotion, onUserAction: stopAutoplay });
  ui.attachTwin(twin);
  loading.setAttribute("data-done", "");
  const t0 = performance.now();
  if (!reducedMotion) {
    autoplay.push(
      { at: t0 + 1900, run: () => twin.placeBox(0.42) },
      { at: t0 + 8200, run: () => twin.removeBox() },
    );
  }
} catch (error) {
  loading.setAttribute("data-error", "");
  loading.textContent = `The 3D twin needs WebGL2, which this browser did not provide. The Phone and Operator panels still run. (${error.message})`;
}

function tick(now) {
  session.tick(now);
  while (autoplay.length && autoplay[0].at <= now) autoplay.shift().run();
  twin?.frame(now);
  ui.frame(now);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
