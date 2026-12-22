/**
 * 🌸 Quillnest Settings & Meadow Dashboard Controller
 * Bridges QuillnestCore UI with chrome.storage.local persistence
 */

(() => {
  'use strict';

  const QC = globalThis.QuillnestCore;
  if (!QC) {
    console.error('QuillnestCore failed to load.');
    return;
  }

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  const C = QC.HIGHLIGHT_COLORS;
  const CN = QC.COLOR_NAMES;
  const SN = QC.SAMPLE_SNIPPETS;

  const colorMap = { yellow: 0, green: 1, blue: 2, pink: 3, purple: 4, orange: 5 };

  /* 🌸 Mathematical Petal Path Generator PD(k, cx, cy, E, o) */
  const PD = (k, cx, cy, E, o) => {
    const sn = Math.sin(Math.PI / k) * (o || 1.07);
    const d = E / (1 + sn);
    const r = d * sn;
    const t = Math.min(6, (d - r) * 0.6);
    const L = d - t;
    const a = Math.asin(r / L);
    const tl = Math.sqrt(L * L - r * r);
    const f = (v) => v.toFixed(2);
    const ox = tl * Math.sin(a);
    const oy = tl * Math.cos(a);
    return 'M' + f(cx) + ' ' + f(cy - t) + 'L' + f(cx - ox) + ' ' + f(cy - t - oy) + 'A' + f(r) + ' ' + f(r) + ' 0 1 1 ' + f(cx + ox) + ' ' + f(cy - t - oy) + 'Z';
  };

  let fc = null;
  function applyFc() {
    $$('.pt').forEach((p) => {
      p.style.opacity = (fc == null || p.dataset.c == fc) ? '' : '.12';
    });
  }

  // State
  let B = [...QC.DEFAULT_BEDS];
  let S = QC.SEED_PAGES.map((p) => [...p]); // [domain, title, highlightsArray, textNotes, imageNotes, bedIndex, url]
  let J = [];
  let curFlowerIndex = 0;
  let activeSky = 'dusk';

  const nest = $('#nest');
  const b = $('#b');
  const fl = $('#fl');
  const tip = $('#tip');
  const orb = $('#orb');
  const stars = $('#stars');
  const motes = $('#motes');

  /* 🌙 Celestial Moonslot Orb Alignment */
  function placeOrb() {
    const slot = document.querySelector('.view:not([hidden]) .moonslot');
    if (!slot || !orb) return;
    const r = slot.getBoundingClientRect();
    if (r.width > 0 && r.bottom > 60 && r.top < window.innerHeight) {
      orb.style.left = (r.left + r.width / 2 - 46) + 'px';
      orb.style.top = (r.top + Math.min(r.height, 150) / 2 - 46) + 'px';
      orb.style.opacity = '1';
    } else if (r.width > 0) {
      orb.style.opacity = '0';
    }
  }

  // --- 1. Bubble & Radial Petal Setup ---
  const P = 44;
  const M = 8;
  const N = 7;
  const T = QC.PETAL_TOOLS;
  const deg = Math.PI / 180;

  let open = false;
  let edge = 'right';
  let along = window.innerHeight * 0.5;
  let drag = null;
  let pos = null;
  let lay = null;

  // Undo stack & Meadow eraser state
  const undoStack = [];
  let meadowEraseMode = false;

  const ps = T.map((tool, i) => {
    const btn = document.createElement('button');
    btn.className = 'petal';
    btn.setAttribute('aria-label', tool.name);
    btn.style.setProperty('--i', i);
    btn.innerHTML = `<span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${tool.icon}</svg></span>`;
    btn.onpointerenter = btn.onfocus = () => showTip(btn, tool.name);
    btn.onpointerleave = btn.onblur = () => tip.classList.remove('show');
    btn.onclick = () => {
      triggerToolAction(i);
    };
    fl.appendChild(btn);
    return btn;
  });

  // 🎨 6 Vibrant Color Petals in 90 Degrees
  const colorKeys = QC.COLOR_KEYS || ['yellow', 'green', 'blue', 'pink', 'purple', 'orange'];
  const colorValues = QC.HIGHLIGHT_COLORS || ['#ffe066', '#b7efc5', '#b8dcff', '#ffc2d1', '#d8b4fe', '#fed7aa'];
  const colorNames = QC.COLOR_NAMES || ['Yellow', 'Green', 'Blue', 'Pink', 'Purple', 'Orange'];

  const brightPetalTheme = {
    yellow: { base: '#ffd600', bright: '#fff59d', glow: 'rgba(255, 214, 0, 0.65)', dark: '#f59e0b' },
    green: { base: '#10b981', bright: '#6ee7b7', glow: 'rgba(16, 185, 129, 0.65)', dark: '#059669' },
    blue: { base: '#0ea5e9', bright: '#7dd3fc', glow: 'rgba(14, 165, 233, 0.65)', dark: '#0284c7' },
    pink: { base: '#f43f5e', bright: '#fda4af', glow: 'rgba(244, 63, 94, 0.65)', dark: '#e11d48' },
    purple: { base: '#8b5cf6', bright: '#c4b5fd', glow: 'rgba(139, 92, 246, 0.65)', dark: '#7c3aed' },
    orange: { base: '#f97316', bright: '#fdba74', glow: 'rgba(249, 115, 22, 0.65)', dark: '#ea580c' }
  };

  let activeColorIndex = 0;

  const cps = colorKeys.map((cKey, i) => {
    const btn = document.createElement('button');
    btn.className = 'petal color-petal' + (i === 0 ? ' on' : '');
    btn.setAttribute('aria-label', `${colorNames[i]} highlight`);
    btn.style.setProperty('--ci', i);
    const theme = brightPetalTheme[cKey] || { base: colorValues[i], bright: '#ffffff', glow: 'rgba(0,0,0,0.2)', dark: colorValues[i] };
    btn.style.setProperty('--pc', theme.base);
    btn.style.setProperty('--pc-bright', theme.bright);
    btn.style.setProperty('--pc-glow', theme.glow);
    btn.style.setProperty('--pc-dark', theme.dark);
    btn.innerHTML = `<span class="dot-core"></span>`;
    btn.onpointerenter = btn.onfocus = () => showTip(btn, `${colorNames[i]} highlight`);
    btn.onpointerleave = btn.onblur = () => tip.classList.remove('show');
    btn.onclick = (e) => {
      e.stopPropagation();
      activeColorIndex = i;
      updateColorPetals();
      persistSettings({ defaultColor: cKey });
      toast(`Selected: ${colorNames[i]}`);
    };
    fl.appendChild(btn);
    return btn;
  });

  // 🌿 Connecting Lines & Petal Branches for Undo (Undo/Redo) and Image (Upload/Snap)
  const branchSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  branchSvg.setAttribute('class', 'petal-branch-svg');
  branchSvg.setAttribute('viewBox', '-500 -500 1000 1000');
  branchSvg.innerHTML = `
    <g class="branch-group undo-branch" id="undo-branch">
      <path class="branch-line undo-line-1" d="" />
      <path class="branch-line undo-line-2" d="" />
      <circle class="branch-dot undo-dot-1" cx="0" cy="0" r="3.2" />
      <circle class="branch-dot undo-dot-2" cx="0" cy="0" r="3.2" />
    </g>
    <g class="branch-group img-branch" id="img-branch">
      <path class="branch-line img-line-1" d="" />
      <path class="branch-line img-line-2" d="" />
      <circle class="branch-dot img-dot-1" cx="0" cy="0" r="3.2" />
      <circle class="branch-dot img-dot-2" cx="0" cy="0" r="3.2" />
    </g>
  `;
  fl.appendChild(branchSvg);

  const undoBranchGroup = branchSvg.querySelector('.undo-branch');
  const undoLine1 = branchSvg.querySelector('.undo-line-1');
  const undoLine2 = branchSvg.querySelector('.undo-line-2');
  const undoDot1 = branchSvg.querySelector('.undo-dot-1');
  const undoDot2 = branchSvg.querySelector('.undo-dot-2');

  const imgBranchGroup = branchSvg.querySelector('.img-branch');
  const imgLine1 = branchSvg.querySelector('.img-line-1');
  const imgLine2 = branchSvg.querySelector('.img-line-2');
  const imgDot1 = branchSvg.querySelector('.img-dot-1');
  const imgDot2 = branchSvg.querySelector('.img-dot-2');

  function createSubPetal(className, label, iconSvg, onClick) {
    const btn = document.createElement('button');
    btn.className = `petal sub-petal ${className}`;
    btn.setAttribute('type', 'button');
    btn.setAttribute('aria-label', label);
    btn.innerHTML = `<span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${iconSvg}</svg></span>`;
    btn.onpointerenter = btn.onfocus = () => showTip(btn, label);
    btn.onpointerleave = btn.onblur = () => tip.classList.remove('show');
    btn.onclick = (e) => {
      e.stopPropagation();
      onClick();
    };
    fl.appendChild(btn);
    return btn;
  }

  // Undo Sub-petals
  const undoSubUndo = createSubPetal(
    'undo-sub undo-sub-undo',
    'Undo',
    '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
    () => executeUndo()
  );

  const undoSubRedo = createSubPetal(
    'undo-sub undo-sub-redo',
    'Redo',
    '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5a5.5 5.5 0 0 0 5.5 5.5H13"/>',
    () => executeRedo()
  );

  // Image Sub-petals
  const imgSubUpload = createSubPetal(
    'img-sub img-sub-upload',
    'Upload image',
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    () => executeUploadToBrowser()
  );

  const imgSubSnap = createSubPetal(
    'img-sub img-sub-snap',
    'Snip from a web page',
    '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    () => executeSnapAndSaveMeadow()
  );

  let activeBranch = null; // 'undo' | 'image' | null
  const redoStack = [];

  function closeBranches() {
    activeBranch = null;
    fl.classList.remove('undo-branch-open', 'img-branch-open');
    undoBranchGroup?.classList.remove('open');
    imgBranchGroup?.classList.remove('open');
    undoSubUndo?.classList.remove('open');
    undoSubRedo?.classList.remove('open');
    imgSubUpload?.classList.remove('open');
    imgSubSnap?.classList.remove('open');
    ps[4]?.classList.remove('branch-active');
    ps[3]?.classList.remove('branch-active');
  }

  function openBranch(branchName) {
    closeBranches();
    activeBranch = branchName;
    fl.classList.remove('colors-bloomed');
    place();

    if (branchName === 'undo') {
      fl.classList.add('undo-branch-open');
      undoBranchGroup?.classList.add('open');
      undoSubUndo?.classList.add('open');
      undoSubRedo?.classList.add('open');
      ps[4]?.classList.add('branch-active');
      toast('Undo / Redo options bloomed with connecting branches ↶ ↷');
    } else if (branchName === 'image') {
      fl.classList.add('img-branch-open');
      imgBranchGroup?.classList.add('open');
      imgSubUpload?.classList.add('open');
      imgSubSnap?.classList.add('open');
      ps[3]?.classList.add('branch-active');
      toast('Image options bloomed: Upload an image or snip from a web page 📁 ✂️');
    }
  }

  function toggleBranch(branchName) {
    if (activeBranch === branchName) {
      closeBranches();
    } else {
      openBranch(branchName);
    }
  }

  function executeUndo() {
    closeBranches();
    if (undoStack.length > 0) {
      const action = undoStack.pop();
      redoStack.push(action);
      if (action.type === 'highlight') {
        S[action.flowerIndex][2].splice(action.k, 0, action.color);
        if (action.snippet && S[action.flowerIndex]._snippets) {
          S[action.flowerIndex]._snippets.splice(action.k, 0, action.snippet);
        }
        draw();
        zoom(action.flowerIndex);
        toast('Undid highlight removal');
      } else if (action.type === 'flower') {
        S.splice(action.index, 0, action.data);
        draw();
        toast(`Restored flower "${action.data[1]}"`);
      }
    } else {
      toast('Nothing to undo');
    }
  }

  function executeRedo() {
    closeBranches();
    if (redoStack.length > 0) {
      const action = redoStack.pop();
      undoStack.push(action);
      if (action.type === 'highlight') {
        if (S[action.flowerIndex] && S[action.flowerIndex][2]) {
          S[action.flowerIndex][2].splice(action.k, 1);
          if (S[action.flowerIndex]._snippets) {
            S[action.flowerIndex]._snippets.splice(action.k, 1);
          }
          draw();
          zoom(action.flowerIndex);
          toast('Redid highlight removal ✨');
        }
      } else if (action.type === 'flower') {
        S.splice(action.index, 1);
        draw();
        toast(`Redid deletion of "${action.data[1]}" ✨`);
      }
    } else {
      toast('Nothing to redo');
    }
  }

  function executeUploadToBrowser() {
    closeBranches();
    uploadSanctuaryImage(curFlowerIndex);
  }

  function executeSnapAndSaveMeadow() {
    closeBranches();
    sendToActivePage(
      { type: 'START_SNIP' },
      'Snip tool ready on the web page. Drag across an area to capture.'
    );
  }

  function updateColorPetals() {
    cps.forEach((cp, idx) => {
      cp.classList.toggle('on', idx === activeColorIndex);
    });
    $$('#dc .cd').forEach((cd, idx) => {
      cd.classList.toggle('on', idx === activeColorIndex);
    });
  }

  function center(o) {
    const k = o ? 56 : 38;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const a = Math.max(50, Math.min(edge === 'left' || edge === 'right' ? H - 50 : W - 50, along));
    return edge === 'right'
      ? { x: W - k, y: a }
      : edge === 'left'
        ? { x: k, y: a }
        : edge === 'top'
          ? { x: a, y: k }
          : { x: a, y: H - k };
  }

  function place() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const c = center(open);
    const o = center(true);

    b.style.transform = `translate(${c.x - 24}px, ${c.y - 24}px)`;
    fl.style.transform = `translate(${c.x}px, ${c.y}px)`;
    lay = QC.calculateRadialLayout(o.x, o.y, W, H);

    ps.forEach((p, i) => {
      const a = lay.angles[i];
      p.style.setProperty('--x', `${lay.rs[i] * Math.cos(a * deg) + o.x - c.x}px`);
      p.style.setProperty('--y', `${lay.rs[i] * Math.sin(a * deg) + o.y - c.y}px`);
      p.style.setProperty('--r', `${a + 45}deg`);
      p.style.setProperty('--s', `${lay.sz[i]}px`);
    });

    // Position the 6 vibrant color petals evenly across the 90-degree fan
    const sortedIndices = Array.from({ length: ps.length }, (_, i) => i)
      .sort((i1, i2) => lay.angles[i1] - lay.angles[i2]);
    const minAngle = lay.angles[sortedIndices[0]];
    const maxAngle = lay.angles[sortedIndices[sortedIndices.length - 1]];
    const colorR = 86;

    cps.forEach((cp, k) => {
      const fraction = k / (cps.length - 1);
      const angle = minAngle + fraction * (maxAngle - minAngle);
      cp.style.setProperty('--x', `${colorR * Math.cos(angle * deg) + o.x - c.x}px`);
      cp.style.setProperty('--y', `${colorR * Math.sin(angle * deg) + o.y - c.y}px`);
      cp.style.setProperty('--r', `${angle + 45}deg`);
      cp.style.setProperty('--s', `38px`);
    });

    // Position branch lines and sub-petals for Undo (idx 4) and Image (idx 2)
    function calculateBranchPositions(parentIdx, branchDist = 52, spread = 30) {
      return QC.calculateBranchPositions(lay, parentIdx, {
        cx: c.x,
        cy: c.y,
        ox: o.x,
        oy: o.y,
        width: W,
        height: H,
        branchDist,
        spread,
        margin: 28,
        childR: 19,
        bubbleR: 24,
        scale: 1
      });
    }

    // Connect each child to the nearest point on its parent's rim, so the two
    // stems leave the parent at separate points and split cleanly like a sprig.
    function drawBranchCurve(pos, x, y, lineEl, dotEl, childEl, sideSign, parentIdx, childR) {
      if (!lineEl) return;
      const dx = x - pos.px;
      const dy = y - pos.py;
      const length = Math.hypot(dx, dy) || 1;
      const ux = dx / length;
      const uy = dy / length;

      const sx = pos.px + ux * (pos.parentR + 3);
      const sy = pos.py + uy * (pos.parentR + 3);
      const ex = x - ux * (childR + 4);
      const ey = y - uy * (childR + 4);

      // Bow away from the sibling branch, with the amount scaled to the stem length.
      const nx = -uy;
      const ny = ux;
      const bow = Math.min(pos.spread * 0.42, length * 0.16) * sideSign;
      const mx = (sx + ex) / 2 + nx * bow;
      const my = (sy + ey) / 2 + ny * bow;

      lineEl.setAttribute('d', `M${sx.toFixed(1)} ${sy.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`);
      dotEl.setAttribute('cx', ex.toFixed(1));
      dotEl.setAttribute('cy', ey.toFixed(1));

      const childAngle = Math.atan2(pos.py - y, pos.px - x) / deg;
      childEl.style.setProperty('--x', `${x}px`);
      childEl.style.setProperty('--y', `${y}px`);
      childEl.style.setProperty('--px', `${pos.px}px`);
      childEl.style.setProperty('--py', `${pos.py}px`);
      childEl.style.setProperty('--r', `${childAngle + 45}deg`);
      childEl.style.setProperty('--s', '38px');
    }

    const undoBranchPos = calculateBranchPositions(4, 68, 36);
    if (undoBranchPos) {
      drawBranchCurve(undoBranchPos, undoBranchPos.x1, undoBranchPos.y1, undoLine1, undoDot1, undoSubUndo, -1, 4, 19);
      drawBranchCurve(undoBranchPos, undoBranchPos.x2, undoBranchPos.y2, undoLine2, undoDot2, undoSubRedo, 1, 4, 19);
    }

    const imgBranchPos = calculateBranchPositions(2, 68, 36);
    if (imgBranchPos) {
      drawBranchCurve(imgBranchPos, imgBranchPos.x1, imgBranchPos.y1, imgLine1, imgDot1, imgSubUpload, -1, 2, 19);
      drawBranchCurve(imgBranchPos, imgBranchPos.x2, imgBranchPos.y2, imgLine2, imgDot2, imgSubSnap, 1, 2, 19);
    }
  }

  function setOpen(v) {
    open = v;
    fl.classList.toggle('open', v);
    if (!v) {
      fl.classList.remove('colors-bloomed');
      closeBranches();
      meadowEraseMode = false;
      document.body.classList.remove('erase-active');
      ps.forEach((p) => p.classList.remove('on'));
      $$('#quick-toolbar .quick-tool-btn').forEach((btn) => btn.classList.remove('on'));
    }
    b.classList.toggle('is-open', v);
    b.setAttribute('aria-expanded', String(v));
    place();
    if (v && ps[0]) ps[0].focus({ preventScroll: true });
  }

  function showTip(p, n) {
    const r = p.getBoundingClientRect();
    const c = center(open);
    const dx = r.x + 22 - c.x;
    const dy = r.y + 22 - c.y;
    const l = Math.hypot(dx, dy) || 1;
    tip.textContent = n;
    tip.classList.add('show');
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    tip.style.transform = `translate(${Math.max(4, Math.min(window.innerWidth - w - 4, r.x + 22 + (dx / l) * 40 - w / 2))}px, ${Math.max(4, Math.min(window.innerHeight - h - 4, r.y + 22 + (dy / l) * 40 - h / 2))}px)`;
  }

  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, moved: false };
  };

  b.onpointermove = (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) {
      drag.moved = true;
      if (open) setOpen(false);
      b.classList.add('drag');
    }
    if (drag.moved) {
      b.style.transform = `translate(${e.clientX - 24}px, ${e.clientY - 24}px)`;
      pos = { x: e.clientX, y: e.clientY };
      fl.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    }
  };

  function handleCenterButtonClick() {
    if (open) {
      // Single click on center ✕ completely closes colors, tools, and active tool mode
      setOpen(false);
    } else {
      setOpen(true);
    }
  }

  b.onpointerup = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    b.classList.remove('drag');
    if (d.moved && pos) {
      const W = window.innerWidth;
      const H = window.innerHeight;
      const m = [pos.x, W - pos.x, pos.y, H - pos.y];
      const k = m.indexOf(Math.min(...m));
      edge = ['left', 'right', 'top', 'bottom'][k];
      along = k < 2 ? pos.y : pos.x;
      place();
    } else {
      handleCenterButtonClick();
    }
  };

  b.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleCenterButtonClick();
    }
  };

  fl.onkeydown = (e) => {
    const allPetals = fl.classList.contains('colors-bloomed') ? cps : ps;
    const current = document.activeElement;
    const i = allPetals.indexOf(current);
    if (i !== -1) {
      if (/Arrow(Right|Down)/.test(e.key)) {
        e.preventDefault();
        allPetals[(i + 1) % allPetals.length].focus();
      }
      if (/Arrow(Left|Up)/.test(e.key)) {
        e.preventDefault();
        allPetals[(i + allPetals.length - 1) % allPetals.length].focus();
      }
    }
  };

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (fl.classList.contains('colors-bloomed')) {
        fl.classList.remove('colors-bloomed');
      } else if (open) {
        setOpen(false);
        b.focus();
      }
    }
  });

  document.addEventListener('pointerdown', (e) => {
    if (open && !fl.contains(e.target) && e.target !== b && !b.contains(e.target)) {
      setOpen(false);
    }
  });

  window.addEventListener('resize', place);
  place();

  // --- 2. Toast Notifications ---
  function toast(message) {
    const e = $('#toast');
    if (!e) return;
    e.textContent = message;
    e.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => e.classList.remove('show'), 2000);
  }

  // Snippet helper for flower
  const snip = (pageIndex, highlightIndex) => {
    const page = S[pageIndex];
    if (page && page._snippets && page._snippets[highlightIndex]) {
      return page._snippets[highlightIndex];
    }
    return SN[(pageIndex * 3 + highlightIndex) % SN.length];
  };

  // --- 3. Storage Layer Integration ---
  function buildShowcasePages() {
    const dayMs = 86400000;
    const hourMs = 3600000;
    const dayOffsets = [6, 5, 4, 3, 2, 1, 0];
    const hourOffsets = [10, 14, 15, 11, 16, 15, 13];
    return (QC.SEED_PAGES || []).map((seed, pIdx) => {
      const clone = [...seed];
      clone[2] = [...(seed[2] || [])];
      const baseDay = new Date();
      baseDay.setHours(0, 0, 0, 0);
      const makeTs = (idx) => {
        const dOff = dayOffsets[(pIdx * 3 + idx) % dayOffsets.length];
        const hr = hourOffsets[(pIdx * 2 + idx) % hourOffsets.length];
        return baseDay.getTime() - dOff * dayMs + hr * hourMs;
      };
      clone._isShowcase = true;
      clone._hlTimestamps = clone[2].map((_, idx) => makeTs(idx));
      clone._textNotes = Array.from({ length: clone[3] || 0 }, (_, idx) => ({
        text: `Showcase note ${idx + 1}`,
        createdAt: makeTs(idx + 1)
      }));
      clone._imageNotes = Array.from({ length: clone[4] || 0 }, (_, idx) => ({
        createdAt: makeTs(idx + 2)
      }));
      return clone;
    });
  }

  async function loadDataFromStorage() {
    if (!globalThis.chrome?.storage?.local) {
      S = buildShowcasePages();
      draw();
      return;
    }

    try {
      const allData = await new Promise((resolve) => {
        globalThis.chrome.storage.local.get(null, resolve);
      });

      // 1. Load Beds
      if (Array.isArray(allData.quillnestGardenBeds) && allData.quillnestGardenBeds.length > 0) {
        B = allData.quillnestGardenBeds;
      }

      // 2. Load Settings
      const savedSettings = allData.quillnestSettings || allData.highlighterSettings;
      if (savedSettings) {
        if (savedSettings.skyPhase && (savedSettings.skyPhase === 'dusk' || savedSettings.skyPhase === 'night')) {
          activeSky = savedSettings.skyPhase;
        } else {
          activeSky = 'dusk';
        }
        if (typeof savedSettings.syncThemeWithSky === 'boolean') {
          syncThemeWithSky = savedSettings.syncThemeWithSky;
          const syncSw = $('#sync-theme-sky');
          if (syncSw) syncSw.checked = syncThemeWithSky;
        }
        if (savedSettings.customSunrise) {
          const sunriseInpEl = $('#sky-sunrise-time');
          if (sunriseInpEl) sunriseInpEl.value = savedSettings.customSunrise;
          const sH = parseTimeToHour(savedSettings.customSunrise);
          if (sH !== null) customSchedule.sunrise = sH;
        }
        if (savedSettings.customSunset) {
          const sunsetInpEl = $('#sky-sunset-time');
          if (sunsetInpEl) sunsetInpEl.value = savedSettings.customSunset;
          const sH = parseTimeToHour(savedSettings.customSunset);
          if (sH !== null) customSchedule.sunset = sH;
        }
        applySkyPreset(activeSky);
        if (skyContainer) {
          $$('#sky button').forEach((b) => b.classList.toggle('on', b.dataset.p === activeSky));
        }
        if (typeof savedSettings.maxOverlapLayers === 'number') {
          $('#ovr').value = savedSettings.maxOverlapLayers;
          $('#ov').textContent = savedSettings.maxOverlapLayers;
        }
        if (typeof savedSettings.autoFadeWhileDragging === 'boolean') {
          $('#fade-sw').checked = savedSettings.autoFadeWhileDragging;
        }
        if (typeof savedSettings.darkTheme === 'boolean') {
          $('#th').checked = savedSettings.darkTheme;
          document.documentElement.dataset.theme = savedSettings.darkTheme ? 'dark' : 'light';
        }
      }

      // 3. Scan for real page highlights, text notes, and image notes
      const colorMap = { yellow: 0, green: 1, blue: 2, pink: 3, purple: 4, orange: 5 };
      const parsedPages = [];

      // Helper to clean and canonicalize URLs
      function normUrl(u) {
        try {
          const parsed = new URL(u);
          parsed.hash = '';
          return parsed.href.replace(/\/+$/, '');
        } catch {
          return String(u || '').replace(/\/+$/, '');
        }
      }

      // Collect all page URLs from highlights, text notes, and image snips
      const pageUrls = new Set();
      Object.keys(allData).forEach((key) => {
        if (key.startsWith('http://') || key.startsWith('https://') || key.startsWith('file://')) {
          pageUrls.add(key);
        } else if (key.startsWith('image_notes_')) {
          pageUrls.add(key.replace('image_notes_', ''));
        } else if (key.startsWith('text_notes_')) {
          pageUrls.add(key.replace('text_notes_', ''));
        }
      });

      // Ensure canonical versions are grouped
      const canonicalMap = new Map();
      pageUrls.forEach((rawUrl) => {
        const can = normUrl(rawUrl);
        if (!canonicalMap.has(can)) {
          canonicalMap.set(can, rawUrl);
        }
      });

      canonicalMap.forEach((rawKey, canKey) => {
        // Collect highlights for this canonical URL
        let val = [];
        if (Array.isArray(allData[rawKey])) {
          val = allData[rawKey];
        } else {
          const matchHlKey = Object.keys(allData).find(
            (k) => (k.startsWith('http') || k.startsWith('file')) && normUrl(k) === canKey && Array.isArray(allData[k])
          );
          if (matchHlKey) val = allData[matchHlKey];
        }

        // Collect image notes
        let imageNotesArray = [];
        if (Array.isArray(allData[`image_notes_${rawKey}`])) {
          imageNotesArray = allData[`image_notes_${rawKey}`];
        } else {
          const matchImgKey = Object.keys(allData).find(
            (k) => k.startsWith('image_notes_') && normUrl(k.replace('image_notes_', '')) === canKey && Array.isArray(allData[k])
          );
          if (matchImgKey) imageNotesArray = allData[matchImgKey];
        }

        // Collect text notes
        let textNotesArray = [];
        if (Array.isArray(allData[`text_notes_${rawKey}`])) {
          textNotesArray = allData[`text_notes_${rawKey}`];
        } else {
          const matchTxtKey = Object.keys(allData).find(
            (k) => k.startsWith('text_notes_') && normUrl(k.replace('text_notes_', '')) === canKey && Array.isArray(allData[k])
          );
          if (matchTxtKey) textNotesArray = allData[matchTxtKey];
        }

        // If page has no highlights, no text notes, and no image notes, skip
        if (val.length === 0 && textNotesArray.length === 0 && imageNotesArray.length === 0) return;

        let domain = 'webpage';
        let title = 'Saved Page';
        try {
          const urlObj = new URL(rawKey);
          domain = urlObj.hostname || (urlObj.protocol === 'file:' ? 'Local File' : 'webpage');
          const segments = urlObj.pathname.split('/').filter(Boolean);
          if (segments.length) {
            title = decodeURIComponent(segments[segments.length - 1]).replace(/[-_]+/g, ' ');
          }
        } catch { }

        const hlIndices = [];
        const hlTimestamps = [];
        const snippets = [];
        val.forEach((hl) => {
          if (hl && typeof hl.text === 'string') {
            const cIdx = typeof colorMap[hl.color] === 'number' ? colorMap[hl.color] : 0;
            hlIndices.push(cIdx);
            hlTimestamps.push(Number.isFinite(hl.createdAt) ? hl.createdAt : Date.now());
            snippets.push(hl.text);
          }
        });

        const textNotes = textNotesArray.length;
        const imageNotes = imageNotesArray.length;

        const flowerEntry = [
          domain,
          title,
          hlIndices,
          textNotes,
          imageNotes,
          0, // default bed
          rawKey
        ];
        flowerEntry._snippets = snippets;
        flowerEntry._hlTimestamps = hlTimestamps;
        flowerEntry._imageNotes = imageNotesArray;
        flowerEntry._textNotes = textNotesArray;
        parsedPages.push(flowerEntry);
      });

      const trendLabel = $('#ov-trend-label');
      if (parsedPages.length > 0) {
        // Original user data takes full priority over showcase data
        parsedPages.forEach((p, idx) => {
          p[5] = idx % B.length;
        });
        S = parsedPages;
        if (trendLabel) trendLabel.textContent = 'Live activity';
      } else {
        // Persist showcase dummy data when no original user marks exist yet
        S = buildShowcasePages();
        if (trendLabel) trendLabel.textContent = 'Showcase preview';
      }

      // 4. Load Journal: original user marks when present, otherwise showcase journal
      if (Array.isArray(allData.quillnestJournal) && allData.quillnestJournal.length > 0) {
        J = allData.quillnestJournal;
      } else if (parsedPages.length > 0) {
        const realEntries = [];
        parsedPages.forEach((p) => {
          if (Array.isArray(p._snippets)) {
            p._snippets.forEach((snip, sIdx) => {
              const colorIdx = p[2][sIdx] || 0;
              realEntries.push(['Highlight', p[1], colorIdx, p[0], snip]);
            });
          }
          if (Array.isArray(p._textNotes)) {
            p._textNotes.forEach((tn) => {
              const noteText = typeof tn === 'object' ? (tn.text || tn.note || 'Note') : String(tn);
              realEntries.push(['Text Note', p[1], 'txt', p[0], `🦋 ${noteText}`]);
            });
          }
          if (Array.isArray(p._imageNotes)) {
            p._imageNotes.forEach((im) => {
              const imgName = typeof im === 'object' ? (im.name || im.title || '') : '';
              realEntries.push(['Image Snip', p[1], 'img', p[0], imgName ? `🖼️ ${imgName}` : '🖼️ Captured image snip']);
            });
          }
        });
        J = realEntries;
      } else {
        J = [...(QC.SEED_JOURNAL || [])];
      }
    } catch (err) {
      console.warn('Could not read from chrome.storage.local.', err);
    }

    draw();
    renderJournal();
  }

  async function persistBeds() {
    if (!globalThis.chrome?.storage?.local) return;
    try {
      await new Promise((resolve) => {
        globalThis.chrome.storage.local.set({ quillnestGardenBeds: B }, resolve);
      });
    } catch (e) {
      console.error('Failed to save garden beds', e);
    }
  }

  async function persistSettings(patch) {
    if (!globalThis.chrome?.storage?.local) return;
    try {
      const current = await new Promise((resolve) => {
        globalThis.chrome.storage.local.get(['quillnestSettings', 'highlighterSettings'], resolve);
      });
      const nextSettings = {
        ...(current.quillnestSettings || {}),
        ...(current.highlighterSettings || {}),
        ...patch
      };
      await new Promise((resolve) => {
        globalThis.chrome.storage.local.set(
          { quillnestSettings: nextSettings, highlighterSettings: nextSettings },
          resolve
        );
      });
    } catch (e) {
      console.error('Failed to save settings', e);
    }
  }

  // --- 4. Render Meadow & Beds ---
  const match = (s, i, q) => {
    if (fc !== null && !s[2].includes(fc)) return false;
    if (!q) return true;
    const bedName = B[s[5]] || '';
    const baseText = `${s[0] || ''} ${s[1] || ''} ${s._url || ''} ${bedName}`.toLowerCase();
    if (baseText.includes(q)) return true;
    if (s[2].some((_, k) => snip(i, k).toLowerCase().includes(q))) return true;
    if (Array.isArray(s._textNotes) && s._textNotes.some((n) => (typeof n === 'string' ? n : (n?.text || n?.note || '')).toLowerCase().includes(q))) return true;
    if (Array.isArray(s._imageNotes) && s._imageNotes.some((n) => (n?.name || n?.title || '').toLowerCase().includes(q))) return true;
    return false;
  };

  function draw() {
    /* 🌺 Prototype Generative Page Flower SVG Generator fl(h, tn, im) */
    function fl(h, tn, im) {
      const n = (h && h.length) || 0;
      const k = Math.max(5, Math.min(n, 14));
      let p = '', x = '';
      const pd = PD(k, 50, 42, 39 / 1.18, 1.22);
      for (let i = 0; i < k; i++) {
        const isGhost = i >= n;
        const rawC = isGhost ? '' : h[i];
        const colorVal = isGhost ? '' : (typeof rawC === 'number' ? rawC : (colorMap[rawC] !== undefined ? colorMap[rawC] : 0));
        const fillCol = isGhost ? 'none' : (C[colorVal] || C[0]);
        const colorName = isGhost ? '' : (CN[colorVal] || 'Highlight');
        const titleAttr = isGhost ? '' : ` title="Petal ${i + 1}: ${colorName} highlight (click to bring to top with backlit)"`;
        p += '<g transform="rotate(' + (i * 360 / k) + ' 50 42) translate(50 42) scale(1 1.18) translate(-50 -42)">' +
          '<path class="pt' + (isGhost ? ' gh' : '') + '" data-i="' + i + '" data-c="' + colorVal + '" style="--d:' + (i * 35) + 'ms" d="' + pd + '" fill="' + fillCol + '"' + titleAttr + '/>' +
          (isGhost ? '' : '<ellipse cx="50" cy="' + (42 - 39 * 0.78 / 1.18) + '" rx="2.4" ry="1.4" fill="#fff" fill-opacity=".55" style="pointer-events:none" transform="rotate(-18 50 ' + (42 - 39 * 0.78 / 1.18) + ')"/>') +
          '</g>';
      }
      for (let i = 0; i < Math.min(tn || 0, 3); i++) {
        x += '<g transform="translate(' + (14 + i * 9) + ' ' + (14 + i * 24) + ')"><g class="ab" style="position:static;animation:none"><g class="fw" style="animation-delay:-' + (i * 0.2) + 's"><ellipse cx="-4" rx="4" ry="6" fill="#fff" fill-opacity=".92"/><ellipse cx="4" rx="4" ry="6" fill="#ffd3ea" fill-opacity=".92"/></g></g></g>';
      }
      for (let i = 0; i < Math.min(im || 0, 3); i++) {
        x += '<rect x="' + (62 + i * 11) + '" y="112" width="8" height="11" rx="2.5" fill="#ffd57a" style="filter:drop-shadow(0 0 5px #ffd57a)"/>';
      }
      return '<svg viewBox="0 0 100 130"><path d="M50 50C48 80 52 100 50 128" stroke="#5cc9a0" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M50 100C34 100 25 90 29 79C42 77 51 86 50 100Z" fill="#5cc9a0" stroke="rgba(60,30,80,.15)" stroke-width=".8" stroke-linejoin="round"/>' +
        p + '<circle cx="50" cy="42" r="10" fill="#f0b052" stroke="rgba(60,30,80,.18)" stroke-width=".8"/><circle cx="47" cy="39" r="3" fill="#fff" fill-opacity=".45"/>' + x + '</svg>';
    }

    const qInput = $('#q');
    const q = qInput ? qInput.value.trim().toLowerCase() : '';
    const isSearching = q.length > 0 || fc !== null;

    const overviewCard = $('#overview-card');
    if (overviewCard) {
      overviewCard.style.display = q.length > 0 ? 'none' : 'flex';
    }

    const bedsContainer = $('#beds');
    if (!bedsContainer) return;

    if (nest.dataset.lay === 'l') {
      // --- List View Mode: Structured Document & Highlights Registry ---
      const filteredPages = S.map((s, i) => [s, i]).filter(([s, i]) => match(s, i, q));

      const rowsHtml = filteredPages.length === 0
        ? `<div class="sl-empty glass" style="padding:24px;text-align:center;border-radius:12px;opacity:0.7"><p>No pages found matching your search.</p></div>`
        : filteredPages.map(([s, i]) => {
          const bedName = B[s[5]] || 'Unsorted';
          const colorCounts = {};
          s[2].forEach((c) => { colorCounts[c] = (colorCounts[c] || 0) + 1; });
          const colorDots = Object.entries(colorCounts).map(([cIdx, cnt]) =>
            `<span class="sl-dot" style="background:${C[cIdx]}" title="${cnt} ${CN[cIdx] || ''} highlights"><i>${cnt}</i></span>`
          ).join('');

          return (
            `<div class="sl-row glass" data-i="${i}">` +
            `<div class="sl-col-bloom gf" data-i="${i}" title="Inspect ${s[1]}">` +
            QC.generateFlowerSvg(s[2], s[3], s[4]) +
            `</div>` +
            `<div class="sl-col-info">` +
            `<div class="sl-title-line">` +
            `<h4 class="sl-title" data-i="${i}" title="${s[1]}">${s[1]}</h4>` +
            `<span class="sl-domain">${s[0]}</span>` +
            `</div>` +
            `<div class="sl-meta-line">` +
            `<span class="sl-bed-tag">${bedName}</span>` +
            `<span class="sl-stat-tag"><b>${s[2].length}</b> highlights</span>` +
            (s[3] > 0 ? `<span class="sl-stat-tag text-note">🦋 <b>${s[3]}</b> text notes</span>` : '') +
            (s[4] > 0 ? `<span class="sl-stat-tag img-note">🏮 <b>${s[4]}</b> image snips</span>` : '') +
            `</div>` +
            `</div>` +
            `<div class="sl-col-spectrum">${colorDots}</div>` +
            `<div class="sl-col-actions">` +
            `<button class="sl-action-btn view" data-a="zoom" data-i="${i}" type="button">Inspect</button>` +
            `<button class="sl-action-btn copy" data-a="copy-url" data-i="${i}" type="button">Copy</button>` +
            `<button class="sl-action-btn del" data-a="del-page" data-i="${i}" title="Delete page" type="button">✕</button>` +
            `</div>` +
            `</div>`
          );
        }).join('');

      bedsContainer.innerHTML =
        `<div class="sanctuary-list-container">` +
        `<div class="sl-table-header">` +
        `<span class="th-bloom">Flower</span>` +
        `<span class="th-info">Document & Domain</span>` +
        `<span class="th-spectrum">Color Palette</span>` +
        `<span class="th-actions">Actions</span>` +
        `</div>` +
        `<div class="sl-list-rows">${rowsHtml}</div>` +
        `</div>`;
    } else {
      // --- Meadow Mode: Generative Garden Beds & Blooming Landscape ---
      const bedSections = B.map((bedName, bi) => {
        const allInBed = S.map((s, i) => [s, i]).filter((x) => x[0][5] === bi);
        const pagesInBed = isSearching ? allInBed.filter(([s, i]) => match(s, i, q)) : allInBed;
        if (isSearching && pagesInBed.length === 0) return '';

        const bedContent = pagesInBed.length > 0
          ? pagesInBed
            .map(
              ([s, i]) =>
                `<button class="gf${match(s, i, q) ? '' : ' dim'}" draggable="true" data-i="${i}" data-tip="${s[2].length} highlights · ${s[3]}${s[3] === 1 ? ' note · ' : ' notes · '}${s[4]}${s[4] === 1 ? ' image' : ' images'}" style="--sw:-${i * 0.6}s;--fw:${Math.min(124, 64 + s[2].length * 14)}px" title="${s[1]} (${s[0]})">` +
                fl(s[2], s[3], s[4]) +
                `<span><b>${s[1]}</b><small>${s[0]}</small></span></button>`
            )
            .join('')
          : `<div class="bed-empty-cue"><span>🌱</span><p>No flowers in this bed yet</p><small>Drag flowers here or highlight new pages</small></div>`;

        return (
          `<section class="bed glass" data-b="${bi}">` +
          `<div class="bh"><h3 contenteditable spellcheck="false" data-b="${bi}">${bedName}</h3><small>${pagesInBed.length} ${pagesInBed.length === 1 ? 'flower' : 'flowers'}</small></div>` +
          `<div class="fs">` +
          bedContent +
          `</div></section>`
        );
      }).filter(Boolean);

      if (isSearching && bedSections.length === 0) {
        bedsContainer.innerHTML = `<div class="sl-empty glass" style="padding:28px;text-align:center;border-radius:16px;grid-column:1/-1"><p style="margin:0;font-weight:600">No pages or marks found matching "${qInput?.value || ''}".</p></div>`;
      } else {
        bedsContainer.innerHTML = bedSections.join('') + `<button class="bed nb" id="nb" type="button">＋ Plant a new bed</button>`;
      }
    }

    const total = (type) =>
      S.reduce((acc, s) => acc + (type === 'h' ? s[2].length : type === 't' ? s[3] : s[4]), 0);

    const stat = $('#stat');
    if (stat) {
      stat.innerHTML = [
        ['#d9b8ff', 'Text notes', total('t'), '🦋'],
        ['#ffe066', 'Image notes', total('i'), '🏮'],
        ['#b7efc5', 'Saved pages', S.length, '📄']
      ].map((x) =>
        `<div class="tile glass num" style="--tint:${x[0]}">` +
        `<div class="num-top"><span class="num-icon">${x[3]}</span><b>${x[2]}</b></div>` +
        `<span>${x[1]}</span>` +
        `</div>`
      ).join('');
    }

    // Dynamic greeting & sanctuary progress
    const gr = $('#gr');
    const sub = $('#sub');
    const hh = new Date().getHours();
    if (gr) gr.textContent = hh < 5 ? 'Still up?' : hh < 12 ? 'Good morning' : hh < 18 ? 'Good afternoon' : 'Good evening';
    const totalHl = total('h');
    const totalPages = S.length;
    if (sub) {
      if (totalPages === 0) {
        sub.textContent = 'Welcome! Highlight any web text or capture notes to get started.';
      } else {
        sub.textContent = `You have ${totalHl} ${totalHl === 1 ? 'highlight' : 'highlights'} blooming across ${totalPages} ${totalPages === 1 ? 'page' : 'pages'}. Keep exploring!`;
      }
    }

    applyFc();
    placeOrb();
    renderOverviewDashboard();
    renderMediaLibrary();
  }

  // --- 4b. Overview Dashboard Analytics ---
  function renderOverviewDashboard() {
    const total = (type) =>
      S.reduce((acc, s) => acc + (type === 'h' ? s[2].length : type === 't' ? s[3] : s[4]), 0);
    const hlCount = total('h');
    const txtCount = total('t');
    const imgCount = total('i');
    const pagesCount = S.length;
    const collectionsCount = B.length;
    const totalMarks = hlCount + txtCount + imgCount;

    // Greeting & subtitle
    const gr = $('#gr');
    const sub = $('#sub');
    const hh = new Date().getHours();
    if (gr) gr.textContent = hh < 5 ? 'Still up?' : hh < 12 ? 'Good morning' : hh < 18 ? 'Good afternoon' : 'Good evening';
    if (sub) {
      sub.textContent = totalMarks === 0
        ? 'Welcome! Select web text or capture notes to get started.'
        : `${totalMarks} ${totalMarks === 1 ? 'mark' : 'marks'} across ${pagesCount} ${pagesCount === 1 ? 'page' : 'pages'}. Keep exploring!`;
    }

    // KPI numbers
    const kpHl = $('#kp-hl'); if (kpHl) kpHl.textContent = hlCount;
    const kpTxt = $('#kp-txt'); if (kpTxt) kpTxt.textContent = txtCount;
    const kpImg = $('#kp-img'); if (kpImg) kpImg.textContent = imgCount;
    const kpPgs = $('#kp-pgs'); if (kpPgs) kpPgs.textContent = pagesCount;
    const kpCols = $('#kp-cols'); if (kpCols) kpCols.textContent = collectionsCount;
    const kpTot = $('#kp-tot'); if (kpTot) kpTot.textContent = totalMarks;

    // Donut Gauge
    const gaugeTot = $('#ov-gauge-total'); if (gaugeTot) gaugeTot.textContent = totalMarks;
    const gaugeImg = $('#ov-gauge-img');
    const gaugeTxt = $('#ov-gauge-txt');
    const markImgCnt = $('#ov-mark-img-cnt'); if (markImgCnt) markImgCnt.textContent = imgCount;
    const markTxtCnt = $('#ov-mark-txt-cnt'); if (markTxtCnt) markTxtCnt.textContent = txtCount;
    const markHlCnt = $('#ov-mark-hl-cnt'); if (markHlCnt) markHlCnt.textContent = hlCount;

    // Tally highlights by the 6 highlighter colors (aligned with highlight palette)
    const hlColorCounts = [0, 0, 0, 0, 0, 0];
    S.forEach((s) => {
      const hls = s[2] || [];
      hls.forEach((c) => {
        const idx = typeof c === 'number' ? c : (colorMap[c] !== undefined ? colorMap[c] : 0);
        if (idx >= 0 && idx < 6) hlColorCounts[idx]++;
      });
    });

    const arcYl = $('#ov-gauge-hl-yl');
    const arcGn = $('#ov-gauge-hl-gn');
    const arcBl = $('#ov-gauge-hl-bl');
    const arcPr = $('#ov-gauge-hl-pr');

    if (totalMarks === 0) {
      if (gaugeImg) gaugeImg.style.strokeDasharray = '0 440';
      if (gaugeTxt) gaugeTxt.style.strokeDasharray = '0 440';
      if (arcYl) arcYl.style.strokeDasharray = '0 440';
      if (arcGn) arcGn.style.strokeDasharray = '0 440';
      if (arcBl) arcBl.style.strokeDasharray = '0 440';
      if (arcPr) arcPr.style.strokeDasharray = '0 440';
    } else {
      let offset = 0;
      function applyArc(el, count) {
        if (!el) return;
        if (count > 0) {
          const arcLen = Math.max(8, Math.round((count / totalMarks) * 440));
          el.style.strokeDasharray = `${arcLen} 440`;
          el.style.strokeDashoffset = `-${offset}`;
          offset += arcLen;
        } else {
          el.style.strokeDasharray = '0 440';
        }
      }
      applyArc(gaugeImg, imgCount);
      applyArc(gaugeTxt, txtCount);
      applyArc(arcYl, hlColorCounts[0]);
      applyArc(arcGn, hlColorCounts[1]);
      applyArc(arcBl, hlColorCounts[2]);
      applyArc(arcPr, hlColorCounts[4] + hlColorCounts[3] + hlColorCounts[5]);
    }

    // Dynamic Highlight Colors breakdown in Mark types legend
    const colorsBreakdown = $('#ov-mark-colors-breakdown');
    if (colorsBreakdown) {
      const colorNames = ['Yellow', 'Green', 'Blue', 'Pink', 'Purple', 'Orange'];
      const colorKeys = ['yellow', 'green', 'blue', 'pink', 'purple', 'orange'];
      const hexes = ['#ffe066', '#b7efc5', '#b8dcff', '#ffc2d1', '#d8b4fe', '#fed7aa'];
      colorsBreakdown.innerHTML = hexes.map((hex, i) => {
        const cnt = hlColorCounts[i];
        return `<span data-color="${colorKeys[i]}" style="cursor:pointer;display:inline-flex;align-items:center;gap:3px;font-size:11px;color:${cnt > 0 ? 'var(--ink, #ffffff)' : 'var(--theme-soft, #a9aedb)'}" title="${colorNames[i]} highlights: ${cnt}"><i class="dot" style="width:9px;height:9px;background:${hex}"></i>${cnt > 0 ? `<span>${cnt}</span>` : ''}</span>`;
      }).join('');
    }

    // Marks by page list
    const pagesList = $('#ov-pages-list');
    if (pagesList) {
      const sortedPages = [...S]
        .map((s) => ({
          domain: s[0],
          title: s[1],
          bedName: B[s[5]] || 'Unsorted',
          marks: s[2].length + s[3] + s[4]
        }))
        .filter((p) => p.marks > 0)
        .sort((a, b) => b.marks - a.marks)
        .slice(0, 4);

      if (sortedPages.length === 0) {
        pagesList.innerHTML = `<p class="mu" style="font-size:13px">No page marks yet. Select text or capture notes on any page to begin!</p>`;
      } else {
        const maxMarks = Math.max(...sortedPages.map((p) => p.marks), 1);
        pagesList.innerHTML = sortedPages.map((p, idx) => {
          const pct = Math.round((p.marks / maxMarks) * 100);
          const grad = idx % 2 === 0
            ? 'linear-gradient(90deg,#ffd57a,#ff8fb1)'
            : 'linear-gradient(90deg,#5ee7ff,#b9a8ff)';
          const shadow = idx % 2 === 0
            ? '0 0 18px rgba(255,170,120,.6)'
            : '0 0 18px rgba(130,150,255,.6)';
          return (
            `<div>` +
            `<div style="display:flex;font-size:13px;font-weight:700">` +
            `<span style="flex:1">${p.domain} <span class="mu">${p.bedName}</span></span>` +
            `<span>${p.marks}</span>` +
            `</div>` +
            `<div style="margin-top:8px;background:rgba(255,255,255,.08)" class="bar-metric">` +
            `<div class="bar-metric" style="width:${pct}%;background:${grad};box-shadow:${shadow}"></div>` +
            `</div>` +
            `</div>`
          );
        }).join('');
      }
    }

    // Lanterns count in widget
    const lanternCount = $('#ov-lantern-count');
    if (lanternCount) lanternCount.textContent = `${imgCount} ${imgCount === 1 ? 'image' : 'images'}`;

    // Dynamic "Activity this week" & "Daily rhythm" graphs from real mark timestamps
    const gradByColorKey = {
      yellow: 'url(#hl-yl)',
      green: 'url(#hl-gn)',
      blue: 'url(#hl-bl)',
      pink: 'url(#hl-pk)',
      purple: 'url(#hl-pr)',
      orange: 'url(#hl-or)',
      image: 'url(#hl-img)'
    };
    const colorKeysAll = ['yellow', 'green', 'blue', 'pink', 'purple', 'orange'];
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const dayMs = 86400000;
    const dayBuckets = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(todayStart - (6 - i) * dayMs);
      const dayLabel = i === 6 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' });
      return { dayStart: d.getTime(), label: dayLabel, items: [] };
    });
    const hourCounts = new Array(24).fill(0);

    const pushMarkToCharts = (ts, colorKey) => {
      const stamp = Number.isFinite(ts) ? ts : Date.now();
      const dt = new Date(stamp);
      hourCounts[dt.getHours()]++;
      const markDayStart = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
      const dayDiff = Math.round((markDayStart - dayBuckets[0].dayStart) / dayMs);
      if (dayDiff >= 0 && dayDiff < 7) {
        dayBuckets[dayDiff].items.push(colorKey);
      }
    };

    S.forEach((s) => {
      const hls = s[2] || [];
      hls.forEach((c, idx) => {
        const cIdx = typeof c === 'number' ? c : (colorMap[c] !== undefined ? colorMap[c] : 0);
        const ts = Array.isArray(s._hlTimestamps) && Number.isFinite(s._hlTimestamps[idx]) ? s._hlTimestamps[idx] : Date.now();
        pushMarkToCharts(ts, colorKeysAll[cIdx] || 'yellow');
      });
      if (Array.isArray(s._textNotes) && s._textNotes.length > 0) {
        s._textNotes.forEach((tn) => pushMarkToCharts(tn?.createdAt, 'pink'));
      } else {
        for (let t = 0; t < (s[3] || 0); t++) pushMarkToCharts(Date.now(), 'pink');
      }
      if (Array.isArray(s._imageNotes) && s._imageNotes.length > 0) {
        s._imageNotes.forEach((im) => pushMarkToCharts(im?.createdAt, 'image'));
      } else {
        for (let im = 0; im < (s[4] || 0); im++) pushMarkToCharts(Date.now(), 'image');
      }
    });

    const actSvg = $('#ov-activity-chart');
    if (actSvg) {
      const maxDayTotal = Math.max(...dayBuckets.map((b) => b.items.length), 2);
      const yMax = Math.max(2, Math.ceil(maxDayTotal / 2) * 2);
      const yMid = Math.round(yMax / 2);
      const baseLineY = 180;
      const topY = 48;
      const chartH = baseLineY - topY;
      const xPositions = [40, 136, 232, 328, 424, 520, 616];

      const segOrder = ['yellow', 'green', 'blue', 'pink', 'purple', 'orange', 'image'];
      const segColor = { yellow: '#ffe066', green: '#b7efc5', blue: '#b8dcff', pink: '#ffa8c2', purple: '#d8b4fe', orange: '#fed7aa', image: '#22d3ee' };
      const segName = { yellow: 'Yellow highlights', green: 'Green highlights', blue: 'Blue highlights', pink: 'Pink marks', purple: 'Purple highlights', orange: 'Orange highlights', image: 'Image notes' };
      const barW = 44;
      const sparkleColors = ['#ffa8c2', '#b7efc5', '#22d3ee', '#d8b4fe', '#ffe066', '#b8dcff', '#fed7aa'];
      const defsParts = [];

      const barsSvg = dayBuckets.map((bucket, dIdx) => {
        const x = xPositions[dIdx] + 2;
        const cx = x + barW / 2;
        const counts = {};
        bucket.items.forEach((ck) => { counts[ck] = (counts[ck] || 0) + 1; });
        let curY = baseLineY;
        const segList = [];
        const segs = segOrder.filter((ck) => counts[ck]).map((ck) => {
          const cnt = counts[ck];
          const h = Math.max(2, (cnt / yMax) * chartH);
          curY -= h;
          segList.push({ y: curY, h });
          const label = `${segName[ck]}: ${cnt}`;
          return `<rect class="act-seg" x="${x}" y="${curY.toFixed(1)}" width="${barW}" height="${h.toFixed(1)}" fill="${segColor[ck]}" style="--c:${segColor[ck]}" data-color="${ck}" tabindex="0" role="button" aria-label="${label}"><title>${label}</title></rect>`;
        }).join('');

        const totalH = Math.max(0, baseLineY - curY);
        if (totalH <= 0) {
          return `<g class="act-day"><rect class="act-col" x="${x - 10}" y="${topY - 12}" width="${barW + 20}" height="${baseLineY - topY + 12}" rx="12"></rect></g>`;
        }

        const pillR = Math.min(22, barW / 2, totalH / 2);
        const clipId = `act-pill-${dIdx}`;
        defsParts.push(`<clipPath id="${clipId}"><rect x="${x}" y="${curY.toFixed(1)}" width="${barW}" height="${totalH.toFixed(1)}" rx="${pillR.toFixed(1)}" ry="${pillR.toFixed(1)}"></rect></clipPath>`);

        const glossH = Math.max(4, Math.min(20, totalH - 16));
        const glossSvg = totalH >= 18
          ? `<rect x="${x + 6}" y="${(curY + 8).toFixed(1)}" width="4.5" height="${glossH.toFixed(1)}" rx="2.25" fill="rgba(255,255,255,0.65)"></rect>` +
            (totalH >= 46 ? `<circle cx="${x + 8.25}" cy="${(curY + 12 + glossH).toFixed(1)}" r="2" fill="rgba(255,255,255,0.55)"></circle>` : '')
          : '';

        // Place the kawaii face safely inside the topmost tall segment (never straddling a seam)
        const topTallSeg = [...segList].reverse().find((s) => s.h >= 22);
        const faceY = topTallSeg
          ? topTallSeg.y + Math.min(18, topTallSeg.h * 0.5)
          : curY + Math.min(20, Math.max(12, totalH * 0.35));
        const faceSvg = totalH >= 28
          ? `<g class="act-kawaii-face">` +
            `<ellipse cx="${cx - 11}" cy="${(faceY + 2.8).toFixed(1)}" rx="2.8" ry="1.5" fill="#fb7185" opacity="0.58"></ellipse>` +
            `<ellipse cx="${cx + 11}" cy="${(faceY + 2.8).toFixed(1)}" rx="2.8" ry="1.5" fill="#fb7185" opacity="0.58"></ellipse>` +
            `<circle cx="${cx - 7}" cy="${faceY.toFixed(1)}" r="2.3" fill="#1e293b"></circle>` +
            `<circle cx="${cx - 7.7}" cy="${(faceY - 0.8).toFixed(1)}" r="0.8" fill="#ffffff"></circle>` +
            `<circle cx="${cx + 7}" cy="${faceY.toFixed(1)}" r="2.3" fill="#1e293b"></circle>` +
            `<circle cx="${cx + 6.3}" cy="${(faceY - 0.8).toFixed(1)}" r="0.8" fill="#ffffff"></circle>` +
            `<path d="M${cx - 3.4} ${(faceY + 1.4).toFixed(1)} Q${cx - 1.7} ${(faceY + 3.8).toFixed(1)} ${cx} ${(faceY + 1.8).toFixed(1)} Q${cx + 1.7} ${(faceY + 3.8).toFixed(1)} ${cx + 3.4} ${(faceY + 1.4).toFixed(1)}" fill="none" stroke="#1e293b" stroke-width="1.45" stroke-linecap="round"></path>` +
            `</g>`
          : '';

        const spCol = sparkleColors[dIdx % sparkleColors.length];
        const spX = dIdx % 2 === 0 ? x - 6 : x + barW + 5;
        const spY = Math.max(16, curY - 7);
        const sparkleSvg = `<path d="M${spX} ${spY - 4.5} L${spX + 1.3} ${spY - 1.3} L${spX + 4.5} ${spY} L${spX + 1.3} ${spY + 1.3} L${spX} ${spY + 4.5} L${spX - 1.3} ${spY + 1.3} L${spX - 4.5} ${spY} L${spX - 1.3} ${spY - 1.3} Z" fill="${spCol}" opacity="0.85"></path>`;

        return `<g class="act-day">` +
          `<rect class="act-col" x="${x - 10}" y="${topY - 12}" width="${barW + 20}" height="${baseLineY - topY + 12}" rx="12"></rect>` +
          `<g clip-path="url(#${clipId})">${segs}</g>` +
          `<g pointer-events="none">${glossSvg}<rect class="act-pill-outline" x="${x}" y="${curY.toFixed(1)}" width="${barW}" height="${totalH.toFixed(1)}" rx="${pillR.toFixed(1)}" ry="${pillR.toFixed(1)}" fill="none" stroke-width="1.4"></rect>${faceSvg}${sparkleSvg}</g>` +
          `</g>`;
      }).join('');

      const labelsSvg = dayBuckets.map((b, idx) =>
        `<text x="${xPositions[idx] + 24}" y="208" text-anchor="middle"${idx === 6 ? ' fill="#fff"' : ''}>${b.label}</text>`
      ).join('');

      actSvg.innerHTML =
        `<defs>${defsParts.join('')}</defs>` +
        `<g stroke="rgba(255,255,255,.12)" stroke-dasharray="3 4"><path d="M28 180H710M28 114H710M28 48H710"></path></g>` +
        `<g fill="#a9aedb" font-size="12" font-family="Quicksand" font-weight="600">` +
        `<text x="6" y="184">0</text><text x="6" y="118">${yMid}</text><text x="6" y="52">${yMax}</text>` +
        labelsSvg +
        `</g>` +
        `<g>${barsSvg}</g>`;
    }

    const rhythmBars = $('#ov-rhythm-bars');
    const rhythmPeak = $('#ov-rhythm-peak');
    const maxHourCnt = Math.max(...hourCounts, 0);
    let busiestHour = 0;
    hourCounts.forEach((cnt, hr) => {
      if (cnt > hourCounts[busiestHour]) busiestHour = hr;
    });
    if (rhythmPeak) {
      if (maxHourCnt === 0) {
        rhythmPeak.textContent = 'No activity yet';
      } else {
        const h12 = busiestHour % 12 === 0 ? 12 : busiestHour % 12;
        const ampm = busiestHour < 12 ? 'AM' : 'PM';
        rhythmPeak.textContent = `Busiest: ${h12} ${ampm}`;
      }
    }
    if (rhythmBars) {
      const rhythmSvg = rhythmBars.closest('svg');
      const targetSvg = rhythmSvg || rhythmBars;
      const barsHtml = hourCounts.map((cnt, hr) => {
        const x = 4 + hr * 20;
        const h = maxHourCnt === 0 || cnt === 0 ? 2 : Math.max(8, Math.round((cnt / maxHourCnt) * 100));
        const y = 116 - h;
        const isPeak = maxHourCnt > 0 && hr === busiestHour;
        return isPeak
          ? `<rect x="${x}" y="${y}" width="12" height="${h}" rx="3" fill="url(#ln)" filter="url(#gw)"></rect>`
          : `<rect x="${x}" y="${y}" width="12" height="${h}" rx="3" fill="#8f95c8"></rect>`;
      }).join('');
      if (rhythmSvg) {
        rhythmSvg.innerHTML = `<g id="ov-rhythm-bars">${barsHtml}</g>`;
      }
    }

    // Update Lantern widget preview thumbnails
    const lanternPreview = $('#ov-lantern-preview');
    if (lanternPreview) {
      const capturedImages = mediaLibraryItems.filter(x => x.dataUrl || x.previewGradient);
      if (capturedImages.length > 0) {
        lanternPreview.innerHTML = capturedImages.slice(0, 3).map((item) => {
          const bg = item.dataUrl ? `url(${item.dataUrl}) center/cover no-repeat` : (item.previewGradient || 'linear-gradient(135deg,#3b3a8f,#ffc2d1)');
          return `<div style="flex:1;height:86px;border-radius:16px;background:${bg};box-shadow:0 0 28px rgba(255,213,122,.35)"></div>`;
        }).join('');
      }
    }
  }

  // --- 4c. Media Library Management ---
  let mediaFilter = 'all';
  let selectedMediaId = '1';
  let mediaLibraryItems = [
    {
      id: '1',
      type: 'snip',
      title: 'Newsletter hero',
      source: 'www.sendx.io',
      dims: '612 × 340',
      time: '14:02',
      url: 'https://www.sendx.io/what-is-a-newsletter',
      previewGradient: 'linear-gradient(135deg,#3b3a8f,#ffc2d1)'
    },
    {
      id: '2',
      type: 'upload',
      title: 'diagram.png',
      source: 'From device',
      dims: '800 × 520',
      time: '13:30',
      url: '',
      previewGradient: 'linear-gradient(135deg,#1f6f6b,#b7efc5)'
    }
  ];

  function formatMediaTimestamp(ts) {
    const num = Number(ts);
    const date = Number.isFinite(num) && num > 0 ? new Date(num) : new Date();
    return date.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  let stagedPlacementId = null;

  function loadMediaLibrary() {
    if (globalThis.chrome?.storage?.local) {
      chrome.storage.local.get(null, (res) => {
        const loaded = Array.isArray(res.quillnest_media_library)
          ? res.quillnest_media_library.map((m) => ({
            ...m,
            time: m.createdAt ? formatMediaTimestamp(m.createdAt) : (m.time || formatMediaTimestamp(Date.now()))
          }))
          : [];
        const seenIds = new Set(loaded.map((m) => String(m.id)));
        const seenUrls = new Set(loaded.map((m) => m.dataUrl).filter(Boolean));

        const addImageRecord = (img, idx, fallbackUrl = '') => {
          if (!img) return;
          const dataUrl = img.dataUrl || img.source || '';
          const id = String(img.id || `${Date.now()}_${idx}`);
          if (seenIds.has(id) || (dataUrl && seenUrls.has(dataUrl))) return;
          seenIds.add(id);
          if (dataUrl) seenUrls.add(dataUrl);
          let host = 'web page';
          try {
            if (img.url || fallbackUrl) host = new URL(img.url || fallbackUrl).hostname || 'web page';
          } catch { }
          loaded.unshift({
            id,
            type: 'snip',
            name: img.name || '',
            title: img.name || img.title || img.caption || `Web snip (${host})`,
            source: host,
            dims: `${Math.round(img.width || 600)} × ${Math.round(img.height || 340)}`,
            createdAt: Number(img.createdAt || img.timestamp || Date.now()),
            time: formatMediaTimestamp(img.createdAt || img.timestamp || Date.now()),
            url: img.url || fallbackUrl,
            dataUrl
          });
        };

        if (Array.isArray(res.quillnest_images)) {
          res.quillnest_images.forEach((img, idx) => addImageRecord(img, idx));
        }

        Object.entries(res || {}).forEach(([k, val]) => {
          if (k.startsWith('image_notes_') && Array.isArray(val)) {
            const pageUrl = k.slice('image_notes_'.length);
            val.forEach((img, idx) => addImageRecord(img, idx, pageUrl));
          }
        });

        if (loaded.length > 0 || Array.isArray(res.quillnest_media_library)) {
          mediaLibraryItems = loaded;
        }
        renderMediaLibrary();
      });
    }
  }

  function saveMediaLibrary() {
    if (globalThis.chrome?.storage?.local) {
      chrome.storage.local.set({ quillnest_media_library: mediaLibraryItems });
    }
  }

  function renderMediaLibrary() {
    const allCnt = mediaLibraryItems.length;
    const snipCnt = mediaLibraryItems.filter(m => m.type === 'snip').length;
    const uploadCnt = mediaLibraryItems.filter(m => m.type === 'upload').length;
    const mfAll = $('#mf-cnt-all'); if (mfAll) mfAll.textContent = allCnt;
    const mfSnip = $('#mf-cnt-snip'); if (mfSnip) mfSnip.textContent = snipCnt;
    const mfUpload = $('#mf-cnt-upload'); if (mfUpload) mfUpload.textContent = uploadCnt;

    const mediaQ = ($('#q')?.value || '').trim().toLowerCase();
    const filtered = mediaLibraryItems.filter((m) => {
      if (mediaFilter !== 'all' && m.type !== mediaFilter) return false;
      if (!mediaQ) return true;
      return `${m.name || ''} ${m.title || ''} ${m.source || ''} ${m.url || ''} ${m.type || ''} ${m.time || ''}`.toLowerCase().includes(mediaQ);
    });
    const grid = $('#media-cards-grid');
    if (!grid) return;

    if (filtered.length === 0) {
      grid.innerHTML = `<p class="mu" style="grid-column:1/-1;padding:24px;text-align:center">No media found in this view. Drop an image or snip from a page!</p>`;
    } else {
      grid.innerHTML = filtered.map((item) => {
        const isSelected = item.id === selectedMediaId;
        const bg = item.dataUrl ? `url(${item.dataUrl}) center/cover no-repeat` : (item.previewGradient || 'linear-gradient(135deg,#3b3a8f,#ffc2d1)');
        const chipLabel = item.type === 'snip' ? 'Snip' : 'Upload';
        return (
          `<div class="gl media-card-item ${isSelected ? 'selected' : ''}" data-mid="${item.id}" draggable="true" style="padding:12px;cursor:grab;">` +
          `<div style="height:170px;border-radius:16px;background:${bg};position:relative;background-size:cover;background-position:center">` +
          `<span class="ch" style="position:absolute;left:10px;top:10px;background:rgba(7,9,20,.72);height:26px;font-size:12px;color:#fff;border:none">${chipLabel}</span>` +
          `</div>` +
          `<p style="font-weight:600;font-size:14px;margin-top:10px;margin-bottom:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${item.title}</p>` +
          `<p class="mu" style="margin-top:2px;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${item.source} · ${item.dims} · ${item.time}</p>` +
          `</div>`
        );
      }).join('');
    }

    // Update selected bar & preview pane
    const selectedItem = mediaLibraryItems.find(m => m.id === selectedMediaId) || mediaLibraryItems[0];
    if (selectedItem) {
      selectedMediaId = selectedItem.id;
      const smTitle = $('#sm-title'); if (smTitle) smTitle.textContent = `Selected: ${selectedItem.name || selectedItem.title}`;
      const mockUrl = $('#mock-browser-url'); if (mockUrl) mockUrl.textContent = selectedItem.url || `${selectedItem.source}/page`;
      const fpcName = $('#fpc-name'); if (fpcName) fpcName.textContent = selectedItem.name || selectedItem.title;
      const fpcThumb = $('#fpc-thumb');
      if (fpcThumb) {
        if (selectedItem.dataUrl) {
          fpcThumb.style.background = `url(${selectedItem.dataUrl}) center/cover no-repeat`;
        } else {
          fpcThumb.style.background = selectedItem.previewGradient || 'linear-gradient(135deg,#3b3a8f,#ffc2d1)';
        }
      }
    }
    const stagedItem = stagedPlacementId ? mediaLibraryItems.find(m => m.id === stagedPlacementId) : null;
    renderPlacementPreview(stagedItem || null);
  }

  function renderPlacementPreview(item) {
    const zone = $('#drop-placement-zone');
    if (!zone) return;
    if (!item) {
      zone.style.padding = '';
      zone.innerHTML = '<p style="font-weight:600;color:#cfc8ff;margin:0">Drop an image here to preview</p>';
      return;
    }
    const previewVisual = item.dataUrl
      ? `<img src="${item.dataUrl}" alt="${item.name || item.title}" style="max-width:100%;max-height:132px;border-radius:10px;object-fit:contain;box-shadow:0 8px 20px rgba(0,0,0,0.35)" />`
      : `<div style="width:100%;height:110px;border-radius:10px;background:${item.previewGradient || 'linear-gradient(135deg,#3b3a8f,#ffc2d1)'}"></div>`;
    zone.style.padding = '12px';
    zone.innerHTML =
      `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;text-align:center">` +
      previewVisual +
      `<div style="font-size:12px;font-weight:700;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${item.name || item.title}</div>` +
      `<div class="mu" style="font-size:11px">${item.source} · ${item.dims} · ${item.time}</div>` +
      `<div style="display:flex;gap:8px;margin-top:2px">` +
      `<button type="button" id="btn-push-staged-image" class="bt p" style="height:32px;padding:0 14px;font-size:12px">Push to Web Page</button>` +
      `<button type="button" id="btn-clear-staged-image" class="bt" style="height:32px;padding:0 12px;font-size:12px">Clear</button>` +
      `</div>` +
      `</div>`;
    zone.querySelector('#btn-push-staged-image')?.addEventListener('click', (e) => {
      e.stopPropagation();
      placeMediaItemOnPage(item);
    });
    zone.querySelector('#btn-clear-staged-image')?.addEventListener('click', (e) => {
      e.stopPropagation();
      stagedPlacementId = null;
      renderPlacementPreview(null);
    });
  }

  // Media Library Event Handlers
  const mediaGrid = $('#media-cards-grid');
  if (mediaGrid) {
    mediaGrid.onclick = (e) => {
      const card = e.target.closest('.media-card-item');
      if (card && card.dataset.mid) {
        selectedMediaId = card.dataset.mid;
        stagedPlacementId = card.dataset.mid;
        renderMediaLibrary();
      }
    };
    mediaGrid.ondragstart = (e) => {
      const card = e.target.closest('.media-card-item');
      if (!card || !card.dataset.mid) return;
      selectedMediaId = card.dataset.mid;
      e.dataTransfer?.setData('text/plain', card.dataset.mid);
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy';
    };
  }

  const mediaFilters = $('#media-filters');
  if (mediaFilters) {
    mediaFilters.onclick = (e) => {
      const btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      mediaFilter = btn.dataset.filter;
      $$('#media-filters button').forEach((b) => b.classList.toggle('on', b === btn));
      renderMediaLibrary();
    };
  }

  function addImageFileToMediaLibrary(file, fallbackName = 'Uploaded image') {
    if (!file || !String(file.type || '').startsWith('image/')) return false;
    const rawName = file.name || `${fallbackName}-${Date.now()}.png`;
    const defaultName = rawName.replace(/\.[^.]+$/, '');
    const enteredName = typeof window.prompt === 'function'
      ? window.prompt('Enter a name for this image before saving to Media:', defaultName)
      : defaultName;
    if (enteredName === null) {
      toast('Image upload cancelled');
      return false;
    }
    const cleanName = enteredName.trim() || defaultName;
    const reader = new FileReader();
    reader.onload = (re) => {
      const dataUrl = re.target?.result;
      if (typeof dataUrl !== 'string') return;
      const img = new Image();
      img.onload = () => {
        const now = Date.now();
        const newItem = {
          id: String(now),
          type: 'upload',
          name: cleanName,
          title: cleanName,
          source: 'From device',
          dims: `${img.naturalWidth || 800} × ${img.naturalHeight || 520}`,
          createdAt: now,
          time: formatMediaTimestamp(now),
          url: '',
          dataUrl
        };
        mediaLibraryItems.unshift(newItem);
        selectedMediaId = newItem.id;
        stagedPlacementId = newItem.id;
        saveMediaLibrary();
        draw();
        toast(`Saved "${cleanName}" to Media Library — ready in preview!`);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    return true;
  }

  // Upload button & File Input
  const btnMediaUpload = $('#btn-media-upload');
  const mediaFileInput = $('#media-file-input');
  if (btnMediaUpload && mediaFileInput) {
    btnMediaUpload.onclick = () => mediaFileInput.click();
    mediaFileInput.onchange = (e) => {
      const file = e.target.files?.[0];
      if (file) {
        addImageFileToMediaLibrary(file);
        mediaFileInput.value = '';
      }
    };
  }

  // Dropzone drag & drop + click + Ctrl+V paste
  const dropzone = $('#media-dropzone');
  if (dropzone) {
    dropzone.onclick = () => mediaFileInput?.click();
    dropzone.ondragenter = (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    };
    dropzone.ondragover = (e) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      dropzone.classList.add('drag-over');
    };
    dropzone.ondragleave = (e) => {
      if (!dropzone.contains(e.relatedTarget)) {
        dropzone.classList.remove('drag-over');
      }
    };
    dropzone.ondrop = (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
      let file = Array.from(e.dataTransfer?.files || []).find((f) => String(f.type || '').startsWith('image/'));
      if (!file && e.dataTransfer?.items) {
        const imgItem = Array.from(e.dataTransfer.items).find((it) => it.kind === 'file' && String(it.type || '').startsWith('image/'));
        if (imgItem) file = imgItem.getAsFile();
      }
      if (file) {
        addImageFileToMediaLibrary(file);
      } else {
        toast('Please drop an image file (PNG, JPG, WebP, GIF).');
      }
    };
  }

  document.addEventListener('paste', (e) => {
    const vmEl = $('#vm');
    if (!vmEl || vmEl.hidden) return;
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((it) => String(it.type || '').startsWith('image/'));
    if (imgItem) {
      const file = imgItem.getAsFile();
      if (file) {
        e.preventDefault();
        addImageFileToMediaLibrary(file, 'Pasted image');
      }
    }
  });

  // Action Bar Buttons
  const btnSmCopy = $('#btn-sm-copy');
  if (btnSmCopy) {
    btnSmCopy.onclick = () => {
      const item = mediaLibraryItems.find(m => m.id === selectedMediaId);
      if (item) {
        if (item.dataUrl) {
          try {
            navigator.clipboard.writeText(item.dataUrl);
            toast('Image data copied to clipboard');
          } catch (e) {
            toast('Copied image title to clipboard');
          }
        } else {
          toast(`Copied "${item.title}" to clipboard`);
        }
      }
    };
  }

  const btnSmDelete = $('#btn-sm-delete');
  if (btnSmDelete) {
    btnSmDelete.onclick = () => {
      const idx = mediaLibraryItems.findIndex(m => m.id === selectedMediaId);
      if (idx !== -1) {
        const deleted = mediaLibraryItems.splice(idx, 1)[0];
        selectedMediaId = mediaLibraryItems[0]?.id || '';
        saveMediaLibrary();
        draw();
        toast(`Deleted "${deleted.title}"`);
      }
    };
  }

  const btnSmDownload = $('#btn-sm-download');
  if (btnSmDownload) {
    btnSmDownload.onclick = () => {
      const item = mediaLibraryItems.find(m => m.id === selectedMediaId);
      if (item && item.dataUrl) {
        const a = document.createElement('a');
        a.href = item.dataUrl;
        a.download = (item.title || 'image').replace(/[^a-zA-Z0-9_\.-]/g, '_');
        a.click();
        toast(`Downloading ${item.title}`);
      } else {
        toast(`Downloaded preview for ${item?.title || 'image'}`);
      }
    };
  }

  function sendToActivePage(message, successMessage) {
    if (!globalThis.chrome?.tabs?.query) return;

    chrome.tabs.query({}, (tabs) => {
      // The dashboard is itself a chrome-extension tab, so the active tab may
      // have no content script. Target the most recently used web page instead.
      const webTabs = (tabs || []).filter((tab) => tab.id != null && /^https?:/i.test(tab.url || ''));
      if (webTabs.length === 0) {
        toast('Open a web page first, then try again.');
        return;
      }

      const tab = webTabs.reduce((latest, candidate) => (
        (candidate.lastAccessed || 0) > (latest.lastAccessed || 0) ? candidate : latest
      ), webTabs[0]);

      const sendMessage = () => {
        chrome.tabs.sendMessage(tab.id, message, (response) => {
          if (chrome.runtime.lastError) {
            toast('Reload the web page, then try again.');
          } else if (response?.error) {
            toast(response.error);
          } else if (successMessage) {
            toast(successMessage);
          }
        });
      };

      if (tab.active) {
        sendMessage();
      } else {
        chrome.tabs.update(tab.id, { active: true }, () => {
          if (chrome.runtime.lastError) {
            toast('That web page is no longer available. Open a page and try again.');
            return;
          }
          const focusWindow = globalThis.chrome?.windows?.update;
          if (tab.windowId != null && focusWindow) {
            focusWindow(tab.windowId, { focused: true }, sendMessage);
          } else {
            sendMessage();
          }
        });
      }
    });
  }

  function placeMediaItemOnPage(item) {
    if (!item || !item.dataUrl) {
      toast('Select an image with valid image data to place on the page.');
      return;
    }
    sendToActivePage({
      type: 'PLACE_IMAGE',
      dataUrl: item.dataUrl,
      title: item.name || item.title || 'Image'
    }, `Placing "${item.name || item.title || 'Image'}" onto active page`);
  }

  const btnSmPlace = $('#btn-sm-place');
  if (btnSmPlace) {
    btnSmPlace.onclick = () => {
      const item = mediaLibraryItems.find(m => m.id === selectedMediaId);
      if (item) {
        placeMediaItemOnPage(item);
      }
    };
  }

  const dropPlacementZone = $('#drop-placement-zone') || $('#page-placement-preview');
  if (dropPlacementZone) {
    dropPlacementZone.ondragover = (e) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      dropPlacementZone.classList.add('drag-over');
    };
    dropPlacementZone.ondragleave = () => {
      dropPlacementZone.classList.remove('drag-over');
    };
    dropPlacementZone.ondrop = (e) => {
      e.preventDefault();
      dropPlacementZone.classList.remove('drag-over');
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (re) => {
          const cleanName = file.name.replace(/\.[^.]+$/, '');
          const now = Date.now();
          const newItem = {
            id: String(now),
            type: 'upload',
            name: cleanName,
            title: file.name,
            source: 'From device',
            dims: '800 × 520',
            createdAt: now,
            time: formatMediaTimestamp(now),
            url: '',
            dataUrl: re.target.result
          };
          mediaLibraryItems.unshift(newItem);
          selectedMediaId = newItem.id;
          stagedPlacementId = newItem.id;
          saveMediaLibrary();
          renderMediaLibrary();
          toast('Preview ready — click "Push to Web Page" to place it on the website!');
        };
        reader.readAsDataURL(file);
        return;
      }

      const mid = e.dataTransfer?.getData('text/plain') || selectedMediaId;
      const item = mediaLibraryItems.find(m => m.id === mid) || mediaLibraryItems.find(m => m.id === selectedMediaId);
      if (item) {
        selectedMediaId = item.id;
        stagedPlacementId = item.id;
        renderMediaLibrary();
        toast(`Preview ready for "${item.name || item.title}" — click "Push to Web Page"!`);
      }
    };
  }

  // Button to open media from overview card
  const btnOpenMedia = $('#btn-open-media');
  if (btnOpenMedia) {
    btnOpenMedia.onclick = () => goTab('m');
  }

  // Button to snip from page inside media library
  const btnMediaSnip = $('#btn-media-snip');
  if (btnMediaSnip) {
    btnMediaSnip.onclick = () => {
      sendToActivePage(
        { type: 'START_SNIP' },
        'Snip tool ready on web page. Drag across any area to capture.'
      );
    };
  }

  // Time range pills on Overview card
  $$('.ov-time-pill button').forEach((btn) => {
    btn.onclick = () => {
      $$('.ov-time-pill button').forEach((b) => b.classList.toggle('on', b === btn));
      toast(`Showing ${btn.textContent} trend metrics`);
    };
  });
  loadMediaLibrary();

  // --- 5. Zoom Inspector Modal ---
  let zoomActivePetalIndex = null;

  function renderZoomRows(pageIndex, activePetalIndex = null) {
    const s = S[pageIndex];
    if (!s) return '';

    if (!s[2] || s[2].length === 0) {
      return `<p style="opacity:0.6;font-size:13px;padding:8px">No marks on this page yet.</p>`;
    }

    // Build items with original index k
    const items = s[2].map((c, k) => ({
      c,
      k,
      text: snip(pageIndex, k),
      isClickedPetal: activePetalIndex !== null && k === activePetalIndex,
      isSameColor: activePetalIndex !== null && c === s[2][activePetalIndex]
    }));

    let filterBanner = '';
    if (activePetalIndex !== null && s[2][activePetalIndex] !== undefined) {
      const activeColor = s[2][activePetalIndex];
      const colorHex = C[activeColor] || '#ffe066';
      const colorName = CN[activeColor] || 'Selected';
      const colorCount = items.filter((it) => it.isSameColor).length;
      filterBanner =
        `<div class="zoom-filter-banner" style="--fc:${colorHex}">` +
        `<span>✦ <strong>${colorName}</strong> highlights brought to top (${colorCount})</span>` +
        `<button class="zoom-clear-filter" data-a="reset-zoom-filter" type="button">Show all</button>` +
        `</div>`;

      // Sort: clicked petal first (score 0), then same color (score 1), then other colors (score 2)
      items.sort((a, b) => {
        const scoreA = a.isClickedPetal ? 0 : a.isSameColor ? 1 : 2;
        const scoreB = b.isClickedPetal ? 0 : b.isSameColor ? 1 : 2;
        if (scoreA !== scoreB) return scoreA - scoreB;
        return a.k - b.k;
      });
    }

    const rowsHtml = items
      .map((item) => {
        const isBacklit = item.isSameColor;
        const isPrimary = item.isClickedPetal;
        const backlitClasses = isBacklit ? ` backlit${isPrimary ? ' primary-clicked' : ''}` : '';
        const backlitStyle = isBacklit ? ` style="--row-color:${C[item.c]}"` : '';
        const tag = isPrimary
          ? `<span class="backlit-tag">✦ Clicked Petal</span>`
          : isBacklit
            ? `<span class="backlit-tag">● Backlit</span>`
            : '';

        return (
          `<div class="row${backlitClasses}" data-i="${item.k}"${backlitStyle}>` +
          `<span class="dot" style="background:${C[item.c]}" title="Color: ${CN[item.c] || ''}"></span>` +
          `<span class="rt">${item.text}${tag}</span>` +
          `<button class="mini" data-a="copy" type="button">Copy</button>` +
          `<button class="mini" data-a="del" type="button">Delete</button>` +
          `</div>`
        );
      })
      .join('');

    return filterBanner + `<div class="zoom-rows-list" id="zoom-rows-list">${rowsHtml}</div>`;
  }

  function updateZoomHighlights(pageIndex, activePetalIndex) {
    // 1. Update petal selected state on SVG
    $$('#zc .pt').forEach((p) => {
      const isSel = activePetalIndex !== null && Number(p.dataset.i) === activePetalIndex;
      p.classList.toggle('selected', isSel);
    });

    // 2. Re-render the highlights container
    const container = $('#zoom-highlights-container');
    if (container) {
      container.innerHTML = renderZoomRows(pageIndex, activePetalIndex);
      container.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function zoom(pageIndex, activePetalIndex = null) {
    curFlowerIndex = pageIndex;
    zoomActivePetalIndex = activePetalIndex;
    const s = S[pageIndex];
    const zc = $('#zc');
    if (!zc) return;

    let textNotesHtml = '';
    if (s._textNotes && s._textNotes.length > 0) {
      const paperClasses = ['paper-cream', 'paper-rose', 'paper-mint', 'paper-blue', 'paper-lavender'];
      textNotesHtml =
        `<div class="zoom-notes-sec">` +
        `<div class="zoom-sec-title"><span>🦋 Text Notes (${s._textNotes.length})</span></div>` +
        `<div class="zoom-notes-grid">` +
        s._textNotes
          .map((tn, tIdx) => {
            const pClass = tn.paperColor || paperClasses[tIdx % paperClasses.length];
            return (
              `<div class="zoom-paper-note ${pClass}">` +
              `<div class="paper-tape"></div>` +
              `<p class="paper-text">${tn.text || ''}</p>` +
              `</div>`
            );
          })
          .join('') +
        `</div>` +
        `</div>`;
    }

    let imageSnipsHtml =
      `<div class="zoom-snips-sec">` +
      `<div class="zoom-sec-title" style="display:flex;align-items:center;justify-content:space-between">` +
      `<span>🏮 Captured Image Snips (${(s._imageNotes || []).length})</span>` +
      `<button class="zoom-img-btn upload" data-img-action="upload" type="button" style="background:var(--acc);color:var(--onacc);border:none;padding:5px 14px;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer">＋ Upload Image</button>` +
      `</div>` +
      (s._imageNotes && s._imageNotes.length > 0
        ? `<div class="zoom-images-grid">` +
        s._imageNotes
          .map(
            (img, imgIdx) =>
              `<div class="zoom-img-card" data-img-id="${img.id}">` +
              `<img class="zoom-img-thumb" src="${img.source || img.dataUrl || ''}" alt="Image snip" title="Click to view full image" data-img-action="view" data-img-idx="${imgIdx}" />` +
              `<div class="zoom-img-meta">` +
              `<span>${Math.round(img.width || 0)}×${Math.round(img.height || 0)}</span>` +
              `<div style="display:flex;gap:4px">` +
              `<button class="zoom-img-btn" data-img-action="view" data-img-idx="${imgIdx}" type="button">View</button>` +
              `<button class="zoom-img-btn" data-img-action="del" data-img-id="${img.id}" type="button">Delete</button>` +
              `</div>` +
              `</div>` +
              `</div>`
          )
          .join('') +
        `</div>`
        : `<div class="zoom-img-empty" style="padding:16px;text-align:center;color:var(--soft);font-size:13px"><p style="margin:0">No image notes yet. Click "+ Upload Image" or crop areas on web pages.</p></div>`
      ) +
      `</div>`;

    const highlightsContainerHtml =
      `<div class="zoom-highlights-container" id="zoom-highlights-container">` +
      renderZoomRows(pageIndex, zoomActivePetalIndex) +
      `</div>`;

    zc.innerHTML =
      `<div class="zf">${QC.generateFlowerSvg(s[2], s[3], s[4])}</div>` +
      `<div class="zl">` +
      `<h3>${s[1]}</h3>` +
      `<small>${s[0]}</small>` +
      `<p class="lg">${s[2].length} highlights · ${s[3]} text notes · ${s[4]} image notes</p>` +
      highlightsContainerHtml +
      textNotesHtml +
      imageSnipsHtml +
      `<button class="btn g" id="zb" type="button" style="margin-top:14px">Back to dashboard</button>` +
      `</div>`;

    if (zoomActivePetalIndex !== null) {
      $$('#zc .pt').forEach((p) => {
        p.classList.toggle('selected', Number(p.dataset.i) === zoomActivePetalIndex);
      });
    }

    $('#zoom').classList.add('show');
  }

  // Bi-directional petal-to-text hover & click handlers
  function insertSanctuaryImageData(dataUrl, targetPageIndex = curFlowerIndex, successToast = '📷 Image uploaded and saved') {
    if (typeof dataUrl !== 'string') return;
    let pIdx = targetPageIndex !== null && targetPageIndex !== undefined ? targetPageIndex : (curFlowerIndex !== null ? curFlowerIndex : 0);
    let targetPage = S[pIdx];

    // If no pages exist yet, create a Sanctuary gallery page
    if (!targetPage) {
      targetPage = [
        'quillnest.local',
        'Image Gallery',
        [],
        0,
        0,
        0,
        'https://quillnest.local/gallery'
      ];
      targetPage._snippets = [];
      targetPage._imageNotes = [];
      targetPage._textNotes = [];
      S.unshift(targetPage);
      pIdx = 0;
      curFlowerIndex = 0;
    }

    const pageUrl = targetPage[6] || 'https://quillnest.local/gallery';
    const imgId = `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const imgRecord = {
      id: imgId,
      source: dataUrl,
      dataUrl: dataUrl,
      x: 100,
      y: 100,
      width: 400,
      height: 300,
      opacity: 1,
      url: pageUrl,
      createdAt: Date.now()
    };

    if (!Array.isArray(targetPage._imageNotes)) targetPage._imageNotes = [];
    targetPage._imageNotes.push(imgRecord);
    targetPage[4] = targetPage._imageNotes.length;

    if (globalThis.chrome?.storage?.local) {
      const storageKey = `image_notes_${pageUrl}`;
      chrome.storage.local.get(storageKey, (res) => {
        const list = Array.isArray(res[storageKey]) ? res[storageKey] : [];
        list.push(imgRecord);
        chrome.storage.local.set({ [storageKey]: list }, () => {
          draw();
          const zoomEl = $('#zoom');
          if (zoomEl?.classList.contains('show')) {
            zoom(pIdx);
          }
          toast(successToast);
        });
      });
    } else {
      draw();
      const zoomEl = $('#zoom');
      if (zoomEl?.classList.contains('show')) {
        zoom(pIdx);
      }
      toast(successToast);
    }
  }

  function uploadSanctuaryImage(targetPageIndex = curFlowerIndex) {
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
        insertSanctuaryImageData(ev.target?.result, targetPageIndex, '📷 Image uploaded and saved');
      };
      reader.readAsDataURL(file);
    };
    fileInput.click();
  }

  document.addEventListener('paste', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) {
      return;
    }
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((item) => item.type && item.type.startsWith('image/'));
    if (!imgItem) return;

    const file = imgItem.getAsFile();
    if (!file) return;

    e.preventDefault();
    const reader = new FileReader();
    reader.onload = (ev) => {
      insertSanctuaryImageData(ev.target?.result, curFlowerIndex, '📋 Image pasted and saved');
    };
    reader.readAsDataURL(file);
  });

  const zcEl = $('#zc');
  if (zcEl) {
    zcEl.addEventListener('pointerover', (e) => {
      const row = e.target.closest('[data-i]');
      const petal = e.target.closest('.pt:not(.gh)');
      if (row) {
        $$('#zc .pt').forEach((p) => {
          p.classList.toggle('hl', Boolean(p.dataset.i === row.dataset.i));
        });
      } else if (petal) {
        const pIdx = petal.dataset.i;
        $$('#zc .row').forEach((r) => {
          r.classList.toggle('petal-hover', r.dataset.i === pIdx);
        });
      }
    });

    zcEl.addEventListener('pointerout', (e) => {
      if (e.target.closest('.row') || e.target.closest('.pt')) {
        $$('#zc .pt.hl').forEach((p) => p.classList.remove('hl'));
        $$('#zc .row.petal-hover').forEach((r) => r.classList.remove('petal-hover'));
      }
    });

    zcEl.addEventListener('click', (e) => {
      if (e.target.id === 'zb') {
        $('#zoom').classList.remove('show');
        return;
      }

      // 🌸 Petal Click: Bring clicked petal sentence & same color group to the top with backlit
      const petal = e.target.closest('.pt:not(.gh)');
      if (petal) {
        const pIdx = Number(petal.dataset.i);
        if (!isNaN(pIdx)) {
          zoomActivePetalIndex = zoomActivePetalIndex === pIdx ? null : pIdx;
          updateZoomHighlights(curFlowerIndex, zoomActivePetalIndex);
          if (zoomActivePetalIndex !== null) {
            const activeColor = S[curFlowerIndex]?.[2]?.[pIdx];
            toast(`Showing ${CN[activeColor] || ''} highlights at the top`);
          }
        }
        return;
      }

      // 🔄 Reset Filter Button
      if (e.target.dataset.a === 'reset-zoom-filter') {
        zoomActivePetalIndex = null;
        updateZoomHighlights(curFlowerIndex, null);
        return;
      }

      // 🎯 Dot Click: Select petal and bring color to top
      if (e.target.classList.contains('dot')) {
        const row = e.target.closest('.row');
        if (row) {
          const rIdx = Number(row.dataset.i);
          if (!isNaN(rIdx)) {
            zoomActivePetalIndex = zoomActivePetalIndex === rIdx ? null : rIdx;
            updateZoomHighlights(curFlowerIndex, zoomActivePetalIndex);
          }
        }
        return;
      }

      // Handle Image Snip actions
      if (e.target.dataset.imgAction === 'upload') {
        uploadSanctuaryImage(curFlowerIndex);
        return;
      }

      if (e.target.dataset.imgAction === 'view') {
        const idx = Number(e.target.dataset.imgIdx);
        const img = S[curFlowerIndex]?._imageNotes?.[idx];
        const imgSrc = img?.source || img?.dataUrl;
        if (imgSrc) {
          const w = window.open('');
          if (w) {
            w.document.write(`<title>Quillnest Image Snip</title><body style="margin:0;background:#0f172a;display:grid;place-items:center;height:100vh"><img src="${imgSrc}" style="max-width:95vw;max-height:95vh;box-shadow:0 8px 32px rgba(0,0,0,0.5);border-radius:8px"></body>`);
          }
        }
        return;
      }

      if (e.target.dataset.imgAction === 'del') {
        const imgId = e.target.dataset.imgId;
        const pageUrl = S[curFlowerIndex]?.[6];
        if (imgId && pageUrl && globalThis.chrome?.storage?.local) {
          const storageKey = `image_notes_${pageUrl}`;
          chrome.storage.local.get(storageKey, (res) => {
            let list = Array.isArray(res[storageKey]) ? res[storageKey] : [];
            list = list.filter((item) => item.id !== imgId);
            chrome.storage.local.set({ [storageKey]: list }, () => {
              toast('Deleted image snip');
              loadDataFromStorage();
              setTimeout(() => zoom(curFlowerIndex), 80);
            });
          });
        }
        return;
      }

      const action = e.target.dataset.a;
      const row = e.target.closest('.row');
      if (!action || !row) return;
      const k = Number(row.dataset.i);

      if (action === 'copy') {
        const textToCopy = snip(curFlowerIndex, k);
        navigator.clipboard?.writeText(textToCopy).catch(() => { });
        toast('Copied snippet to clipboard');
      } else if (action === 'del') {
        const deletedColor = S[curFlowerIndex][2].splice(k, 1)[0];
        let deletedSnippet = '';
        if (S[curFlowerIndex]._snippets) {
          deletedSnippet = S[curFlowerIndex]._snippets.splice(k, 1)[0];
        }
        undoStack.push({
          type: 'highlight',
          flowerIndex: curFlowerIndex,
          k,
          color: deletedColor,
          snippet: deletedSnippet
        });
        if (zoomActivePetalIndex === k) {
          zoomActivePetalIndex = null;
        } else if (zoomActivePetalIndex !== null && zoomActivePetalIndex > k) {
          zoomActivePetalIndex--;
        }
        zoom(curFlowerIndex, zoomActivePetalIndex);
        draw();
        toast('Highlight removed (use Undo to restore)');
      }
    });
  }

  const zoomModal = $('#zoom');
  if (zoomModal) {
    zoomModal.onclick = (e) => {
      if (e.target.id === 'zoom') e.target.classList.remove('show');
    };
  }

  // --- 6. Bed Drag-and-Drop & Inline Title Editing ---
  const bedsEl = $('#beds');
  if (bedsEl) {
    bedsEl.addEventListener('click', (e) => {
      const zoomTarget = e.target.closest('[data-a="zoom"]') || e.target.closest('.sl-title') || e.target.closest('.gf');
      if (zoomTarget) {
        const flowerIdx = Number(zoomTarget.dataset.i);
        if (meadowEraseMode) {
          const removed = S.splice(flowerIdx, 1)[0];
          undoStack.push({ type: 'flower', index: flowerIdx, data: removed });
          draw();
          toast(`Erased flower "${removed[1]}" (use Undo to restore)`);
          return;
        }
        return zoom(flowerIdx);
      }

      const copyBtn = e.target.closest('[data-a="copy-url"]');
      if (copyBtn) {
        const flowerIdx = Number(copyBtn.dataset.i);
        const s = S[flowerIdx];
        if (s) {
          const targetUrl = s[0].startsWith('http') ? s[0] : `https://${s[0]}`;
          navigator.clipboard?.writeText(targetUrl).then(() => {
            toast(`Copied "${s[1]}" URL to clipboard.`);
          });
        }
        return;
      }

      const delBtn = e.target.closest('[data-a="del-page"]');
      if (delBtn) {
        const flowerIdx = Number(delBtn.dataset.i);
        const removed = S.splice(flowerIdx, 1)[0];
        undoStack.push({ type: 'flower', index: flowerIdx, data: removed });
        draw();
        toast(`Removed page "${removed[1]}" (use Undo to restore)`);
        return;
      }

      if (e.target.closest('#nb')) {
        B.push(`New bed ${B.length + 1}`);
        draw();
        persistBeds();
        const headers = $$('.bh h3');
        const lastHeader = headers[headers.length - 1];
        if (lastHeader) {
          lastHeader.focus();
          document.getSelection()?.selectAllChildren(lastHeader);
        }
      }
    });

    bedsEl.addEventListener('input', (e) => {
      const h3 = e.target.closest('h3[data-b]');
      if (h3) {
        B[Number(h3.dataset.b)] = h3.textContent.trim();
        persistBeds();
      }
    });

    let draggedFlowerIndex = null;
    bedsEl.addEventListener('dragstart', (e) => {
      const f = e.target.closest('.gf');
      if (f) draggedFlowerIndex = Number(f.dataset.i);
    });

    bedsEl.addEventListener('dragover', (e) => {
      const d = e.target.closest('.bed[data-b]');
      if (d && draggedFlowerIndex !== null) {
        e.preventDefault();
        $$('.bed').forEach((x) => x.classList.toggle('over', x === d));
      }
    });

    bedsEl.addEventListener('drop', (e) => {
      const d = e.target.closest('.bed[data-b]');
      if (d && draggedFlowerIndex !== null) {
        const targetBed = Number(d.dataset.b);
        S[draggedFlowerIndex][5] = targetBed;
        draggedFlowerIndex = null;
        draw();
        toast(`Moved flower to ${B[targetBed]}`);
      }
    });

    bedsEl.addEventListener('dragend', () => {
      draggedFlowerIndex = null;
      $$('.bed').forEach((x) => x.classList.remove('over'));
    });
  }

  // --- 6b. Tool Action Dispatcher (Eraser, Undo, Find) ---
  function triggerToolAction(toolIdx) {
    if (toolIdx !== 0) {
      fl.classList.remove('colors-bloomed');
    }
    if (toolIdx !== 4 && activeBranch === 'undo') {
      closeBranches();
    }
    if (toolIdx !== 2 && activeBranch === 'image') {
      closeBranches();
    }

    switch (toolIdx) {
      case 0: // Highlight
        closeBranches();
        meadowEraseMode = false;
        document.body.classList.remove('erase-active');
        if (open && ps[0]?.classList.contains('on')) {
          ps[0].classList.remove('on');
          $$('#quick-toolbar .quick-tool-btn').forEach((btn) => btn.classList.remove('on'));
          fl.classList.remove('colors-bloomed');
          toast('Highlighter off');
          break;
        }
        $$('#quick-toolbar .quick-tool-btn').forEach((b) => b.classList.toggle('on', b.dataset.tool === '0'));
        ps.forEach((p, idx) => p.classList.toggle('on', idx === 0));
        if (!open) setOpen(true);
        fl.classList.add('colors-bloomed');
        updateColorPetals();
        toast('Highlighter colors bloomed. Pick any color petal!');
        break;

      case 1: // Text Note
        closeBranches();
        meadowEraseMode = false;
        document.body.classList.remove('erase-active');
        if (open && ps[1]?.classList.contains('on')) {
          ps[1].classList.remove('on');
          $$('#quick-toolbar .quick-tool-btn').forEach((btn) => btn.classList.remove('on'));
          toast('Text note off');
          break;
        }
        $$('#quick-toolbar .quick-tool-btn').forEach((b) => b.classList.toggle('on', b.dataset.tool === '1'));
        ps.forEach((p, idx) => p.classList.toggle('on', idx === 1));
        goTab('j');
        toast('Text notes: view journal or add notes on web pages');
        break;

      case 2: // Find
        closeBranches();
        goTab('g');
        const qInput = $('#q');
        if (qInput) {
          qInput.focus();
          qInput.select();
        }
        toast('Type in search to find marks across your marks');
        break;

      case 3: // Image Snip (Toggle connecting branches)
        meadowEraseMode = false;
        document.body.classList.remove('erase-active');
        if (activeBranch === 'image') {
          ps[3]?.classList.remove('on');
          $$('#quick-toolbar .quick-tool-btn').forEach((btn) => btn.classList.remove('on'));
        } else {
          $$('#quick-toolbar .quick-tool-btn').forEach((b) => b.classList.toggle('on', b.dataset.tool === '3'));
          ps.forEach((p, idx) => p.classList.toggle('on', idx === 3));
        }
        toggleBranch('image');
        break;

      case 4: // Undo (Toggle connecting branches)
        meadowEraseMode = false;
        document.body.classList.remove('erase-active');
        if (activeBranch === 'undo') {
          ps[4]?.classList.remove('on');
          $$('#quick-toolbar .quick-tool-btn').forEach((btn) => btn.classList.remove('on'));
        } else {
          $$('#quick-toolbar .quick-tool-btn').forEach((b) => b.classList.toggle('on', b.dataset.tool === '4'));
          ps.forEach((p, idx) => p.classList.toggle('on', idx === 4));
        }
        toggleBranch('undo');
        break;

      case 5: // Eraser
        closeBranches();
        meadowEraseMode = !meadowEraseMode;
        document.body.classList.toggle('erase-active', meadowEraseMode);
        $$('#quick-toolbar .quick-tool-btn').forEach((b) => b.classList.toggle('on', meadowEraseMode && b.dataset.tool === '5'));
        ps.forEach((p, idx) => p.classList.toggle('on', meadowEraseMode && idx === 5));
        toast(meadowEraseMode ? 'Eraser active: click any flower or highlight to delete' : 'Eraser deactivated');
        break;

      case 6: // Meadow Garden
        closeBranches();
        goTab('g');
        break;
    }
  }

  const quickToolbar = $('#quick-toolbar');
  if (quickToolbar) {
    quickToolbar.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-tool]');
      if (!btn) return;
      const toolIdx = Number(btn.dataset.tool);
      triggerToolAction(toolIdx);
    });
  }

  // --- Top Action Bar Tools (#tb) ---
  const tb = $('#tb');
  if (tb) {
    const T_TOOLS = [
      ['Highlight', '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>', 'Highlighter ready: pick a color, then select text'],
      ['Text', '<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>', 'Text note ready: click a page to add a text note'],
      ['Image', '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>', 'Image snip ready: drag across a diagram'],
      ['Eraser', '<path d="M8 20h12M5 14l8-8 6 6-6 6H9z"/>', 'Eraser ready: select a highlight to remove it'],
      ['Undo', '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3"/>', 'Undid the last mark'],
      ['Find', '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/>', '']
    ];
    tb.innerHTML = T_TOOLS.map((t, i) => `<button data-i="${i}" class="tb ${i === 2 ? 'on' : ''}" aria-label="${t[0]}" type="button"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${t[1]}</svg><span>${t[0]}</span></button>`).join('');
    tb.onclick = (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const i = Number(btn.dataset.i);
      if (i === 5) {
        const q = $('#q');
        if (q) { q.focus(); q.select(); }
        return;
      }
      if (i < 4) {
        const on = btn.classList.contains('on');
        $$('#tb button').forEach((x) => x.classList.remove('on'));
        if (!on) btn.classList.add('on');
      }
      triggerToolAction(i);
      if (i !== 4 && T_TOOLS[i][2]) toast(T_TOOLS[i][2]);
    };
  }

  // --- 7. Search & Color Filters ---
  function handleDashboardSearch() {
    const curView = (nest.dataset.t || 'g');
    const q = (searchInput?.value || '').trim().toLowerCase();
    if (q) {
      const hasMediaMatch = mediaLibraryItems.some((m) =>
        `${m.name || ''} ${m.title || ''} ${m.source || ''} ${m.url || ''} ${m.type || ''} ${m.time || ''}`.toLowerCase().includes(q)
      );
      const hasNoteOrHighlightMatch = J.some((j) =>
        j[2] !== 'img' && `${j[0] || ''} ${j[1] || ''} ${j[2] || ''} ${j[3] || ''} ${j[4] || ''}`.toLowerCase().includes(q)
      );
      const hasAnyJournalMatch = J.some((j) =>
        `${j[0] || ''} ${j[1] || ''} ${j[2] || ''} ${j[3] || ''} ${j[4] || ''}`.toLowerCase().includes(q)
      );

      if (curView === 'm' && hasMediaMatch) {
        // stay on Media
      } else if (curView === 'j' && hasAnyJournalMatch) {
        // stay on Journal
      } else if (hasMediaMatch && !hasNoteOrHighlightMatch) {
        goTab('m');
      } else if (hasAnyJournalMatch) {
        goTab('j');
      } else if (hasMediaMatch) {
        goTab('m');
      } else if (!['g', 'j', 'm'].includes(curView)) {
        goTab('j');
      }
    }
    draw();
    renderJournal();
  }

  const searchInput = $('#q');
  if (searchInput) {
    searchInput.oninput = handleDashboardSearch;
    searchInput.onkeydown = (e) => {
      if (e.key === 'Escape') {
        searchInput.value = '';
        handleDashboardSearch();
      } else if (e.key === 'Enter') {
        handleDashboardSearch();
      }
    };
  }

  const cdsContainer = $('#cds');
  if (cdsContainer) {
    cdsContainer.innerHTML = C.map(
      (c, i) => `<button class="cd dot" data-c="${i}" style="width:22px;height:22px;border-radius:99px;background:${c};border:none;cursor:pointer;padding:0;display:inline-block" aria-label="${CN[i]} filter" type="button"></button>`
    ).join(' ');

    cdsContainer.onclick = (e) => {
      const cd = e.target.closest('.cd');
      if (!cd) return;
      const isSelected = !cd.classList.contains('on');
      $$('#cds .cd').forEach((x) => x.classList.remove('on'));
      if (isSelected) {
        cd.classList.add('on');
        nest.dataset.fc = cd.dataset.c;
        fc = Number(cd.dataset.c);
      } else {
        delete nest.dataset.fc;
        fc = null;
      }
      applyFc();
    };
  }

  const layContainer = $('#lay');
  if (layContainer) {
    layContainer.onclick = (e) => {
      const btn = e.target.closest('button[data-l]');
      if (!btn) return;
      const l = btn.dataset.l;
      nest.dataset.lay = l;
      $$('#lay button').forEach((x) => x.classList.toggle('on', x === btn));
      draw();
      persistSettings({ layoutMode: l });
    };
  }

  // Close dashboard tab
  const closeBtn = $('#x');
  if (closeBtn) {
    closeBtn.onclick = () => {
      try { window.close(); } catch (e) { }
      toast('In the extension, this closes the tab');
    };
  }

  // --- 8. Dock Tab Navigation ---
  function goTab(target) {
    $$('#dock button').forEach((x) => x.classList.toggle('on', x.dataset.t === target));
    $$('.view').forEach((v) => {
      const isTarget = v.id === 'v' + target;
      v.hidden = !isTarget;
      if (!isTarget) {
        v.style.setProperty('display', 'none', 'important');
      } else {
        v.style.removeProperty('display');
      }
    });
    $('#zoom')?.classList.remove('show');
    placeOrb();
    const views = $('#views');
    if (views) views.scrollTop = 0;
    const main = document.querySelector('.main');
    if (main) main.scrollTop = 0;
    window.scrollTo(0, 0);
  }
  function go(t) { goTab(t); }

  const dock = $('#dock');
  if (dock) {
    dock.onclick = (e) => {
      const t = e.target.closest('button[data-t]');
      if (t) goTab(t.dataset.t);
    };
  }

  // --- 9. Journal Timeline View with Interactive Graph Connection & Back-Lit Glow ---
  let activeJournalColorPriority = null;

  function getEntryColorInfo(j) {
    const c = j[2];
    const type = String(j[0] || '').toLowerCase();
    const action = String(j[1] || '').toLowerCase();
    const text = String(j[4] || '').toLowerCase();

    // 1. Image notes / lanterns: unique Luminous Cyan (#22d3ee)
    if (c === 'img' || c === 'cyan' || type.includes('image') || action.includes('image') || text.includes('lantern') || text.includes('image snip')) {
      return {
        category: 'image',
        colorName: 'cyan',
        dotColor: '#22d3ee',
        glow: 'rgba(34, 211, 238, 0.85)',
        litColor: '#22d3ee'
      };
    }

    // 2. Text notes: Luminous Pink butterfly (#ff7fa8)
    if (c === 'txt' || type.includes('text') || action.includes('text') || text.includes('🦋')) {
      return {
        category: 'text',
        colorName: 'pink',
        dotColor: '#ff7fa8',
        glow: 'rgba(255, 127, 168, 0.85)',
        litColor: '#ff7fa8'
      };
    }

    // 3. Highlight colors (0: Yellow, 1: Green, 2: Blue, 3: Pink, 4: Purple, 5: Orange)
    const colorTable = [
      { name: 'yellow', hex: '#ffe066', glow: 'rgba(255, 224, 102, 0.85)', lit: '#ffe066' },
      { name: 'green', hex: '#b7efc5', glow: 'rgba(183, 239, 197, 0.85)', lit: '#86efac' },
      { name: 'blue', hex: '#b8dcff', glow: 'rgba(184, 220, 255, 0.85)', lit: '#93c5fd' },
      { name: 'pink', hex: '#ffc2d1', glow: 'rgba(255, 194, 209, 0.85)', lit: '#ff8fb1' },
      { name: 'purple', hex: '#d8b4fe', glow: 'rgba(216, 180, 254, 0.85)', lit: '#c084fc' },
      { name: 'orange', hex: '#fed7aa', glow: 'rgba(254, 215, 170, 0.85)', lit: '#fb923c' }
    ];
    const idx = typeof c === 'number' ? c : (colorMap[c] !== undefined ? colorMap[c] : 0);
    const info = colorTable[idx] || colorTable[0];
    return {
      category: 'highlight',
      colorName: info.name,
      dotColor: info.hex,
      glow: info.glow,
      litColor: info.lit
    };
  }

  function isEntryMatchingColor(j, info, targetColor) {
    if (!targetColor) return false;
    const t = String(targetColor).toLowerCase();
    const cName = info.colorName.toLowerCase();
    const cat = info.category.toLowerCase();

    if (t === 'pink' || t === 'pk') {
      return cName === 'pink' || cat === 'text' || j[2] === 3 || j[2] === '3' || j[2] === 'txt';
    }
    if (t === 'text' || t === 'txt') {
      return cat === 'text' || cName === 'pink' || j[2] === 'txt' || String(j[0]).includes('Text');
    }
    if (t === 'image' || t === 'cyan' || t === 'img' || t === 'lantern') {
      return cat === 'image' || cName === 'cyan' || j[2] === 'img' || String(j[0]).includes('Image');
    }
    if (t === 'yellow' || t === 'yl') {
      return cName === 'yellow' || j[2] === 0 || j[2] === '0';
    }
    if (t === 'green' || t === 'gn') {
      return cName === 'green' || j[2] === 1 || j[2] === '1';
    }
    if (t === 'blue' || t === 'bl') {
      return cName === 'blue' || j[2] === 2 || j[2] === '2';
    }
    if (t === 'purple' || t === 'pr') {
      return cName === 'purple' || j[2] === 4 || j[2] === '4';
    }
    if (t === 'orange' || t === 'or') {
      return cName === 'orange' || j[2] === 5 || j[2] === '5';
    }
    if (t === 'highlights') {
      return cat === 'highlight';
    }
    return false;
  }

  function getPriorityColorHex(targetColor) {
    const t = String(targetColor).toLowerCase();
    if (t === 'yellow' || t === 'yl') return '#ffe066';
    if (t === 'green' || t === 'gn') return '#b7efc5';
    if (t === 'blue' || t === 'bl') return '#b8dcff';
    if (t === 'pink' || t === 'pk' || t === 'text') return '#ff8fb1';
    if (t === 'purple' || t === 'pr') return '#d8b4fe';
    if (t === 'orange' || t === 'or') return '#fed7aa';
    if (t === 'image' || t === 'cyan' || t === 'img') return '#22d3ee';
    return '#ffffff';
  }

  function openJournalWithColor(colorName) {
    goTab('j');
    renderJournal(colorName);
    const scrollTarget = document.querySelector('.main') || window;
    if (typeof scrollTarget.scrollTo === 'function') {
      scrollTarget.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (scrollTarget.scrollTop !== undefined) {
      scrollTarget.scrollTop = 0;
    }
    toast(`Journal: prioritized ${colorName} marks at top with back-lit glow`);
  }

  function renderJournal(priorityColor = activeJournalColorPriority) {
    activeJournalColorPriority = priorityColor;
    const jl = $('#jl');
    if (!jl) return;

    if (J.length === 0) {
      jl.innerHTML =
        `<div class="jn-empty glass">` +
        `<div class="jn-empty-icon">❀</div>` +
        `<h3>Your journal is empty</h3>` +
        `<p>Highlights, text notes, and image notes from your browsing will appear here automatically.</p>` +
        `</div>`;
      return;
    }

    const items = J.map((j, origIndex) => {
      const info = getEntryColorInfo(j);
      const matches = priorityColor ? isEntryMatchingColor(j, info, priorityColor) : false;
      return { entry: j, info, matches, origIndex };
    });

    // If a priority color is selected, sort matching items to the top!
    const journalQ = ($('#q')?.value || '').trim().toLowerCase();
    const sorted = (priorityColor
      ? [...items].sort((a, b) => {
        if (a.matches && !b.matches) return -1;
        if (!a.matches && b.matches) return 1;
        return a.origIndex - b.origIndex;
      })
      : items).filter(({ entry: j }) => {
        if (!journalQ) return true;
        return `${j[0] || ''} ${j[1] || ''} ${j[2] || ''} ${j[3] || ''} ${j[4] || ''}`.toLowerCase().includes(journalQ);
      });

    let bannerHtml = '';
    if (priorityColor) {
      const matchCount = items.filter(x => x.matches).length;
      const hex = getPriorityColorHex(priorityColor);
      bannerHtml =
        `<div class="journal-filter-banner" style="margin-bottom:16px;padding:12px 18px;border-radius:16px;background:rgba(255,255,255,0.06);border:1px solid var(--theme-card-border, rgba(255,255,255,0.14));display:flex;align-items:center;justify-content:space-between;backdrop-filter:blur(14px)">` +
        `<div style="display:flex;align-items:center;gap:10px">` +
        `<span style="width:12px;height:12px;border-radius:50%;background:${hex};box-shadow:0 0 12px ${hex}"></span>` +
        `<span style="font-size:14px;font-weight:600;color:var(--ink, #ffffff)">Prioritized ${priorityColor} marks at top (${matchCount} matching)</span>` +
        `</div>` +
        `<button id="btn-clear-journal-filter" type="button" class="bt" style="height:32px;font-size:12px;padding:0 14px;border-radius:99px;background:var(--theme-tint, rgba(255,255,255,0.12));color:var(--ink, #ffffff);border:none;cursor:pointer">Show all in order</button>` +
        `</div>`;
    }

    jl.innerHTML = bannerHtml + sorted.map(({ entry: j, info, matches }) => {
      const litClass = matches ? ' back-lit' : '';
      const litStyle = matches
        ? `style="--lit-color:${info.litColor};--lit-glow:${info.glow};"`
        : '';
      return (
        `<div class="je glass${litClass}" ${litStyle}>` +
        `<span class="dot" style="background:${info.dotColor}"></span>` +
        `<b>${j[1]}</b> <small>${j[0]} · ${j[3]}</small>` +
        `<div>${j[4]}</div>` +
        `</div>`
      );
    }).join('');

    const clearBtn = $('#btn-clear-journal-filter');
    if (clearBtn) {
      clearBtn.onclick = () => {
        renderJournal(null);
        toast('Default journal order restored');
      };
    }
  }

  // --- Graph Click Handlers (Connected to Journal with Back-Lit glow) ---
  function setupGraphClickHandlers() {
    // 1. Activity Chart (#ov-activity-chart)
    const actChart = $('#ov-activity-chart');
    if (actChart) {
      actChart.addEventListener('mouseover', (e) => {
        const seg = e.target.closest && e.target.closest('rect.act-seg');
        if (seg && seg.parentNode && seg.parentNode.lastChild !== seg) seg.parentNode.appendChild(seg);
      });
      actChart.addEventListener('keydown', (e) => {
        const seg = e.target.closest && e.target.closest('rect.act-seg');
        if (seg && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          if (seg.dataset.color) openJournalWithColor(seg.dataset.color);
        }
      });
      actChart.addEventListener('click', (e) => {
        const rect = e.target.closest('rect');
        if (!rect) return;
        const dataColor = rect.dataset.color;
        const fill = rect.getAttribute('fill') || '';
        let color = dataColor;
        if (!color) {
          if (fill.includes('hl-pk')) color = 'pink';
          else if (fill.includes('hl-yl')) color = 'yellow';
          else if (fill.includes('hl-gn')) color = 'green';
          else if (fill.includes('hl-bl')) color = 'blue';
          else if (fill.includes('hl-pr')) color = 'purple';
          else if (fill.includes('hl-or')) color = 'orange';
          else if (fill.includes('hl-img')) color = 'image';
        }
        if (color) {
          openJournalWithColor(color);
        }
      });
    }

    // 2. Mark Types Gauge Donut (#ov-gauge-chart)
    const gaugeChart = $('#ov-gauge-chart');
    if (gaugeChart) {
      gaugeChart.addEventListener('click', (e) => {
        const circle = e.target.closest('circle');
        if (!circle) return;
        const dataColor = circle.dataset.color;
        const stroke = circle.getAttribute('stroke') || '';
        const id = circle.id || '';
        let color = dataColor;
        if (!color) {
          if (id === 'ov-gauge-txt' || stroke.includes('hl-pk')) color = 'pink';
          else if (id === 'ov-gauge-img' || stroke.includes('hl-img')) color = 'image';
          else if (id === 'ov-gauge-hl-yl' || stroke.includes('hl-yl')) color = 'yellow';
          else if (id === 'ov-gauge-hl-gn' || stroke.includes('hl-gn')) color = 'green';
          else if (id === 'ov-gauge-hl-bl' || stroke.includes('hl-bl')) color = 'blue';
          else if (id === 'ov-gauge-hl-pr' || stroke.includes('hl-pr')) color = 'purple';
        }
        if (color) {
          openJournalWithColor(color);
        }
      });
    }

    // 3. Activity Chart Legend (#ov-act-legend)
    const actLegend = $('#ov-act-legend');
    if (actLegend) {
      actLegend.addEventListener('click', (e) => {
        const target = e.target.closest('[data-color], .dot, span');
        if (!target) return;
        let color = target.dataset?.color || target.title?.toLowerCase() || target.textContent?.trim().toLowerCase();
        if (color) {
          if (color.includes('image')) color = 'image';
          else if (color.includes('text')) color = 'pink';
          openJournalWithColor(color);
        }
      });
    }

    // 4. Mark Types Legend List & Colors Breakdown (#ov-mark-legend-list)
    const markLegendList = $('#ov-mark-legend-list');
    if (markLegendList) {
      markLegendList.addEventListener('click', (e) => {
        const target = e.target.closest('[data-color]');
        if (!target) return;
        const color = target.dataset.color;
        if (color) {
          openJournalWithColor(color);
        }
      });
    }

    // 5. Back-lit KPI Cards (#kp-row)
    const kpRow = $('#kp-row');
    if (kpRow) {
      kpRow.addEventListener('click', (e) => {
        const kp = e.target.closest('.kp');
        if (!kp) return;
        const kpi = kp.dataset.kpi;
        if (kpi === 'hl') {
          openJournalWithColor('yellow');
        } else if (kpi === 'txt') {
          openJournalWithColor('pink');
        } else if (kpi === 'img') {
          openJournalWithColor('image');
        } else if (kpi === 'pgs') {
          goTab('j');
          toast('Showing reading journal');
        } else if (kpi === 'cols') {
          goTab('s'); // Seeds / collections view
          toast('Showing collections');
        } else if (kpi === 'tot') {
          goTab('j');
          renderJournal(null);
          toast('Showing all marks');
        }
      });
    }
  }

  // --- 10. Seeds View (Import / Export / Clear) ---
  const expJsonBtn = $('#exp-json');
  if (expJsonBtn) {
    expJsonBtn.onclick = () => {
      const payload = {
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        gardenBeds: B,
        pages: S,
        journal: J
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quillnest-backup-${new Date().toISOString().slice(0, 10)}.quillnest`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Exported .quillnest file');
    };
  }

  function escapePrintHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildPrintableReportHtml() {
    const totalHl = S.reduce((acc, s) => acc + (s[2]?.length || 0), 0);
    const totalTxt = S.reduce((acc, s) => acc + (s[3] || 0), 0);
    const totalImg = S.reduce((acc, s) => acc + (s[4] || 0), 0);
    const exportDate = new Date().toLocaleString();

    const pagesHtml = S.length === 0
      ? '<p style="color:#64748b;font-style:italic">No highlights, text notes, or image snips saved yet.</p>'
      : S.map((s, pageIdx) => {
        const domain = escapePrintHtml(s[0] || '');
        const title = escapePrintHtml(s[1] || domain || 'Saved Page');
        const url = escapePrintHtml(s._url || '');
        const bedName = escapePrintHtml(B[s[5]] || 'Unsorted');
        const hls = (s[2] || []).map((cIdx, k) => {
          const hex = C[cIdx] || '#ffe066';
          const cName = escapePrintHtml(CN[cIdx] || 'Highlight');
          const text = escapePrintHtml(snip(pageIdx, k));
          return `<li style="margin:6px 0;padding:8px 12px;border-left:4px solid ${hex};background:#faf6ee;border-radius:6px"><span style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-right:8px">${cName}</span>${text}</li>`;
        }).join('');
        const notes = (Array.isArray(s._textNotes) ? s._textNotes : []).map((tn) => {
          const txt = escapePrintHtml(typeof tn === 'object' ? (tn.text || tn.note || '') : String(tn));
          return txt ? `<li style="margin:6px 0;padding:8px 12px;border-left:4px solid #be123c;background:#fff5f7;border-radius:6px"><span style="font-size:11px;font-weight:700;text-transform:uppercase;color:#be123c;margin-right:8px">Note</span>${txt}</li>` : '';
        }).join('');
        const imgs = (Array.isArray(s._imageNotes) ? s._imageNotes : []).map((im) => {
          const src = im?.dataUrl || im?.source || '';
          return src ? `<img src="${escapePrintHtml(src)}" style="max-width:220px;max-height:140px;border-radius:8px;border:1px solid #d7ccb9;margin:6px 8px 0 0;object-fit:cover">` : '';
        }).join('');

        return `
            <section style="margin-bottom:22px;padding:16px 18px;border:1px solid #d7ccb9;border-radius:14px;background:#ffffff;page-break-inside:avoid">
              <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;border-bottom:1px solid #efe7d4;padding-bottom:8px;margin-bottom:10px">
                <div>
                  <h2 style="margin:0;font-size:17px;color:#0f172a">${title}</h2>
                  <div style="font-size:12px;color:#64748b;margin-top:2px">${url || domain} · ${bedName}</div>
                </div>
                <div style="font-size:12px;font-weight:700;color:#1e3a8a;white-space:nowrap">${(s[2] || []).length} hl · ${s[3] || 0} notes · ${s[4] || 0} img</div>
              </div>
              ${hls ? `<ul style="list-style:none;padding:0;margin:0">${hls}</ul>` : ''}
              ${notes ? `<ul style="list-style:none;padding:0;margin:6px 0 0">${notes}</ul>` : ''}
              ${imgs ? `<div style="margin-top:8px;display:flex;flex-wrap:wrap">${imgs}</div>` : ''}
            </section>
          `;
      }).join('');

    return `<!doctype html><html><head><meta charset="utf-8"><title>Quillnest Report — ${escapePrintHtml(new Date().toISOString().slice(0, 10))}</title>
      <style>
        body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; background: #ffffff; margin: 28px; line-height: 1.5; }
        @media print { body { margin: 14mm; } }
      </style></head><body>
      <header style="border-bottom:2px solid #1e3a8a;padding-bottom:12px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:flex-end">
        <div>
          <h1 style="margin:0;font-family:'Times New Roman',Times,serif;font-size:28px;color:#0f172a">Quillnest Meadow Report</h1>
          <p style="margin:4px 0 0;font-size:13px;color:#52525b">${S.length} pages · ${totalHl} highlights · ${totalTxt} text notes · ${totalImg} image snips</p>
        </div>
        <span style="font-size:12px;color:#64748b">Exported ${escapePrintHtml(exportDate)}</span>
      </header>
      ${pagesHtml}
    </body></html>`;
  }

  const expPdfBtn = $('#exp-pdf');
  if (expPdfBtn) {
    expPdfBtn.onclick = () => {
      const reportHtml = buildPrintableReportHtml();
      const oldFrame = $('#qn-pdf-print-frame');
      if (oldFrame) oldFrame.remove();

      const iframe = document.createElement('iframe');
      iframe.id = 'qn-pdf-print-frame';
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.srcdoc = reportHtml;
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          window.print();
        }
      };
      document.body.appendChild(iframe);
      toast('Prepared Quillnest PDF report');
    };
  }

  const expHtmlBtn = $('#exp-html');
  if (expHtmlBtn) {
    expHtmlBtn.onclick = () => {
      const reportHtml = buildPrintableReportHtml();
      const blob = new Blob([reportHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quillnest-export-${new Date().toISOString().slice(0, 10)}.html`;
      a.click();
      URL.revokeObjectURL(url);
      toast('Exported standalone Quillnest HTML report');
    };
  }

  const seedDrop = $('#seed-drop');
  const seedFileInput = $('#seed-file-input');
  if (seedDrop && seedFileInput) {
    seedDrop.onclick = () => seedFileInput.click();
    seedFileInput.onchange = (e) => {
      const file = e.target.files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (re) => {
          try {
            const data = JSON.parse(re.target.result);
            if (Array.isArray(data.gardenBeds)) B = data.gardenBeds;
            if (Array.isArray(data.pages)) S = data.pages;
            if (Array.isArray(data.journal)) J = data.journal;
            draw();
            renderJournal();
            toast('Import complete.');
          } catch {
            toast('Invalid .quillnest seed file.');
          }
        };
        reader.readAsText(file);
      }
    };
  }

  const clrBtn = $('#clr');
  if (clrBtn) {
    clrBtn.onclick = async (e) => {
      if (e.target.dataset.s) {
        S = [];
        J = [];
        draw();
        renderJournal();
        if (globalThis.chrome?.storage?.local) {
          globalThis.chrome.storage.local.clear();
        }
        toast('All data cleared');
        e.target.textContent = 'Clear all';
        delete e.target.dataset.s;
      } else {
        e.target.dataset.s = '1';
        e.target.textContent = 'Click again to confirm';
        setTimeout(() => {
          e.target.textContent = 'Clear all';
          delete e.target.dataset.s;
        }, 3500);
      }
    };
  }

  // --- 11. Care View (Settings & Mindfulness) ---
  const dcContainer = $('#dc');
  if (dcContainer) {
    dcContainer.innerHTML = C.map(
      (c, i) => `<button class="cd${i ? '' : ' on'}" style="background:${c}" aria-label="${CN[i]}" type="button"></button>`
    ).join('');
    dcContainer.onclick = (e) => {
      const cd = e.target.closest('.cd');
      if (cd) {
        $$('#dc .cd').forEach((x) => x.classList.toggle('on', x === cd));
        const idx = $$('#dc .cd').indexOf(cd);
        persistSettings({ defaultColor: CN[idx]?.toLowerCase() || 'yellow' });
        toast(`Default color: ${CN[idx]}`);
      }
    };
  }

  const ovrSlider = $('#ovr');
  if (ovrSlider) {
    ovrSlider.oninput = (e) => {
      const v = Number(e.target.value);
      $('#ov').textContent = v;
      persistSettings({ maxOverlapLayers: v });
    };
  }

  const fadeSw = $('#fade-sw');
  if (fadeSw) {
    fadeSw.onchange = (e) => {
      persistSettings({ autoFadeWhileDragging: e.target.checked });
      toast(e.target.checked ? 'Fade while dragging enabled' : 'Fade while dragging disabled');
    };
  }

  const themeSw = $('#th');
  if (themeSw) {
    themeSw.checked = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme:dark)').matches : (window.matchMedia ? window.matchMedia('(prefers-color-scheme:dark)').matches : false);
    themeSw.onchange = (e) => {
      const isDark = e.target.checked;
      document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
      persistSettings({ darkTheme: isDark });
    };
  }

  // --- 11. Sky Presets & System Timing Auto-Sync ---
  let customSchedule = { sunrise: 6, sunset: 18.5 };
  let syncThemeWithSky = true;

  function parseTimeToHour(timeStr) {
    if (!timeStr) return null;
    const parts = timeStr.split(':').map(Number);
    if (isNaN(parts[0])) return null;
    return parts[0] + (isNaN(parts[1]) ? 0 : parts[1] / 60);
  }

  function getEffectiveSkyPhase() {
    return activeSky === 'auto' ? QC.getAutoSkyPhase(QC.getCurrentHour(), customSchedule) : activeSky;
  }

  const skyDisplayNames = {
    sakura: 'Sakura',
    mint: 'Mint',
    dawn: 'Dawn',
    day: 'Day (White)',
    dusk: 'Dusk',
    night: 'Night (Black)',
    auto: 'Auto'
  };

  function updateSkyBadge() {
    const badge = $('#sky-time-badge');
    const effectivePhase = getEffectiveSkyPhase();
    const d = new Date();
    const timeFormatted = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const icons = { sakura: '🌸', mint: '🍃', dawn: '🌅', day: '☀️', dusk: '🌇', night: '🌙' };
    const icon = icons[effectivePhase] || '✨';
    const phaseLabel = skyDisplayNames[effectivePhase] || (effectivePhase[0].toUpperCase() + effectivePhase.slice(1));

    if (badge) {
      if (activeSky === 'auto') {
        badge.textContent = `${icon} ${timeFormatted} · Auto (${phaseLabel})`;
      } else {
        badge.textContent = `${icon} Manual (${phaseLabel})`;
      }
    }

    // Dynamic label on Auto button
    const autoBtn = $(`#sky button[data-p="auto"]`);
    if (autoBtn) {
      autoBtn.textContent = activeSky === 'auto' ? `Auto (${phaseLabel})` : 'Auto';
    }
  }

  function applySkyPreset(phase) {
    QC.applySky(phase, nest, stars, customSchedule);

    const effectivePhase = getEffectiveSkyPhase();

    // Ensure data-ph is explicitly bound to html, body, and nest
    if (document.documentElement) document.documentElement.dataset.ph = effectivePhase;
    if (document.body) document.body.dataset.ph = effectivePhase;
    if (nest) nest.dataset.ph = effectivePhase;

    // Cleanly bind light vs dark mode for Day (White) vs Night (Black)
    const isLightDay = (effectivePhase === 'day' || effectivePhase === 'dusk');
    document.documentElement.dataset.theme = isLightDay ? 'light' : 'dark';
    if (document.body) document.body.dataset.theme = isLightDay ? 'light' : 'dark';
    if (nest) nest.dataset.theme = isLightDay ? 'light' : 'dark';

    const themeSw = $('#th');
    if (themeSw) themeSw.checked = !isLightDay;

    updateSkyBadge();
  }

  const skyContainer = $('#sky');
  if (skyContainer) {
    skyContainer.innerHTML = ['dusk', 'night']
      .map((p) => `<button data-p="${p}" class="${p === activeSky ? 'on' : ''}" type="button">${skyDisplayNames[p] || (p[0].toUpperCase() + p.slice(1))}</button>`)
      .join('');

    skyContainer.onclick = (e) => {
      const btn = e.target.closest('button[data-p]');
      if (!btn) return;
      const p = btn.dataset.p;
      activeSky = p;
      $$('#sky button').forEach((x) => x.classList.toggle('on', x === btn));
      applySkyPreset(p);
      persistSettings({ skyPhase: p });
      toast(p === 'auto' ? 'Theme set to Auto (adapts to clock) ☀️🌙' : `Theme set to ${skyDisplayNames[p] || p}`);
    };
  }

  // --- Two Customization Options ---
  // Option 1: Sync Theme with Sky Atmosphere
  const syncThemeSw = $('#sync-theme-sky');
  if (syncThemeSw) {
    syncThemeSw.onchange = (e) => {
      syncThemeWithSky = e.target.checked;
      persistSettings({ syncThemeWithSky });
      applySkyPreset(activeSky);
      toast(syncThemeWithSky ? 'Theme will now sync with sky (Light by day, Dark by night).' : 'Theme sync with sky disabled.');
    };
  }

  // Option 2: Custom Schedule Hours (Sunrise & Sunset)
  const sunriseInp = $('#sky-sunrise-time');
  const sunsetInp = $('#sky-sunset-time');

  function handleCustomScheduleChange() {
    const sH = parseTimeToHour(sunriseInp?.value);
    const nH = parseTimeToHour(sunsetInp?.value);
    if (sH !== null) customSchedule.sunrise = sH;
    if (nH !== null) customSchedule.sunset = nH;

    persistSettings({
      customSunrise: sunriseInp?.value || '06:00',
      customSunset: sunsetInp?.value || '18:30'
    });

    applySkyPreset(activeSky);
    toast('Custom sunrise & sunset schedule updated.');
  }

  if (sunriseInp) sunriseInp.onchange = handleCustomScheduleChange;
  if (sunsetInp) sunsetInp.onchange = handleCustomScheduleChange;

  // Real-time Clock Sync Loop (checks system time every 20 seconds)
  setInterval(() => {
    if (activeSky === 'auto') {
      applySkyPreset('auto');
    } else {
      updateSkyBadge();
    }
  }, 20000);

  // --- 11b. Water the Garden (2 Minute Mindful Session) & Cat Interaction ---
  const waterBtn = $('#wb');
  const breatheLabel = $('#bl');
  const hillGarden = $('#hill-garden');
  const gardenRain = $('#garden-rain');
  const catStage = $('#cat-stage');

  let wateringInterval = null;
  let wateringSecondsLeft = 0;

  function createRainDrops(count = 18) {
    if (!gardenRain) return;
    gardenRain.innerHTML = Array.from({ length: count }, () => {
      const left = Math.random() * 100;
      const delay = Math.random() * 0.85;
      const duration = 0.65 + Math.random() * 0.4;
      const height = 12 + Math.random() * 8;
      return `<i class="rain-drop" style="left:${left}%;height:${height}px;animation-delay:${delay}s;animation-duration:${duration}s"></i>`;
    }).join('');
  }

  function startWatering() {
    wateringSecondsLeft = 120; // 2 minutes
    document.body.classList.add('raining');
    hillGarden?.classList.add('watering');
    $('#meadow-landscape')?.classList.add('watering');
    $('#mini-garden-container')?.classList.add('watering');
    createRainDrops(32);
    if (waterBtn) waterBtn.classList.add('on');
    const waterBtn2 = $('#wb2');
    if (waterBtn2) waterBtn2.classList.add('on');
    catStage?.classList.add('is-purring');

    toast('Gentle rain begins. Mindful 2-minute watering started. 🌧️✨');

    const updateDisplay = () => {
      const mins = Math.floor(wateringSecondsLeft / 60);
      const secs = wateringSecondsLeft % 60;
      const timeStr = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
      if (waterBtn) waterBtn.textContent = `Stop watering (${timeStr})`;
      if (waterBtn2) waterBtn2.textContent = `Stop watering (${timeStr})`;

      // Breathing cycle every 12 seconds: 4s in, 4s hold, 4s out
      const cyclePos = (120 - wateringSecondsLeft) % 12;
      let prompt = '';
      if (cyclePos < 4) {
        prompt = 'Breathe in deep with the rain… 🌧️';
      } else if (cyclePos < 8) {
        prompt = 'Hold gently… 🌿';
      } else {
        prompt = 'Breathe out and relax… ✨';
      }

      if (breatheLabel) breatheLabel.textContent = `${timeStr} · ${prompt}`;
    };

    updateDisplay();

    wateringInterval = setInterval(() => {
      wateringSecondsLeft--;
      if (wateringSecondsLeft <= 0) {
        stopWatering(true);
      } else {
        updateDisplay();
      }
    }, 1000);
  }

  function stopWatering(completed = false) {
    if (wateringInterval) {
      clearInterval(wateringInterval);
      wateringInterval = null;
    }
    document.body.classList.remove('raining');
    hillGarden?.classList.remove('watering');
    $('#meadow-landscape')?.classList.remove('watering');
    $('#mini-garden-container')?.classList.remove('watering');
    if (gardenRain) gardenRain.innerHTML = '';
    if (waterBtn) {
      waterBtn.classList.remove('on');
      waterBtn.textContent = 'Take a 2-min break';
    }
    const waterBtn2 = $('#wb2');
    if (waterBtn2) {
      waterBtn2.classList.remove('on');
      waterBtn2.textContent = 'Take a 2-min break';
    }
    catStage?.classList.remove('is-purring');

    if (completed) {
      if (breatheLabel) breatheLabel.textContent = 'Break complete. Nice 2 minutes of mindfulness.';
      toast('Break complete. Nice work!');
      setTimeout(() => {
        if (breatheLabel) breatheLabel.textContent = '';
      }, 8000);
    } else {
      if (breatheLabel) breatheLabel.textContent = 'Break paused.';
      setTimeout(() => {
        if (breatheLabel) breatheLabel.textContent = '';
      }, 4000);
    }
  }

  const water = () => {
    if (wateringInterval) {
      stopWatering(false);
    } else {
      startWatering();
    }
  };

  if (waterBtn) waterBtn.onclick = water;
  const waterBtn2 = $('#wb2');
  if (waterBtn2) waterBtn2.onclick = water;
  const miniGarden = $('#mini-garden-container');
  if (miniGarden) miniGarden.onclick = water;

  // --- 11c. Sidebar Cat: pupils follow the pointer ---
  if (catStage) {
    const catPeek = $('#cat-peek');
    const catSvg = catPeek?.querySelector('svg');
    const pupils = catPeek ? Array.from(catPeek.querySelectorAll('.peek-pupil')) : [];
    const eyeCenters = [{ x: 43, y: 58.5 }, { x: 77, y: 58.5 }];

    const resetCatEyes = () => {
      pupils.forEach((pupil) => { pupil.style.transform = ''; });
    };

    const trackCatEyes = (e) => {
      if (!catSvg || pupils.length === 0) return;
      const rect = catSvg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const pointerX = (e.clientX - rect.left) * (120 / rect.width);
      const pointerY = (e.clientY - rect.top) * (86 / rect.height);

      pupils.forEach((pupil, index) => {
        const center = eyeCenters[index] || eyeCenters[0];
        const dx = pointerX - center.x;
        const dy = pointerY - center.y;
        const distance = Math.hypot(dx, dy);
        const pull = Math.min(1, distance / 16);
        const reach = 3.2;
        const offsetX = distance ? (dx / distance) * reach * pull : 0;
        const offsetY = distance ? (dy / distance) * reach * pull : 0;
        pupil.style.transform = `translate(${offsetX.toFixed(2)}px, ${offsetY.toFixed(2)}px)`;
      });
    };

    catStage.addEventListener('pointermove', trackCatEyes);
    catStage.addEventListener('pointerleave', resetCatEyes);
    catStage.addEventListener('pointercancel', resetCatEyes);
  }

  // Parallax Hills Cursor Reactions
  nest.addEventListener('pointermove', (e) => {
    nest.style.setProperty('--px', (e.clientX / window.innerWidth - 0.5) * 2);
    nest.style.setProperty('--py', (e.clientY / window.innerHeight - 0.5) * 2);
  });

  // Generate pollen motes
  QC.generateMotes(motes, 24);

  // Close & Portal opening
  function gOpen(v) {
    if (v) {
      const r = b.getBoundingClientRect();
      nest.style.setProperty('--ox', `${r.x + 24}px`);
      nest.style.setProperty('--oy', `${r.y + 24}px`);
      applySkyPreset(activeSky);
    }
    nest.classList.toggle('open', v);
    if (!v) $('#zoom')?.classList.remove('show');
  }

  if (closeBtn) {
    closeBtn.onclick = () => {
      try { window.close(); } catch (e) { }
      toast('In the extension, this closes the tab');
    };
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const z = $('#zoom');
      if (z?.classList.contains('show')) {
        z.classList.remove('show');
      }
    }
  });

  window.openGarden = (tab) => {
    goTab(tab || 'g');
    gOpen(true);
  };

  const tbi = $('#tbi');
  if (tbi) tbi.onclick = () => window.openGarden('g');

  // Live storage sync across browser tabs & websites (real-time Meadow, Graphs, Journal, Media & Zoom)
  if (globalThis.chrome?.storage?.onChanged) {
    globalThis.chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local') {
        loadDataFromStorage();
        loadMediaLibrary();
        const zoomModal = $('#zoom');
        if (zoomModal?.classList.contains('show') && typeof curFlowerIndex === 'number' && S[curFlowerIndex]) {
          zoom(curFlowerIndex);
        }
      }
    });
  }

  /* 🌿 Wild Garden Landscape, Swaying Flora & Stepping Stones */
  function gf(c, h, t) {
    let H = '';
    if (t === 0) {
      const q = PD(9, 20, 21, 19);
      for (let i = 0; i < 9; i++) H += '<path d="' + q + '" fill="' + c + '" stroke="rgba(60,30,80,.15)" stroke-width=".5" stroke-linejoin="round" transform="rotate(' + (i * 40) + ' 20 21)"/>';
      H += '<circle cx="20" cy="21" r="5" fill="#f08a24"/>';
    } else if (t === 1) {
      for (let i = 0; i < 8; i++) H += '<circle cx="' + (20 + 10 * Math.cos(i * 0.785)) + '" cy="' + (20 + 10 * Math.sin(i * 0.785)) + '" r="8" fill="' + c + '"/>';
      for (let i = 0; i < 6; i++) H += '<circle cx="' + (20 + 5 * Math.cos(i * 1.047)) + '" cy="' + (20 + 5 * Math.sin(i * 1.047)) + '" r="5" fill="#fff" fill-opacity=".35"/>';
      H += '<circle cx="20" cy="20" r="3.5" fill="#e0457b"/>';
    } else if (t === 2) {
      for (let i = 0; i < 9; i++) H += '<ellipse cx="' + (17 + (i % 2) * 6) + '" cy="' + (4 + i * 7) + '" rx="4.4" ry="3.4" fill="' + c + '"/>';
    } else {
      const q = PD(6, 20, 21, 19);
      for (let i = 0; i < 6; i++) H += '<path d="' + q + '" fill="' + c + '" stroke="rgba(60,30,80,.15)" stroke-width=".5" stroke-linejoin="round" transform="rotate(' + (i * 60) + ' 20 21)"/>';
      H += '<circle cx="20" cy="20" r="3.6" fill="#ffd23f"/>';
    }
    return '<svg viewBox="0 0 40 130" width="' + (h * 0.31) + '" height="' + h + '"><path d="M20 ' + (t === 2 ? 60 : 34) + 'C17 80 23 100 20 130" stroke="#2f7a5c" stroke-width="3" fill="none"/><path d="M21 100C33 98 37 90 37 82C27 84 21 90 21 100Z" fill="#3d9a73"/>' + H + '</svg>';
  }

  const gd = $('#gd');
  if (gd) {
    const GP = [['#a98bf5', 2], ['#ff9ec7', 1], ['#ffd23f', 0], ['#b58cf0', 3], ['#f48fc0', 2], ['#ff7fb0', 1], ['#ffe27a', 0], ['#c4a6ff', 3], ['#9b7bd8', 2]];
    gd.innerHTML = '<svg class="bush" viewBox="0 0 1440 56" preserveAspectRatio="none">' + Array.from({ length: 22 }, (_, i) => '<ellipse cx="' + (i * 68 + (Math.random() * 20 - 10)) + '" cy="' + (40 + Math.random() * 12) + '" rx="' + (50 + Math.random() * 30) + '" ry="' + (18 + Math.random() * 10) + '" fill="' + (i % 2 ? '#2d8a63' : '#25755a') + '"/>').join('') + '</svg>' +
      Array.from({ length: 36 }, (_, i) => {
        const g = GP[(i * 4) % GP.length];
        const h = g[1] === 2 ? (115 + Math.random() * 40) : (60 + Math.random() * 50);
        return '<div class="gw" style="left:' + (i * 2.8 + Math.random() * 1.6 - 0.8) + '%;--sw:-' + (Math.random() * 4) + 's;--fc:' + g[0] + '">' + gf(g[0], h, g[1]) + '</div>';
      }).join('') +
      [[30, 12, 74], [37, 4, 88], [46, 13, 80], [55, 4, 92], [64, 11, 74], [72, 3, 86]].map(s => '<i class="stone" style="left:' + s[0] + '%;bottom:' + s[1] + 'px;width:' + s[2] + 'px"></i>').join('');
  }

  /* 🦋 Wandering Butterflies */
  const BC = [['#b48cf5', '#ff9ec7'], ['#ff9ec7', '#ffd3ea'], ['#ffffff', '#cfe3ff'], ['#ffd23f', '#ffb36b'], ['#b48cf5', '#8fd3ff']];
  const bfy = (a, b, w) => '<svg viewBox="-14 -12 28 24" width="' + w + '"><g class="fw"><path d="M0 0C-4-12-15-12-13-3C-12 2-5 2 0 0Z" fill="' + a + '"/><path d="M0 0C-2 8-10 11-9 4C-8 1-4 1 0 0Z" fill="' + b + '"/><path d="M0 0C4-12 15-12 13-3C12 2 5 2 0 0Z" fill="' + a + '"/><path d="M0 0C2 8 10 11 9 4C8 1 4 1 0 0Z" fill="' + b + '"/><circle cx="-8" cy="-6" r="1.6" fill="#fff" fill-opacity=".7"/><circle cx="8" cy="-6" r="1.6" fill="#fff" fill-opacity=".7"/></g><ellipse rx=".9" ry="5.5" fill="#2a2040"/></svg>';

  const bfl = $('#bfl');
  if (bfl) {
    bfl.innerHTML = Array.from({ length: 7 }, (_, i) => '<div class="ab" style="left:' + (5 + Math.random() * 83) + '%;top:' + (16 + Math.random() * 44) + '%;--ax:' + (Math.random() * 280 - 140) + 'px;--ay:' + (Math.random() * 140 - 80) + 'px;--bx:' + (Math.random() * 320 - 160) + 'px;--by:' + (Math.random() * 160 - 90) + 'px;animation-duration:' + (16 + Math.random() * 12) + 's;animation-delay:-' + (Math.random() * 20) + 's">' + bfy(BC[i % 5][0], BC[i % 5][1], 26 + Math.random() * 12) + '</div>').join('');
  }

  /* 🐱 Kitten Playful Butterfly Companion & Animation Loop */
  const pb = $('#pb');
  if (pb) pb.innerHTML = bfy('#b48cf5', '#ff9ec7', 44);

  function updateCatEyes(clientX, clientY) {
    const catPeek = $('#cat-peek');
    if (!catPeek) return;
    const pupils = catPeek.querySelectorAll('.cat-pupil-group');
    if (!pupils.length) return;
    if (clientX == null || clientY == null) {
      pupils.forEach((p) => { p.style.transform = 'translate(0px, 0px)'; });
      return;
    }
    const rect = catPeek.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height * 0.62;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy) || 1;
    const factor = Math.min(1, dist / 140);
    const ox = ((dx / dist) * 3.0 * factor).toFixed(2);
    const oy = ((dy / dist) * 2.4 * factor).toFixed(2);
    pupils.forEach((p) => { p.style.transform = `translate(${ox}px, ${oy}px)`; });
  }

  let mx = window.innerWidth * 0.7, my = window.innerHeight * 0.4, bx_pos = mx, by_pos = my, tt = 0;
  window.addEventListener('pointermove', (e) => {
    mx = e.clientX;
    my = e.clientY;
    updateCatEyes(mx, my);
  });
  document.documentElement.addEventListener('pointerleave', () => updateCatEyes(null, null));

  (function mainLoop() {
    placeOrb();
    tt += 0.03;
    bx_pos += (mx + 34 - bx_pos) * 0.07;
    by_pos += (my - 40 - by_pos) * 0.07;
    if (pb) {
      pb.style.transform = 'translate(' + (bx_pos + Math.sin(tt * 3) * 12) + 'px,' + (by_pos + Math.cos(tt * 4) * 9) + 'px) rotate(' + (Math.sin(tt * 2) * 14) + 'deg)';
    }
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (typeof window !== 'undefined' && window.requestAnimationFrame ? window.requestAnimationFrame : null);
    if (raf) raf(mainLoop);
  })();

  const rainEl = $('#rain');
  if (rainEl && !rainEl.hasChildNodes()) {
    rainEl.innerHTML = Array.from({ length: 44 }, () => '<i style="left:' + (Math.random() * 100) + '%;animation-duration:' + (0.6 + Math.random() * 0.4) + 's;animation-delay:-' + Math.random() + 's"></i>').join('');
  }

  // Initial load
  applySkyPreset(activeSky);
  setupGraphClickHandlers();
  loadDataFromStorage();
})();
