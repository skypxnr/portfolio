/* Hand-placed pixel art. Every sprite is a grid of palette letters.
   '.' = empty (gets an outline if it touches a filled pixel)
   ',' = empty, never outlined (holes)
   'e' = eye pixel (drawn in eyeColor, swapped to blink color when blinking) */
(function () {
  const PAL = {
    k: "#1d1830", w: "#fff4e0", g: "#c9c2d6", d: "#7a7391", D: "#463f5c",
    r: "#e5484d", R: "#a02a3a", o: "#ff8a3d", y: "#ffd34e", Y: "#c98a1b",
    l: "#8be06a", G: "#3a9e5c", F: "#1f6b4a", c: "#5ee0e0", b: "#4a9dff",
    B: "#2a4fa8", p: "#c56be0", v: "#6b3fa0", P: "#ff8fb1", n: "#c07a4a",
    N: "#7a4630", s: "#f2b48a", m: "#3cc0a0"
  };

  const S = {};

  S.flagbit = { blink: "o", art: [
    "...rrrr.........",
    "...rwwrrr.......",
    "...rrrr.........",
    "...g............",
    "...g............",
    "...g..oooooo....",
    "...g.oooooooo...",
    "...goooooooooo..",
    "...gooweoooweoo.",
    "...sooeeoooeeoo.",
    "...goPoookooPoo.",
    "...gooooooooooo.",
    "...gooooooooooo.",
    "...g.ooooooooo..",
    "...g..oo...oo...",
    "...g............"]};

  S.valvex = { blink: "B", eye: "#5ee0e0", art: [
    "......yyyy......",
    ".....y.yy.y.....",
    ".....yyyyyy.....",
    ".....y.yy.y.....",
    "......yyyy......",
    ".......dd.......",
    "...mmmmmmmmmm...",
    "..mmggggggggmm..",
    "..mmgBBBBBBgmm..",
    "..mmgBeBBeBgmm..",
    "..mmgBBccBBgmm..",
    "..mmggggggggmm..",
    "ddmmmmmmmmmmmmdd",
    "d.mmmmrmmymmmm.d",
    "...DD......DD...",
    "................"]};

  S.questly = { blink: "D", eye: "#fff4e0", art: [
    ".......rr.......",
    "......gggg......",
    ".....gwgggg.....",
    "....gggggggg....",
    "....gDeDDeDg....",
    "....gggggggg....",
    ".....dggggd.....",
    "..bbbb.rrrrrr...",
    ".bbbbbbrrwrrrr..",
    ".bbyybbrrwrrrr..",
    ".bbyybbrrrrrrrs.",
    ".bbbybbrrrrrrr..",
    "..bbbbrrrrrrrr..",
    "...bb.nnnnnnn...",
    ".......gg..gg...",
    "......DDD.DDD..."]};

  S.lenslug = { blink: "c", art: [
    "................",
    "................",
    "..........gggg..",
    ".........gcccwg.",
    ".........gceccg.",
    ".........gccccg.",
    "..........gggg..",
    "...........dp...",
    "..........ppp...",
    ".........ppppp..",
    ".....pppppppppp.",
    "...ppppPpppPppkp",
    "..pppppppppppppp",
    ".ppvvvvvvvvvvvp.",
    "..vvvvvvvvvvvv..",
    "................"]};

  S.debatoad = { blink: "l", art: [
    ".........wwwwww.",
    "........wwkwkwkw",
    ".........wwwwww.",
    "..........w.....",
    "...ll.....ll....",
    "..lwel...lwel...",
    "..llllllllllll..",
    ".llllllllllllll.",
    ".lPkkkkkkkkkkPl.",
    ".llllllllllllll.",
    "..lyyyyyyyyyyl..",
    ".GlyyyyyyyyyylG.",
    ".G.lyyyyyyyyl.G.",
    "...llllllllll...",
    "..GGG......GGG..",
    "................"]};

  S.clubbun = { blink: "w", art: [
    "...ww......ww...",
    "...wP......Pw...",
    "...wP......Pw...",
    "...wPw....wPw...",
    "..bbwwwwwwwwbb..",
    "..bwwwwwwwwwwb..",
    ".bbwweewweewwbb.",
    ".bbwweewweewwbb.",
    "..bwPwwkkwwPwb..",
    "..bwwwwwwwwwwd..",
    "...wwwwwwwwwd...",
    "..cccccccccr....",
    ".ccccwccccccc...",
    ".wcccccccccw....",
    "...ww....ww.....",
    "................"]};

  S.bastile = { blink: "l", art: [
    "................",
    "................",
    "................",
    ".....BBBBB......",
    "...BBbbbbbBB....",
    "..BbbbyyybbbB...",
    "..Bbbby.ybbbB.ll",
    ".BbbbyyyyybbBlel",
    ".BbbbyykyybbBlll",
    ".BbbbyyyyybbBll.",
    "..BbbbbbbbbbB...",
    "..lBBBBBBBBBBl..",
    "..ll.......ll...",
    "................",
    "................",
    "................"]};

  S.critterbyte = { blink: "c", art: [
    "................",
    "................",
    ".dddddddddddddd.",
    ".dryddddddddddd.",
    ".dwwwwwwwwwwwwd.",
    ".dwwwwwlwwwwwwd.",
    ".dwwwwcccwwwwwd.",
    ".dwwwcccccwwwwd.",
    ".dwwcceccecwwwd.",
    ".dwwcPcckcPcwwd.",
    ".dwcccccccccwwd.",
    ".dwcccccccccwwd.",
    ".dddddddddddddd.",
    "................",
    "................",
    "................"]};

  S.dialo = { blink: "y", art: [
    ".......P........",
    ".......d........",
    ".......d........",
    ".....yyyyy......",
    "...yyyyyyyyy....",
    "..yyyeyyyeyyy...",
    "..yyyeyyyeyyy...",
    "..yyyyykyyyyy...",
    ".yyywwwwwwwyyy..",
    ".yywwrwwwbwwyy..",
    ".yywrwwkwwbwyy..",
    ".yywwwwkkwwwyy..",
    "..yyyyyyyyyyy...",
    "...yyyyyyyyy....",
    "....oo...oo.....",
    "................"]};

  S.curatile = { blink: "p", art: [
    "................",
    "....rrrrr.......",
    "...rrrrrrrk.....",
    "....pppppp......",
    "...pppppppp.....",
    "..ppwepppwep....",
    "..pppppppppp....",
    "..ppPppkppPp....",
    "..pppppppppp....",
    "...pppppppYYYYY.",
    "...pppppppYcmbY.",
    "..ppppppppYlmlY.",
    "..ppppppppYYYYY.",
    "...pppppppp.....",
    "....vv..vv......",
    "................"]};

  S.bytefin = { blink: "b", art: [
    "................",
    "......B.........",
    ".....BB.........",
    "....BBB.........",
    "...BbbbbbbbbB...",
    "..BbbbbbbbbbbB..",
    "BBbbcbbbbbbwebb.",
    ".BbbcccbbbbbbbbB",
    "BBbbbbcbbbwkwkwb",
    "..BgggggggggggB.",
    "...Bgggggggggb..",
    "....BB...BB.....",
    "................",
    "................",
    "................",
    "................"]};

  S.orblas = { blink: "b", art: [
    "................",
    ".....bbbbbb.....",
    "...bbllbbbbbb...",
    "..bblllbbbllbb..",
    "..bbllbbbbllbb..",
    ".bbbweblbweblbb.",
    ".bbbeebbbeebbbb.",
    ".bllbbbkkbbbllb.",
    ".blllbbbbbblllb.",
    "..bbllbbbbllbb..",
    "..bbbbbllbbbbb..",
    "...bbbbbbbbbb...",
    ".....bbbbbb.....",
    ".......NN.......",
    ".....NNNNNN.....",
    "................"]};

  S.egg = { blink: "w", art: [
    "................",
    "......wwww......",
    ".....wwwwww.....",
    "....wwwwwwww....",
    "....wwggwwww....",
    "...wwwwwwwwww...",
    "...wwwwwwwggw...",
    "...wkwwkwwkww...",
    "...wwkkwwkkww...",
    "...wwwwwwwwww...",
    "...wwgwwwwwww...",
    "....wwwwwwgw....",
    "....wwwwwwww....",
    ".....wwwwww.....",
    "................",
    "................"]};

  S.player = { blink: "s", art: [
    "................",
    ".....NNNNNN.....",
    "....NNNNNNNN....",
    "...bNNNNNNNNb...",
    "...bNssssssNb...",
    "..bbssessessbb..",
    "..bbssssssssbb..",
    "...bssskksssb...",
    ".....ssssss.....",
    "....mmmmmmmm....",
    "...mmmmwwmmmm...",
    "..mmmmmwwmmmmm..",
    "..smmmmmmmmmms..",
    "...mmmmmmmmmm...",
    "....BB....BB....",
    "....DD....DD...."]};

  /* ---------- menu icons (12x12) ---------- */
  S.i_card = { art: [
    "............",
    "............",
    "bbbbbbbbbbbb",
    "bwwwwwwwwwwb",
    "bwsswdddddwb",
    "bwsswwwwwwwb",
    "bwmmwdddwwwb",
    "bwmmwwwwwwwb",
    "bwwwwddddwwb",
    "bbbbbbbbbbbb",
    "............",
    "............"]};
  S.i_dex = { art: [
    "............",
    ".vvvvvvvvvv.",
    ".vccvvvvvvv.",
    ".vccvvyvyvv.",
    ".vvvvvvvvvv.",
    ".DDDDDDDDDD.",
    ".vggggggggv.",
    ".vgBBBBBBgv.",
    ".vgBcBBBBgv.",
    ".vggggggggv.",
    ".vvvvvvvvvv.",
    "............"]};
  S.i_cam = { art: [
    "............",
    "...DDD......",
    ".DDDDDDDDDD.",
    ".DggDDDDgyD.",
    ".DgDDbbDDgD.",
    ".DDDbccbDDD.",
    ".DDDbcwbDDD.",
    ".DgDDbbDDgD.",
    ".DggDDDDggD.",
    ".DDDDDDDDDD.",
    "............",
    "............"]};
  S.i_quest = { art: [
    "............",
    "..wwwwwwww..",
    "..wddddwww..",
    "..wwwwwwww..",
    "..wddddddw..",
    "..wwwwwwww..",
    "..wwwwwwwl..",
    "..wwwwwwlw..",
    "..wlwwwlww..",
    "..wwlwlwww..",
    "..wwwlwwww..",
    "............"]};
  S.i_badge = { art: [
    "...rr..bb...",
    "....rrbb....",
    ".....rb.....",
    "....yyyy....",
    "...yyyyyy...",
    "..yywyyyyy..",
    "..ywyyyyYy..",
    "..yyyyyyYy..",
    "...yyyyYy...",
    "....yYYY....",
    "............",
    "............"]};
  S.i_bag = { art: [
    "............",
    "....nnnn....",
    "...n,,,,n...",
    "..oooooooo..",
    ".oooooooooo.",
    ".oyyyyyyyyo.",
    ".ooookkoooo.",
    ".oooooooooo.",
    ".oooooooooo.",
    ".nnnnnnnnnn.",
    "............",
    "............"]};
  S.i_mail = { art: [
    "............",
    "............",
    "wwwwwwwwwwww",
    "wgwwwwwwwwgw",
    "wwgwwwwwwgww",
    "wwwgwwwwgwww",
    "wwwwgrrgwwww",
    "wwwwwrrwwwww",
    "wwwwwwwwwwww",
    "wwwwwwwwwwww",
    "............",
    "............"]};
  S.i_opt = { art: [
    "............",
    ".....dd.....",
    "..d.dddd.d..",
    "...dddddd...",
    "..dddggddd..",
    ".dddg,,gddd.",
    ".dddg,,gddd.",
    "..dddggddd..",
    "...dddddd...",
    "..d.dddd.d..",
    ".....dd.....",
    "............"]};

  /* ---------- bag items (8x8) ---------- */
  S.chip = { art: [".d.dd.d.","dDDDDDDd",".DgggcD.","dDgDDgDd",".DgDDgD.","dDggggDd",".DDDDDD.",".d.dd.d."]};
  S.key = { art: [".yyy....","yy.yy...","yy.yy...",".yyy....","..y.....","..yyy...","..y.....","..yy...."]};
  S.book = { art: ["bbbbbbbb","bwwwwwwb","bwddddwb","bwwwwwwb","bwddddwb","bwwwwwwb","bbbbbbbb","BBBBBBBB"]};
  S.talk = { art: [".wwwwww.","wwwwwwww","wkwkwkww","wwwwwwww",".wwwwww.","..ww....",".w......","........"]};
  S.term = { art: ["dddddddd","dkkkkkkd","dlkkkkkd","dklkkkkd","dlkkkkkd","dkkkllkd","dkkkkkkd","dddddddd"]};

  /* ---------- badges: one base shape, recolored, plus an emblem ---------- */
  const BADGE_BASE = [
    "...aaaaaa...",
    "..ahhaaaaa..",
    ".ahaaaaaaax.",
    "ahaaaaaaaaax",
    "aaaaaaaaaaax",
    "aaaaaaaaaaax",
    "aaaaaaaaaaax",
    "aaaaaaaaaaax",
    "xaaaaaaaaaxx",
    ".xaaaaaaaxx.",
    "..xxaaaxxx..",
    "...xxxxxx..."];
  const EMBLEMS = {
    drone:  ["ee..ee","ee..ee","..ee..","..ee..","ee..ee","ee..ee"],
    shield: ["eeeeee","ee..ee","ee..ee",".e..e.",".eeee.","..ee.."],
    flag:   ["eeee..","eeeee.","eeee..","e.....","e.....","e....."],
    board:  ["eeeeee","e.e..e","e..e.e","e.e..e","eeeeee",".e..e."],
    news:   ["eeeeee","e....e","e.ee.e","e....e","e.ee.e","eeeeee"],
    mic:    ["..ee..","..ee..",".eeee.","..ee..","...e..","..eee."],
    people: [".e..e.","eeeeee",".e..e.","eeeeee","e.ee.e","......"],
    scales: ["..ee..","eeeeee","e.ee.e","e.ee.e","..ee..",".eeee."],
    trophy: ["eeeeee","eeeeee",".eeee.","..ee..",".eeee.",".eeee."],
    star:   ["..ee..","..ee..","eeeeee",".eeee.",".e..e.","e....e"],
    code:   ["......",".e..e.","e....e",".e..e.","......","......"],
    key:    [".ee...","e..e..","e..eee","e..e.e",".ee...","......"],
    term:   ["eeeeee","e....e","ee...e","e.e..e","ee.eee","eeeeee"],
    cap:    ["......","..ee..","eeeeee",".eeee.",".eeeee",".....e"],
    check:  ["......",".....e","....ee","e..ee.","eeee..",".ee..."]
  };
  const BADGE_COLORS = {
    gold:   ["#ffd34e", "#fff1a8", "#c98a1b", "#7a4630"],
    blue:   ["#4a9dff", "#a8d4ff", "#2a4fa8", "#fff4e0"],
    red:    ["#e5484d", "#ff9fa2", "#a02a3a", "#fff4e0"],
    mint:   ["#3cc0a0", "#a8f0dc", "#1f6b4a", "#fff4e0"],
    silver: ["#c9c2d6", "#ffffff", "#7a7391", "#463f5c"],
    purple: ["#c56be0", "#ecbdf7", "#6b3fa0", "#fff4e0"],
    orange: ["#ff8a3d", "#ffc9a0", "#b0521a", "#fff4e0"],
    rose:   ["#ff8fb1", "#ffd0de", "#b04a6c", "#fff4e0"]
  };

  /* ---------- big pixel letters for the boot logo ---------- */
  S.logo = { art: [
    "yy....yyyyy.yyyy..",
    "yy....yy....yy.yy.",
    "yy....yy....yy..yy",
    "yy....yyyy..yy..yy",
    "yy....yy....yy..yy",
    "yy....yy....yy.yy.",
    "yyyyy.yyyyy.yyyy.."
  ]};

  /* ---------- renderer ---------- */
  const cache = new Map();

  function paint(grid, colorOf, outline = true) {
    const h = grid.length, w = grid[0].length;
    const pad = outline ? 1 : 0;
    const cv = document.createElement("canvas");
    cv.width = w + pad * 2; cv.height = h + pad * 2;
    const cx = cv.getContext("2d");
    const filled = (x, y) => {
      if (y < 0 || y >= h || x < 0 || x >= w) return false;
      const ch = grid[y][x];
      return ch !== "." && ch !== ",";
    };
    for (let y = 0; y < h; y++) {
      if (grid[y].length !== w) console.warn("sprite row width mismatch", y, grid[y]);
      for (let x = 0; x < w; x++) {
        const ch = grid[y][x];
        if (filled(x, y)) {
          cx.fillStyle = colorOf(ch);
          cx.fillRect(x + pad, y + pad, 1, 1);
        }
      }
    }
    if (outline) {
      cx.fillStyle = PAL.k;
      for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
        const inside = y >= 0 && y < h && x >= 0 && x < w;
        const ch = inside ? grid[y][x] : ".";
        if (ch !== ".") continue;
        if (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)) {
          cx.fillRect(x + pad, y + pad, 1, 1);
        }
      }
    }
    return cv.toDataURL();
  }

  function sprite(name, opts = {}) {
    const key = name + "|" + (opts.blink ? 1 : 0) + "|" + (opts.silhouette ? 1 : 0);
    if (cache.has(key)) return cache.get(key);
    const def = S[name];
    if (!def) throw new Error("no sprite " + name);
    const eye = def.eye || PAL.k;
    const url = paint(def.art, (ch) => {
      if (opts.silhouette) return PAL.D;
      if (ch === "e") return opts.blink ? PAL[def.blink] : eye;
      return PAL[ch] || "#f0f";
    }, def.outline !== false);
    const out = { url, w: def.art[0].length + 2, h: def.art.length + 2 };
    cache.set(key, out);
    return out;
  }

  function badge(emblem, color) {
    const key = "badge|" + emblem + "|" + color;
    if (cache.has(key)) return cache.get(key);
    const grid = BADGE_BASE.map((r) => r.split(""));
    const em = EMBLEMS[emblem];
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
      if (em[y][x] === "e") grid[y + 3][x + 3] = "e";
    }
    const [a, h, x, e] = BADGE_COLORS[color];
    const url = paint(grid.map((r) => r.join("")), (ch) => ({ a, h, x, e }[ch]));
    const out = { url, w: 14, h: 14 };
    cache.set(key, out);
    return out;
  }

  /* <img> helper: scale is integer pixels-per-pixel */
  function img(name, scale = 1, opts = {}) {
    const s = opts.badge ? badge(opts.badge[0], opts.badge[1]) : sprite(name, opts);
    const el = document.createElement("img");
    el.src = s.url; el.alt = "";
    el.width = s.w * scale; el.height = s.h * scale;
    el.className = "px " + (opts.cls || "");
    el.draggable = false;
    return el;
  }

  window.PX = { PAL, sprite, badge, img, has: (n) => !!S[n] };
})();
