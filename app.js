(() => {
  const crt = document.getElementById('crt');
  const beam = document.getElementById('beam');
  const bootView = document.getElementById('bootView');
  const tlSignin = document.getElementById('tlSignin');
  const tlLogo = document.getElementById('tlLogo');
  const tlBar = document.getElementById('tlBar');
  const tlFooter = document.getElementById('tlFooter');
  const menuView = document.getElementById('menuView');
  const folders = [...document.querySelectorAll('.folder')];
  const detailTitleBar = document.getElementById('detailTitleBar');
  const detailTitle = document.getElementById('detailTitle');
  const detailBody = document.getElementById('detailBody');
  const connectorLane = document.getElementById('connectorLane');
  const connectorLine = document.getElementById('connectorLine');
  const connectorDotted = document.getElementById('connectorDotted');
  const selectBtn = document.getElementById('selectBtn');
  const rebootBtn = document.getElementById('rebootBtn');
  const audioBtn = document.getElementById('audioBtn');
  const audioLabel = document.getElementById('audioLabel');
  const launchView = document.getElementById('launchView');
  const launchText = document.getElementById('launchText');
  const launchFill = document.getElementById('launchFill');

  const ENTRIES = [
    {
      title: 'MAC OS DESKTOP',
      body: [
        `Interactive macOS-style portfolio for Iyad Imtiyaz Sheikh — Cybersecurity Analyst & NOC | SOC.`,
        `Includes Finder, Dock, Terminal (sky@cuk), About, Mail, print-ready Résumé, and the live 3D robot stage. Path: <span class="hi">./mac/</span>.`,
        `Press <span class="hi">ENTER</span> or click MAC OS to launch this workspace.`
      ],
      sig: 'sky.'
    },
    {
      title: 'LINUX // HYPRLAND',
      body: [
        `Tiling desktop experience inspired by Hyprland and Caelestia Shell.`,
        `Features the left vertical rail, workspaces, Dashboard, Quick Settings, Wallpapers drawer, and customizable themes. Path: <span class="hi">./linux/</span>.`,
        `Press <span class="hi">ENTER</span> or click LINUX to launch this workspace.`
      ],
      sig: 'sky.'
    },
    {
      title: 'SKY POCKET HANDHELD',
      body: [
        `Retro handheld game-console portfolio styled like a classic pocket system.`,
        `Explore Projects (Dex), Quests, CTF Badges (Top 50 TVX & SecLeaf 2026), Skills (Bag), and Contact using D-pad or arrow keys. Path: <span class="hi">./gameboy/</span>.`,
        `Press <span class="hi">ENTER</span> or click GAMEBOY to launch this workspace.`
      ],
      sig: 'sky.'
    }
  ];

  let index = 0;
  let phase = 'boot';
  let sfxOn = true;
  let ctx = null;
  let timers = [];

  /* ---------- Real Uploaded Audio (hidden <video> reliably decodes avc1+mp4a) ---------- */
  const bgAudio = document.getElementById('bgMedia');
  bgAudio.loop = true;
  bgAudio.volume = 0.5;

  const switchAudio = document.getElementById('switchMedia');
  switchAudio.loop = false;
  switchAudio.volume = 0.9;

  let bgStarted = false;
  function startBgMusic() {
    if (!sfxOn) return;
    bgAudio.muted = false;
    if (bgStarted && !bgAudio.paused) return;
    const p = bgAudio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        bgStarted = true;
      }).catch(() => {
        /* Browser blocks autoplay until first user click/key */
      });
    } else {
      bgStarted = true;
    }
  }

  function playFolderSwitch() {
    if (!sfxOn) return;
    startBgMusic();
    try {
      switchAudio.muted = false;
      switchAudio.pause();
      switchAudio.currentTime = 0;
      const p = switchAudio.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch { /* ignore */ }
  }

  function setAudioEnabled(enabled) {
    sfxOn = enabled;
    audioLabel.textContent = sfxOn ? 'AUDIO' : 'MUTED';
    if (sfxOn) {
      bgAudio.muted = false;
      switchAudio.muted = false;
      startBgMusic();
    } else {
      bgAudio.muted = true;
      switchAudio.muted = true;
      bgAudio.pause();
      switchAudio.pause();
    }
  }

  function beep(freq = 600, dur = 0.04, type = 'square', vol = 0.025) {
    if (!sfxOn) return;
    try {
      if (!ctx && (window.AudioContext || window.webkitAudioContext)) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch { /* audio blocked */ }
  }

  const sfxMove = () => playFolderSwitch();
  const sfxEnter = () => {
    beep(740, 0.055, 'square', 0.028);
    setTimeout(() => beep(1020, 0.09, 'square', 0.024), 55);
  };

  function clearTimers() {
    timers.forEach((t) => clearTimeout(t));
    timers = [];
  }

  function updateConnector() {
    if (menuView.hidden) return;
    const laneRect = connectorLane.getBoundingClientRect();
    const btnRect = folders[index].getBoundingClientRect();
    const titleRect = detailTitleBar.getBoundingClientRect();

    const startY = btnRect.top + btnRect.height / 2 - laneRect.top;
    const endY = titleRect.top + titleRect.height / 2 - laneRect.top;
    const midX = laneRect.width * 0.52;
    const w = laneRect.width;

    // White elbow line matching the Alien: Isolation Personal Terminal screenshot
    connectorLine.setAttribute('d', `M 0 ${startY} H ${midX} V ${endY} H ${w}`);
    // Subtle dim dotted horizontal tick underneath the title bar
    const subY = endY + titleRect.height * 0.88;
    connectorDotted.setAttribute('d', `M ${midX} ${subY} H ${w}`);
  }

  function renderEntry(i) {
    const entry = ENTRIES[i];
    detailTitle.textContent = entry.title;
    // Trigger subtle fade animation on text swap
    detailBody.style.animation = 'none';
    void detailBody.offsetWidth;
    detailBody.style.animation = '';
    detailBody.innerHTML =
      entry.body.map((p) => `<p>${p}</p>`).join('') +
      `<p class="sig">${entry.sig}</p>`;
  }

  function selectFolder(next, sound = true) {
    index = (next + folders.length) % folders.length;
    folders.forEach((btn, i) => btn.classList.toggle('is-selected', i === index));
    renderEntry(index);
    requestAnimationFrame(updateConnector);
    if (sound) sfxMove();
  }

  function showMenu() {
    clearTimers();
    phase = 'menu';
    bootView.hidden = true;
    launchView.hidden = true;
    menuView.hidden = false;
    crt.classList.remove('is-off');
    selectFolder(index, false);
    folders[index].focus({ preventScroll: true });
    requestAnimationFrame(updateConnector);
  }

  // Exact SIGNIN & LOGO lines copied from eryk-2612/TermLink/locales/tokens.json
  const TL_SIGNIN = [
    '                                        ',
    '   ▗▄▄▖▗▄▄▄▖ ▗▄▄▖▗▖  ▗▖    ▗▄▄▄▖▗▖  ▗▖  ',
    '  ▐▌     █  ▐▌   ▐▛▚▖▐▌      █  ▐▛▚▖▐▌  ',
    '   ▝▀▚▖  █  ▐▌▝▜▌▐▌ ▝▜▌      █  ▐▌ ▝▜▌  ',
    '  ▗▄▄▞▘▗▄█▄▖▝▚▄▞▘▐▌  ▐▌    ▗▄█▄▖▐▌  ▐▌  ',
    '                                        ',
  ];

  const TL_LOGO = [
    '   _____                      __                    __',
    '  / ___/___  _   ______ _____/ /_____  ____  ____  / /',
    '  \\__ \\/ _ \\| | / / __ `/ ___/ __/ __ \\/ __ \\/ __ \\/ /',
    ' ___/ /  __/| |/ / /_/ (__  ) /_/ /_/ / /_/ / /_/ / / ',
    '/____/\\___/ |___/\\__,_/____/\\__/\\____/ .___/\\____/_/  ',
    '                                    /_/ by Iyad-Link  ',
  ];

  function runBoot() {
    clearTimers();
    phase = 'boot';
    menuView.hidden = true;
    launchView.hidden = true;
    bootView.hidden = false;
    crt.classList.remove('is-off');

    // Reset TermLink boot stages
    tlSignin.hidden = false;
    tlSignin.textContent = '';
    tlLogo.hidden = true;
    tlLogo.textContent = '';
    tlBar.hidden = true;
    tlBar.innerHTML = '';
    tlFooter.hidden = true;

    beam.classList.remove('is-done');
    beam.style.animation = 'none';
    void beam.offsetWidth;
    beam.style.animation = '';
    timers.push(setTimeout(() => beam.classList.add('is-done'), 1800));

    let t = 550;

    // 1. draw_signin() — 100ms per line (exact TermLink timing)
    const signinBuf = new Array(TL_SIGNIN.length).fill(' '.repeat(TL_SIGNIN[0].length));
    TL_SIGNIN.forEach((line, i) => {
      timers.push(setTimeout(() => {
        signinBuf[i] = line;
        tlSignin.textContent = signinBuf.join('\n');
        beep(480 + i * 35, 0.02, 'triangle', 0.01);
      }, t + i * 100));
    });
    t += TL_SIGNIN.length * 100 + 650;

    // 2. undraw_signin() — clear 100ms per line
    TL_SIGNIN.forEach((line, i) => {
      timers.push(setTimeout(() => {
        signinBuf[i] = ' '.repeat(line.length);
        tlSignin.textContent = signinBuf.join('\n');
      }, t + i * 100));
    });
    t += TL_SIGNIN.length * 100 + 180;

    // 3. Show footer + draw_startup_logo() — 350ms per line (exact TermLink timing)
    timers.push(setTimeout(() => {
      tlSignin.hidden = true;
      tlFooter.hidden = false;
      tlLogo.hidden = false;
    }, t));

    const logoLines = [];
    TL_LOGO.forEach((line, i) => {
      timers.push(setTimeout(() => {
        logoLines.push(line);
        tlLogo.textContent = logoLines.join('\n');
        beep(360 + i * 45, 0.028, 'square', 0.012);
      }, t + i * 350));
    });
    t += TL_LOGO.length * 350 + 220;

    // 4. draw_startup_progressbar() — 20ms per column across logo_width (46 cols)
    const barWidth = Math.max(...TL_LOGO.map((l) => l.length));
    timers.push(setTimeout(() => {
      tlBar.hidden = false;
      tlBar.innerHTML = '<span class="tl-bar-fill" id="tlBarFill"></span>';
    }, t));

    for (let col = 1; col <= barWidth; col++) {
      timers.push(setTimeout(() => {
        const fill = document.getElementById('tlBarFill');
        if (fill) fill.textContent = ' '.repeat(col);
        if (col % 6 === 0) beep(620 + col * 8, 0.014, 'triangle', 0.008);
      }, t + col * 20));
    }
    t += barWidth * 20;

    // 5. clean_up_startup_animation() — pause 1000ms at 100%, then enter Personal Terminal
    timers.push(setTimeout(showMenu, t + 1000));
  }

  function launch() {
    if (phase !== 'menu') return;
    phase = 'launching';
    const active = folders[index];
    sfxEnter();
    launchText.textContent = `BOOTING ${active.dataset.label}...`;
    launchFill.style.width = '0%';
    launchView.hidden = false;

    requestAnimationFrame(() => { launchFill.style.width = '100%'; });
    setTimeout(() => crt.classList.add('is-off'), 1100);
    setTimeout(() => { window.location.href = active.dataset.target; }, 1900);
  }

  folders.forEach((btn, i) => {
    btn.addEventListener('pointerenter', () => {
      if (phase === 'menu' && index !== i) selectFolder(i, true);
    });
    btn.addEventListener('focus', () => {
      if (phase === 'menu' && index !== i) selectFolder(i, false);
    });
    btn.addEventListener('click', () => {
      if (phase === 'menu') {
        selectFolder(i, false);
        launch();
      }
    });
  });

  selectBtn.addEventListener('click', launch);
  rebootBtn.addEventListener('click', runBoot);
  audioBtn.addEventListener('click', () => {
    setAudioEnabled(!sfxOn);
    if (sfxOn) playFolderSwitch();
  });

  // Start looped background music on first interaction if autoplay was blocked
  ['pointerdown', 'keydown'].forEach((ev) => {
    window.addEventListener(ev, startBgMusic, { passive: true });
  });
  startBgMusic();

  bootView.addEventListener('click', () => { if (phase === 'boot') showMenu(); });
  window.addEventListener('resize', updateConnector);

  window.addEventListener('keydown', (e) => {
    if (phase === 'boot') {
      e.preventDefault();
      showMenu();
      return;
    }
    if (phase !== 'menu') return;
    const k = e.key.toLowerCase();
    if (e.key === 'ArrowUp' || k === 'w') { e.preventDefault(); selectFolder(index - 1); }
    else if (e.key === 'ArrowDown' || k === 's') { e.preventDefault(); selectFolder(index + 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); launch(); }
    else if (k === '1' || k === '2' || k === '3') { e.preventDefault(); selectFolder(Number(k) - 1); }
    else if (k === 'r') { e.preventDefault(); runBoot(); }
    else if (k === 'm') { e.preventDefault(); audioBtn.click(); }
  });

  runBoot();
})();
