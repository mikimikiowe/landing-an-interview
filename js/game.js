(() => {
  "use strict";

  /* ---------- Geometry (map units) ---------- */
  const VIEW = { x: 40, y: 40, w: 1360, h: 900 };   // matches the viewBox of the inline map
  const HI_SCORE = 10000;
  const PELLET_SPACING = 27;
  const END_CLEARANCE = 24;
  const ARRIVE_RADIUS = 20;
  const DRAG_WINDOW = 100;   // how far along the path one drag event may move her
  const WALK_SPEED = 400;

  const DIAMONDS = [[219, 692], [628, 652], [928, 303], [1239, 452], [999, 652]];

  // Corridors the pellets sit on (from the brief).
  const SEGMENTS = [
    [[175, 880], [175, 700], [198, 700]],
    [[198, 700], [608, 700], [608, 660]],
    [[608, 660], [608, 355], [908, 355], [908, 310]],
    [[908, 310], [950, 310], [950, 460], [1218, 460]],
    [[1218, 460], [1218, 720], [978, 720], [978, 660]],
  ];

  // What she actually walks: same corridors, but she parks just left of each
  // diamond so her token never covers it.
  const WALKS = [
    [[175, 880], [175, 700], [139, 700]],
    [[139, 700], [608, 700], [608, 660], [548, 660]],
    [[548, 660], [608, 660], [608, 355], [908, 355], [908, 310], [848, 310]],
    [[848, 310], [950, 310], [950, 460], [1159, 460]],
    [[1159, 460], [1218, 460], [1218, 720], [978, 720], [978, 660], [919, 660]],
  ];

  const LABELS = SEGMENTS.map((seg, i) => ({
    x: seg[seg.length - 1][0],
    y: DIAMONDS[i][1] + 53,
  }));

  /* ---------- Icons ---------- */
  const ICON_PATHS = {
    SEE: '<path d="M2 10C4 6 7 4.500 10 4.500S16 6 18 10C16 14 13 15.500 10 15.500S4 14 2 10Z"/><circle cx="10" cy="10" r="2.500"/>',
    HEAR: '<path d="M3 7.500H6L10 4V16L6 12.500H3Z"/><path d="M13 7.500Q14.500 10 13 12.500M15.500 5Q18.500 10 15.500 15"/>',
    FEEL: '<path d="M10 16.500L3.500 10Q1.500 7.500 3.500 5Q7 2.500 10 6.500Q13 2.500 16.500 5Q18.500 7.500 16.500 10Z"/>',
    THINK: '<path d="M7.500 13.500C7.500 11.500 5 10.500 5 7.500A5 5 0 0 1 15 7.500C15 10.500 12.500 11.500 12.500 13.500ZM7.500 16H12.500M8.500 18.200H11.500"/>',
    POSE: '<path d="M2.500 6.500H6L7.500 4H12.500L14 6.500H17.500V16H2.500Z"/><circle cx="10" cy="11" r="3"/>',
    TASTE: '<path d="M5 2V7Q5 9 7 9T9 7V2M7 2V18M15 18V2Q12 4 12 8V11H15"/>',
    SMELL: '<path d="M6 17Q3.500 14 6 11T6 5M10 17Q7.500 14 10 11T10 5M14 17Q11.500 14 14 11T14 5"/>',
  };
  const icon = (sense) =>
    `<svg class="icon" viewBox="0 0 20 20" aria-hidden="true">${ICON_PATHS[sense] || ""}</svg>`;

  /* ---------- Path maths ---------- */
  function makePath(points) {
    const legs = [];
    let length = 0;
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1];
      const [bx, by] = points[i];
      const len = Math.hypot(bx - ax, by - ay);
      legs.push({ ax, ay, bx, by, len, start: length });
      length += len;
    }
    return { legs, length };
  }

  function pointAt(path, s) {
    const leg = path.legs.find((l) => s <= l.start + l.len) || path.legs[path.legs.length - 1];
    const t = Math.min(1, Math.max(0, (s - leg.start) / leg.len));
    return [leg.ax + (leg.bx - leg.ax) * t, leg.ay + (leg.by - leg.ay) * t];
  }

  // Closest distance-along-path to (x, y), only looking between lo and hi.
  function closest(path, x, y, lo = 0, hi = path.length) {
    let best = { s: lo, d: Infinity };
    for (const l of path.legs) {
      const from = Math.max(l.start, lo);
      const to = Math.min(l.start + l.len, hi);
      if (from > to) continue;
      const ux = (l.bx - l.ax) / l.len;
      const uy = (l.by - l.ay) / l.len;
      let s = l.start + (x - l.ax) * ux + (y - l.ay) * uy;
      s = Math.min(to, Math.max(from, s));
      const px = l.ax + ux * (s - l.start);
      const py = l.ay + uy * (s - l.start);
      const d = Math.hypot(x - px, y - py);
      if (d < best.d) best = { s, d };
    }
    return best.s;
  }

  const paths = WALKS.map(makePath);

  // Reaching the diamond counts as arriving, even though she then parks beside it.
  const ARRIVE_AT = paths.map((path, i) => {
    const [x, y] = SEGMENTS[i][SEGMENTS[i].length - 1];
    return closest(path, x, y) - ARRIVE_RADIUS;
  });

  /* ---------- DOM ---------- */
  const $ = (sel) => document.querySelector(sel);
  const overlay = $("#overlay");
  const stageEl = $("#stage");
  const player = $("#player");
  const bubble = $("#bubble");
  const dialog = $("#clear");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const place = (el, x, y) => {
    el.style.left = `${((x - VIEW.x) / VIEW.w) * 100}%`;
    el.style.top = `${((y - VIEW.y) / VIEW.h) * 100}%`;
    return el;
  };
  const make = (tag, className, parent = overlay) => {
    const el = document.createElement(tag);
    el.className = className;
    parent.appendChild(el);
    return el;
  };

  /* ---------- Pellets ---------- */
  function underLabel(x, y, i) {
    const l = LABELS[i];
    const half = STATIONS[i].label.length * 6 + 6;
    return Math.abs(x - l.x) < half && Math.abs(y - l.y) < 14;
  }

  const pellets = SEGMENTS.map((points, segIndex) => {
    const spec = makePath(points);
    const found = [];
    spec.legs.forEach((leg) => {
      const count = Math.max(1, Math.round(leg.len / PELLET_SPACING));
      for (let k = 0; k <= count; k++) {
        const s = leg.start + (leg.len * k) / count;
        if (s < END_CLEARANCE || s > spec.length - END_CLEARANCE) continue;
        const [x, y] = pointAt(spec, s);
        if (found.some((p) => Math.hypot(p.x - x, p.y - y) < 12)) continue;
        if (DIAMONDS.some(([dx, dy]) => Math.hypot(dx - x, dy - y) < 32)) continue;
        if (STATIONS.some((_, i) => underLabel(x, y, i))) continue;
        found.push({ x, y });
      }
    });
    return found.map(({ x, y }) => {
      // Points past the parking spot are collected on arrival.
      const s = closest(paths[segIndex], x, y);
      const el = place(make("span", "pellet"), x, y);
      return { s, el, eaten: false };
    });
  });

  /* ---------- Stations ---------- */
  const labelEls = [];
  const stationEls = STATIONS.map((st, i) => {
    const [x, y] = DIAMONDS[i];
    const num = place(make("span", "st-num"), x - 34, y - 26);
    const label = place(make("span", "st-label"), LABELS[i].x, LABELS[i].y);
    label.textContent = st.label;
    labelEls.push(label);
    const btn = place(make("button", "diamond"), x, y);
    btn.type = "button";
    btn.style.setProperty("--c", st.color);
    num.style.setProperty("--c", st.color);
    btn.appendChild(document.createElement("span"));
    btn.addEventListener("click", () => {
      if (state.cleared.has(i + 1) || (state.atStation && state.stage === i)) openDialog(i);
      else if (state.stage === i) moveTo(paths[i].length);   // jumps her there, which opens the card
      else {
        btn.classList.remove("shake");
        void btn.offsetWidth;
        btn.classList.add("shake");
      }
    });
    return { btn, num };
  });

  // Keep the player and bubble above everything else.
  overlay.append(player, bubble);

  /* ---------- Face ---------- */
  const face = new Image();
  face.alt = "";
  face.draggable = false;
  face.onload = () => {
    document.querySelectorAll(".face").forEach((el) => {
      el.textContent = "";
      el.appendChild(face.cloneNode());
    });
  };
  face.src = PLAYER_FACE;

  /* ---------- State ---------- */
  let state;
  let walking = null;
  let drag = null;

  function freshState() {
    // stage = index of the station she is heading to (0-4)
    return { stage: 0, s: 0, cleared: new Set(), score: 0, senses: {}, atStation: false, done: false };
  }

  function announce(text) {
    $("#live").textContent = text;
  }

  function position() {
    if (state.done) return WALKS[4][WALKS[4].length - 1];
    return pointAt(paths[state.stage], state.s);
  }

  function renderHud() {
    const score = String(state.score).padStart(6, "0");
    $("#score").textContent = score;
    $("#hiscore").textContent = String(HI_SCORE).padStart(6, "0");
    $("#stagenum").textContent = `${Math.min(state.stage + 1, 5)}/5`;
    for (const sense of ["SEE", "HEAR", "THINK"]) {
      $(`#count-${sense}`).textContent = `x${state.senses[sense] || 0}`;
    }
  }

  function renderStations() {
    stationEls.forEach(({ btn, num }, i) => {
      const cleared = state.cleared.has(i + 1);
      const current = !cleared && i === state.stage;
      btn.classList.toggle("cleared", cleared);
      btn.classList.toggle("target", current);
      btn.setAttribute("aria-label",
        `Stage ${i + 1}, ${STATIONS[i].name}, ${cleared ? "cleared" : current ? "current" : "locked"}`);
      num.textContent = cleared ? "" : String(i + 1);
      num.classList.toggle("cleared", cleared);
    });
  }

  function renderPlayer(follow = true) {
    const [x, y] = position();
    place(player, x, y);

    bubble.textContent = state.atStation
      ? "CLICK THE ◆ TO ENTER"
      : `DRAG ME TO STAGE ${state.stage + 1} ▶`;
    bubble.hidden = state.done;
    place(bubble, x, y - 68);
    // keep the bubble inside the map
    const width = overlay.clientWidth;
    if (width) {
      const half = bubble.offsetWidth / 2 + 4;
      const px = ((x - VIEW.x) / VIEW.w) * width;
      bubble.style.left = `${Math.min(width - half, Math.max(half, px))}px`;
    }
    hideNameOverLabels();
    if (follow) followPlayer(x);
  }

  // Her name tag gives way to the station labels instead of printing over them.
  function hideNameOverLabels() {
    const who = player.querySelector(".who");
    const a = who.getBoundingClientRect();
    who.classList.toggle("covered", labelEls.some((label) => {
      const b = label.getBoundingClientRect();
      return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    }));
  }

  // Phones: the map is wider than the screen, so keep her in view.
  function followPlayer(x) {
    if (stageEl.scrollWidth <= stageEl.clientWidth || drag) return;
    const px = ((x - VIEW.x) / VIEW.w) * overlay.clientWidth;
    stageEl.scrollLeft = px - stageEl.clientWidth / 2;
  }

  function eatUpTo(segIndex, s) {
    for (const p of pellets[segIndex]) {
      if (!p.eaten && p.s <= s + 1) {
        p.eaten = true;
        p.el.classList.add("eaten");
        state.score += 10;
      }
    }
  }

  function moveTo(s, follow = true) {
    if (state.atStation || state.done) return;
    const path = paths[state.stage];
    state.s = Math.min(path.length, Math.max(0, s));
    const arrived = state.s >= ARRIVE_AT[state.stage];
    if (arrived) state.s = path.length;
    eatUpTo(state.stage, state.s);
    if (arrived) {
      state.atStation = true;
      walking = null;
      // A drag stays open until she is let go; endDrag then opens the card.
      if (drag) player.classList.remove("dragging");
      renderStations();
      announce(`Arrived at stage ${state.stage + 1}. Score ${state.score}. Open the diamond to enter.`);
    }
    renderHud();
    renderPlayer(follow);
    if (arrived && document.activeElement === player) {
      stationEls[state.stage].btn.focus({ preventScroll: true });
    }
    // Walked there on her own (click or keys): open the card straight away.
    if (arrived && !drag) openDialog(state.stage);
  }

  /* ---------- Walking ---------- */
  function walk() {
    if (walking || drag || state.atStation || state.done || dialog.open) return;
    if (reducedMotion.matches) { moveTo(paths[state.stage].length); return; }
    const token = (walking = {});
    let last = performance.now();
    const step = (now) => {
      if (walking !== token) return;
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      moveTo(state.s + WALK_SPEED * dt);
      if (walking === token) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- Dragging ---------- */
  function toMap(e) {
    const r = overlay.getBoundingClientRect();
    return [
      VIEW.x + ((e.clientX - r.left) / r.width) * VIEW.w,
      VIEW.y + ((e.clientY - r.top) / r.height) * VIEW.h,
    ];
  }

  let suppressClick = false;

  player.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    suppressClick = false;
    if (state.atStation || state.done) return;
    walking = null;
    const [mx, my] = toMap(e);
    const [x, y] = position();
    drag = { id: e.pointerId, dx: mx - x, dy: my - y, sx: e.clientX, sy: e.clientY, moved: false };
    player.setPointerCapture(e.pointerId);
  });

  player.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id || state.atStation) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
    drag.moved = true;
    suppressClick = true;
    player.classList.add("dragging");
    const [mx, my] = toMap(e);
    moveTo(closest(paths[state.stage], mx - drag.dx, my - drag.dy,
      state.s - DRAG_WINDOW, state.s + DRAG_WINDOW), false);

    // phones: scroll the map when dragging near a screen edge
    const r = stageEl.getBoundingClientRect();
    if (e.clientX > r.right - 48) stageEl.scrollLeft += 10;
    else if (e.clientX < r.left + 48) stageEl.scrollLeft -= 10;
  });

  const endDrag = () => {
    drag = null;
    player.classList.remove("dragging");
  };
  player.addEventListener("pointerup", (e) => {
    const arrived = drag && e.pointerId === drag.id && state.atStation;
    endDrag();
    // Wait a tick so the release can't also click something inside the card.
    if (arrived) setTimeout(() => { if (!dialog.open) openDialog(state.stage); });
  });
  player.addEventListener("pointercancel", endDrag);

  player.addEventListener("click", (e) => {
    if (suppressClick && e.detail !== 0) { suppressClick = false; return; }
    if (state.atStation && !state.done) openDialog(state.stage);
    else walk();
  });

  /* ---------- Stage clear dialog ---------- */
  let shown = 0;   // station the card is showing

  // Sound from the event, only while a card is open.
  const ambience = new Audio();
  ambience.loop = true;
  ambience.preload = "auto";
  function playAmbience(src) {
    if (!src) return;
    ambience.src = src;
    ambience.currentTime = 0;
    ambience.play().catch(() => {});   // blocked until the visitor has interacted
  }
  dialog.addEventListener("close", () => ambience.pause());

  function openDialog(i) {
    shown = i;
    const st = STATIONS[i];
    dialog.style.setProperty("--c", st.color);
    $("#d-kicker").textContent = `STAGE 0${st.id} CLEAR!`;
    $("#d-name").textContent = st.name;
    $("#d-quote").textContent = `MIKAELA: "${st.quote}"`;

    const frame = $("#d-photo");
    frame.textContent = "";
    // The card is sized from the photo's shape, so it is never cropped.
    dialog.style.setProperty("--ar", 4 / 3);
    const img = new Image();
    img.onload = () => dialog.style.setProperty("--ar", img.naturalWidth / img.naturalHeight);
    img.alt = st.photoAlt || st.name;
    img.onerror = () => {
      const box = document.createElement("span");
      box.textContent = st.placeholder || "[ INSERT PHOTO ]";
      frame.replaceChildren(box);
    };
    img.src = st.photo;
    frame.appendChild(img);

    $("#d-items").innerHTML = st.items.map((it) => `
      <li>
        ${icon(it.sense)}
        <span class="sense">${it.sense}</span>
        <span class="desc">${it.text}</span>
        <span class="bar" role="img" aria-label="${it.rating} out of 5">${
          [1, 2, 3, 4, 5].map((n) => `<i class="${n <= it.rating ? "on" : ""}"></i>`).join("")
        }</span>
        <span class="pts">+${it.pts}</span>
      </li>`).join("");

    $("#d-continue").innerHTML = `${i === STATIONS.length - 1 ? "FINISH" : "CONTINUE"}<i class="arr" aria-hidden="true"></i>`;
    dialog.showModal();
    playAmbience(st.audio);
    dialog.scrollTop = 0;
    $("#d-scroll").scrollTop = 0;
    $("#d-kicker").focus();
  }

  $("#d-map").addEventListener("click", () => dialog.close());

  $("#d-continue").addEventListener("click", () => {
    const st = STATIONS[state.stage];
    if (!dialog.open) return;
    // Revisiting a cleared stage: just close, nothing to score again.
    if (state.cleared.has(shown + 1)) { dialog.close(); return; }
    state.cleared.add(st.id);
    for (const it of st.items) {
      state.score += it.pts;
      state.senses[it.sense] = (state.senses[it.sense] || 0) + 1;
    }
    dialog.close();

    if (state.stage === STATIONS.length - 1) {
      state.done = true;
      renderHud();
      showEnding();
      return;
    }
    state.stage += 1;
    state.s = 0;
    state.atStation = false;
    renderHud();
    renderStations();
    renderPlayer();
    player.focus({ preventScroll: true });
    announce(`Stage ${st.id} cleared. Score ${state.score}. Next, stage ${st.id + 1}.`);
  });

  /* ---------- Screens ---------- */
  function setScreen(name) {
    document.body.dataset.screen = name;
    $("#game").inert = name !== "game";
  }

  function reset() {
    walking = null;
    drag = null;
    state = freshState();
    pellets.flat().forEach((p) => { p.eaten = false; p.el.classList.remove("eaten"); });
    stageEl.scrollLeft = 0;
  }

  function showTitle() {
    reset();
    setScreen("title");
    $("#start").focus({ preventScroll: true });
  }

  function startGame() {
    reset();
    setScreen("game");
    renderHud();
    renderStations();
    renderPlayer();
    player.focus({ preventScroll: true });
    announce("Stage 1 of 5. Press space or an arrow key to walk, or drag Mikaela along the dots.");
  }

  function showEnding() {
    $("#final").textContent = String(state.score).padStart(6, "0");
    const order = ["SEE", "HEAR", "THINK", "FEEL", "TASTE", "SMELL", "POSE"];
    $("#tally").innerHTML = order.filter((s) => state.senses[s]).map((sense) => {
      const chips = STATIONS
        .flatMap((st) => st.items.filter((it) => it.sense === sense).map(() => st.color))
        .map((c) => `<i style="background:${c}"></i>`).join("");
      return `<li>${icon(sense)}<span class="sense">${sense}</span>
        <span class="count">x${state.senses[sense]}</span><span class="chips" aria-hidden="true">${chips}</span></li>`;
    }).join("");
    setScreen("ending");
    $("#ending-title").focus({ preventScroll: true });
    announce(`You got the interview! Final score ${state.score}.`);
  }

  $("#start").addEventListener("click", startGame);
  $("#again").addEventListener("click", showTitle);

  document.addEventListener("keydown", (e) => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || dialog.open) return;
    const screen = document.body.dataset.screen;
    const onButton = e.target instanceof HTMLButtonElement;
    if (screen === "title" && !onButton && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      startGame();
    } else if (screen === "game") {
      // Space on a focused button already clicks it.
      if (e.key.startsWith("Arrow") || (e.key === " " && !onButton)) {
        e.preventDefault();
        walk();
      }
    }
  });

  window.addEventListener("resize", () => {
    if (document.body.dataset.screen === "game") renderPlayer();
  });
  document.fonts?.ready.then(() => {
    if (document.body.dataset.screen === "game") renderPlayer();
  });

  document.querySelectorAll("[data-icon]").forEach((el) => {
    el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon));
  });

  state = freshState();
  setScreen("title");
})();
