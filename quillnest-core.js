/**
 * 🌸 Quillnest Core: Shared engines for Flower & Meadow
 * - Atmosphere & Celestial Calculations (Sky, Sun/Moon, Starfield, Motes)
 * - Generative SVG Flower Generator (Petals, Butterflies, Lanterns)
 * - Adaptive Radial Petal Layout Engine (Screen collision avoidance)
 * - Storage & Data Persistence Adapter
 */

(function (root, factory) {
  const exp = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = exp;
  }
  root.QuillnestCore = exp;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // 6 Highlight Colors & Labels
  const HIGHLIGHT_COLORS = [
    '#ffe066', // 0: Yellow
    '#b7efc5', // 1: Green
    '#b8dcff', // 2: Blue
    '#ffc2d1', // 3: Pink
    '#d8b4fe', // 4: Purple / Lavender
    '#fed7aa', // 5: Orange / Peach
  ];
  const COLOR_NAMES = ['Yellow', 'Green', 'Blue', 'Pink', 'Purple', 'Orange'];
  const COLOR_KEYS = ['yellow', 'green', 'blue', 'pink', 'purple', 'orange'];

  // Sky & Atmospheric Palette Definitions
  // [s1, s2, s3, h1, h2, h3, sun, sung, tx, gl]
  const SKY_PHASES = {
    sakura: [
      '#a6d8ff', '#ffd9ea', '#fff1f4',
      '#b7e3b0', '#8fd3a0', '#62bb86',
      '#ffffff', 'rgba(255,255,255,.7)', '#4a2c4f', '#ffffff'
    ],
    mint: [
      '#8fd9e0', '#c9f1dc', '#f1ffe9',
      '#a8dcb0', '#7cc296', '#4fa378',
      '#ffffff', 'rgba(255,255,255,.6)', '#1d3b36', '#ffffff'
    ],
    dawn: [
      '#7f8fe0', '#e3b0e0', '#ffd9c4',
      '#b9cfae', '#8fbf9b', '#5e9f84',
      '#fff0c0', 'rgba(255,200,150,.6)', '#2a2040', '#ffffff'
    ],
    day: [
      '#6fb1f0', '#a9d6ff', '#e6f4ff',
      '#a8d8b0', '#7cc296', '#4fa378',
      '#fff3b0', 'rgba(255,240,170,.55)', '#14223a', '#ffffff'
    ],
    dusk: [
      '#3f3a8f', '#b46ab5', '#ffae8f',
      '#6f8f8a', '#4a7a76', '#2f5c5f',
      '#ffd0a0', 'rgba(255,150,110,.55)', '#ffffff', '#241a4a'
    ],
    night: [
      '#0d0e2c', '#1b1d4d', '#34397a',
      '#2a4a52', '#1d3a45', '#122c38',
      '#f4f1ff', 'rgba(200,210,255,.35)', '#ffffff', '#1a1a44'
    ]
  };

  /**
   * Returns current fractional hour of day (0..24)
   */
  function getCurrentHour() {
    const d = new Date();
    return d.getHours() + d.getMinutes() / 60;
  }

  /**
   * Determine sky phase automatically from hour (with optional custom sunrise/sunset schedule)
   */
  function getAutoSkyPhase(h = getCurrentHour(), customSchedule = null) {
    const sunrise = typeof customSchedule?.sunrise === 'number' ? customSchedule.sunrise : 5;
    const dayStart = sunrise + 3; // 3 hours of dawn (e.g. 5:00 - 8:00 AM)
    const sunset = typeof customSchedule?.sunset === 'number' ? customSchedule.sunset : 17;
    const nightStart = sunset + 3; // 3 hours of dusk (e.g. 17:00 - 20:00 PM)

    if (h >= sunrise && h < dayStart) return 'dawn';
    if (h >= dayStart && h < sunset) return 'day';
    if (h >= sunset && h < nightStart) return 'dusk';
    return 'night';
  }

  /**
   * Applies celestial colors, sun/moon orb position, and stars to the nest element
   */
  function applySky(phase, nestEl, starsEl, customSchedule = null) {
    if (!nestEl) return;
    const activePhase = phase === 'auto' ? getAutoSkyPhase(getCurrentHour(), customSchedule) : phase;
    const v = SKY_PHASES[activePhase] || SKY_PHASES.day;
    const keys = ['s1', 's2', 's3', 'h1', 'h2', 'h3', 'sun', 'sung', 'tx', 'gl'];
    keys.forEach((k, i) => {
      nestEl.style.setProperty('--' + k, v[i]);
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.style.setProperty('--' + k, v[i]);
      }
    });

    const inkColor = v[8];
    const glassColor = v[9] || '#ffffff';
    nestEl.style.setProperty('--ink', inkColor);
    nestEl.style.setProperty('--soft', `color-mix(in srgb, ${inkColor} 65%, transparent)`);
    nestEl.style.setProperty('--card', `color-mix(in srgb, ${glassColor} 75%, transparent)`);
    if (nestEl.style) {
      nestEl.style.color = inkColor;
    }

    if (typeof document !== 'undefined') {
      if (document.documentElement) {
        document.documentElement.style.setProperty('--ink', inkColor);
        document.documentElement.style.setProperty('--soft', `color-mix(in srgb, ${inkColor} 65%, transparent)`);
        document.documentElement.style.setProperty('--card', `color-mix(in srgb, ${glassColor} 75%, transparent)`);
        document.documentElement.dataset.ph = activePhase;
      }
      if (document.body) {
        document.body.dataset.ph = activePhase;
      }
    }
    if (nestEl.dataset) {
      nestEl.dataset.ph = activePhase;
    }

    const h = getCurrentHour();
    const t = activePhase === 'night'
      ? ((h >= 17 ? h - 17 : h + 7) / 12)
      : Math.min(1, Math.max(0, (h - 5) / 14));

    nestEl.style.setProperty('--ol', (8 + t * 78) + '%');
    nestEl.style.setProperty('--ot', (48 - 40 * Math.sin(Math.PI * t)) + '%');

    if (starsEl) {
      if (activePhase === 'night') {
        if (!starsEl.children?.length && !starsEl.innerHTML) {
          starsEl.innerHTML = Array.from({ length: 46 }, () => {
            const left = Math.random() * 100;
            const top = Math.random() * 100;
            const delay = -Math.random() * 3;
            return `<i class="star" style="left:${left}%;top:${top}%;animation-delay:${delay}s"></i>`;
          }).join('');
        }
      } else {
        starsEl.innerHTML = '';
      }
    }
  }

  /**
   * Generates ambient rising pollen motes
   */
  function generateMotes(containerEl, count = 24) {
    if (!containerEl) return;
    containerEl.innerHTML = Array.from({ length: count }, (_, i) => {
      const s = 3 + Math.random() * 5;
      const left = Math.random() * 100;
      const color = HIGHLIGHT_COLORS[i % 4];
      const duration = 10 + Math.random() * 10;
      const delay = -Math.random() * 12;
      return `<i class="mote" style="left:${left}%;width:${s}px;height:${s}px;--mc:${color};--du:${duration}s;--de:${delay}s"></i>`;
    }).join('');
  }

  /**
   * Procedural SVG Flower Generator
   * @param {Array<number>} highlights - array of color indices (0..3)
   * @param {number} textNotes - count of text notes (represented as butterflies)
   * @param {number} imageNotes - count of image notes (represented as glowing lanterns)
   * @returns {string} SVG HTML string
   */
  function generateFlowerSvg(highlights = [], textNotes = 0, imageNotes = 0) {
    const n = highlights.length;
    const k = Math.max(5, Math.min(n, 14));
    let petalsHtml = '';
    let overlaysHtml = '';

    // Generate Petals in radial blossom
    for (let i = 0; i < k; i++) {
      const isGhost = i >= n;
      const colorIndex = isGhost ? '' : highlights[i];
      const colorFill = isGhost ? 'none' : (HIGHLIGHT_COLORS[colorIndex] || HIGHLIGHT_COLORS[0]);
      const colorName = isGhost ? '' : (COLOR_NAMES[colorIndex] || 'Highlight');
      const ghostClass = isGhost ? ' gh' : '';
      const delay = i * 35;
      const rot = (i * 360) / k;
      const titleAttr = isGhost ? '' : ` title="Petal ${i + 1}: ${colorName} highlight (click to bring to top with backlit)"`;

      petalsHtml += `<g transform="rotate(${rot} 50 42)">` +
        `<ellipse class="pt${ghostClass}" data-i="${i}" data-c="${colorIndex}" style="--d:${delay}ms" ` +
        `cx="50" cy="22" rx="7.5" ry="17" fill="${colorFill}"${titleAttr}/>` +
        `</g>`;
    }

    // Generate Butterflies (hovering text notes) - realistic winged beauties
    const butterflyCount = Math.min(textNotes, 3);
    for (let i = 0; i < butterflyCount; i++) {
      const bx = 16 + i * 11;
      const by = 16 + i * 22;
      const wingCol1 = i === 0 ? '#fbcfe8' : i === 1 ? '#bae6fd' : '#fef08a';
      const wingCol2 = i === 0 ? '#f472b6' : i === 1 ? '#818cf8' : '#fb923c';

      overlaysHtml += `<g transform="translate(${bx} ${by})">` +
        `<g class="bfw" style="animation-delay:-${i * 1.4}s">` +
        `<g class="bf" style="animation-delay:-${i * 0.25}s">` +
        `<path d="M-0.5 -4 Q-2.5 -8 -5 -7.5 M0.5 -4 Q2.5 -8 5 -7.5" stroke="#475569" stroke-width="0.5" stroke-linecap="round" fill="none"/>` +
        `<circle cx="-5" cy="-7.5" r="0.6" fill="#475569"/>` +
        `<circle cx="5" cy="-7.5" r="0.6" fill="#475569"/>` +
        `<path class="bf-wing" d="M0 -2 C-4 -9 -11 -8 -10 -2 C-9 2 -3 1 0 0 Z" fill="${wingCol1}" fill-opacity="0.9" stroke="#ffffff" stroke-width="0.3" stroke-opacity="0.7"/>` +
        `<path class="bf-wing" d="M0 0 C-6 0 -8 5 -4 7 C-2 8 0 4 0 1 Z" fill="${wingCol2}" fill-opacity="0.85" stroke="#ffffff" stroke-width="0.3" stroke-opacity="0.5"/>` +
        `<path class="bf-wing" d="M0 -2 C4 -9 11 -8 10 -2 C9 2 3 1 0 0 Z" fill="${wingCol1}" fill-opacity="0.9" stroke="#ffffff" stroke-width="0.3" stroke-opacity="0.7"/>` +
        `<path class="bf-wing" d="M0 0 C6 0 8 5 4 7 C2 8 0 4 0 1 Z" fill="${wingCol2}" fill-opacity="0.85" stroke="#ffffff" stroke-width="0.3" stroke-opacity="0.5"/>` +
        `<path d="M0 -1 Q-5 -4 -7 -2 M0 -1 Q5 -4 7 -2 M0 1 Q-3 4 -4 5 M0 1 Q4 5 4 5" stroke="#ffffff" stroke-width="0.35" stroke-opacity="0.7" fill="none"/>` +
        `<ellipse cx="0" cy="-4" rx="0.9" ry="1.1" fill="#1e293b"/>` +
        `<path d="M-0.7 -3 C-1 -1 -0.7 3 0 5 C0.7 3 1 -1 0.7 -3 Z" fill="#334155"/>` +
        `</g></g></g>`;
    }

    // Generate Lanterns (ground image notes) - glowing sanctuary lanterns
    const lanternCount = Math.min(imageNotes, 3);
    for (let i = 0; i < lanternCount; i++) {
      const lx = 60 + i * 13;
      overlaysHtml += `<g class="flower-lantern" transform="translate(${lx} 107)" title="Image Snip Lantern ${i + 1}">` +
        `<circle cx="5" cy="0.5" r="1.2" stroke="#475569" stroke-width="0.7" fill="none"/>` +
        `<path d="M0 2 L10 2 L11 4 L-1 4 Z" fill="#1e293b"/>` +
        `<rect class="lantern-body" x="1" y="4" width="8" height="11" rx="2" fill="#ffd57a" style="filter:drop-shadow(0 0 6px #ffd57a)"/>` +
        `<line x1="1" y1="9.5" x2="9" y2="9.5" stroke="#b45309" stroke-width="0.5" stroke-opacity="0.6"/>` +
        `<line x1="5" y1="4" x2="5" y2="15" stroke="#b45309" stroke-width="0.5" stroke-opacity="0.6"/>` +
        `<circle cx="5" cy="9.5" r="1.5" fill="#fffbeb"/>` +
        `<rect x="0.5" y="15" width="9" height="1.8" rx="0.5" fill="#1e293b"/>` +
        `</g>`;
    }

    return `<svg viewBox="0 0 100 130" xmlns="http://www.w3.org/2000/svg">` +
      `<path d="M50 50C48 80 52 100 50 128" stroke="var(--leaf, #3fa37a)" stroke-width="3" fill="none" stroke-linecap="round"/>` +
      `<path d="M50 98C36 94 30 84 28 78C40 78 48 86 50 98Z" fill="var(--leaf, #3fa37a)"/>` +
      petalsHtml +
      `<circle cx="50" cy="42" r="9" fill="var(--eye, #c9822b)"/>` +
      overlaysHtml +
      `</svg>`;
  }

  /**
   * Adaptive Radial Layout Engine
   * Calculates petal positions around the bubble center (cx, cy)
   * Prevents petals from clipping viewport edges (M=8px margin, P=44px petal size)
   */
  const DEG = Math.PI / 180;
  const PETAL_SIZE = 44;
  const VIEWPORT_MARGIN = 8;
  const PETAL_COUNT = 7;

  function calculateRadialLayout(cx, cy, viewportWidth, viewportHeight) {
    const W = viewportWidth;
    const H = viewportHeight;
    const fits = (x, y) =>
      x - PETAL_SIZE / 2 >= VIEWPORT_MARGIN &&
      x + PETAL_SIZE / 2 <= W - VIEWPORT_MARGIN &&
      y - PETAL_SIZE / 2 >= VIEWPORT_MARGIN &&
      y + PETAL_SIZE / 2 <= H - VIEWPORT_MARGIN;

    const toCenterAngle = Math.atan2(H / 2 - cy, W / 2 - cx);

    const tryRings = (R1, R2) => {
      const ok = (a) =>
        fits(cx + R1 * Math.cos(a), cy + R1 * Math.sin(a)) &&
        (!R2 || fits(cx + R2 * Math.cos(a), cy + R2 * Math.sin(a)));

      if (!ok(toCenterAngle)) return null;

      let lo = 0;
      let hi = 0;
      while (lo < 180 && ok(toCenterAngle - (lo + 2) * DEG)) lo += 2;
      while (hi < 180 && ok(toCenterAngle + (hi + 2) * DEG)) hi += 2;

      const gap = Math.min(38, (lo + hi) / (R2 ? 3 : PETAL_COUNT - 1));
      const mid = toCenterAngle / DEG + (hi - lo) / 2;
      const gi = R2 ? Math.ceil((2 * Math.asin(21 / R1)) / DEG) : 0;
      if (R2 && 2 * gi > lo + hi) return null;

      const offsets = R2
        ? [-gi, 0, gi, 0.5 * gap, -0.5 * gap, -1.5 * gap, 1.5 * gap]
        : Array.from({ length: PETAL_COUNT }, (_, i) => (i - (PETAL_COUNT - 1) / 2) * gap);

      const angles = offsets.map((o) => mid + o);
      const rs = Array.from({ length: PETAL_COUNT }, (_, i) => (R2 && i > 2 ? R2 : R1));
      const sz = Array.from({ length: PETAL_COUNT }, (_, i) => (R2 && i < 3 ? 36 : 44));

      const pts = angles.map((a, i) => [
        rs[i] * Math.cos(a * DEG),
        rs[i] * Math.sin(a * DEG)
      ]);

      for (let i = 0; i < PETAL_COUNT; i++) {
        for (let j = i + 1; j < PETAL_COUNT; j++) {
          if (Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) < (sz[i] + sz[j]) / 2 + 2) {
            return null;
          }
        }
      }
      return { rs, angles, sz };
    };

    // 1. Try single ring with standard radius 88..112px
    for (let R = 88; R <= 112; R += 6) {
      const r = tryRings(R);
      if (r) return r;
    }

    // 2. Try two concentric rings when near corner 54..84px
    for (let R = 54; R <= 84; R += 3) {
      const r = tryRings(R, R + 44);
      if (r) return r;
    }

    // 3. Try larger single ring 118..190px
    for (let R = 118; R <= 190; R += 6) {
      const r = tryRings(R);
      if (r) return r;
    }

    // Fallback spread
    const a0 = toCenterAngle / DEG;
    return {
      rs: Array.from({ length: PETAL_COUNT }, () => 190),
      sz: Array.from({ length: PETAL_COUNT }, () => 44),
      angles: Array.from({ length: PETAL_COUNT }, (_, i) => a0 + (i - 3) * 26)
    };
  }

  /**
   * Calculates non-overlapping sub-petal branch positions for a parent petal.
   * Rotates the branch pair away from viewport edges and sibling petals when
   * near a corner or edge so sub-petals and connectors never collapse or collide.
   */
  function calculateBranchPositions(lay, parentIdx, opts = {}) {
    if (!lay || !lay.angles || !lay.rs || typeof lay.angles[parentIdx] !== 'number') return null;

    const {
      cx = 0,
      cy = 0,
      ox = cx,
      oy = cy,
      width = 1280,
      height = 720,
      branchDist = 52,
      spread = 30,
      margin = 28,
      childR = 19,
      bubbleR = 24,
      scale = 1
    } = opts;

    const a = lay.angles[parentIdx];
    const rad = a * DEG;
    const px = lay.rs[parentIdx] * Math.cos(rad) + ox - cx;
    const py = lay.rs[parentIdx] * Math.sin(rad) + oy - cy;
    const parentR = ((lay.sz[parentIdx] || 44) * scale) / 2;

    const obstacles = [{ x: 0, y: 0, r: bubbleR }];
    for (let j = 0; j < lay.angles.length; j++) {
      if (j === parentIdx) continue;
      const aj = lay.angles[j] * DEG;
      obstacles.push({
        x: lay.rs[j] * Math.cos(aj) + ox - cx,
        y: lay.rs[j] * Math.sin(aj) + oy - cy,
        r: ((lay.sz[j] || 44) * scale) / 2
      });
    }

    const inBounds = (x, y) =>
      cx + x >= margin && cx + x <= width - margin &&
      cy + y >= margin && cy + y <= height - margin;

    const clearOfObstacles = (x, y) => {
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        if (Math.hypot(x - ob.x, y - ob.y) < childR + ob.r + 4) return false;
      }
      return true;
    };

    const L = Math.hypot(branchDist, spread);
    const halfAngle = Math.atan2(spread, branchDist) / DEG;

    const tryDir = (dirDeg, len, halfA) => {
      const a1 = (dirDeg - halfA) * DEG;
      const a2 = (dirDeg + halfA) * DEG;
      const x1 = px + len * Math.cos(a1);
      const y1 = py + len * Math.sin(a1);
      const x2 = px + len * Math.cos(a2);
      const y2 = py + len * Math.sin(a2);
      if (inBounds(x1, y1) && inBounds(x2, y2) && clearOfObstacles(x1, y1) && clearOfObstacles(x2, y2)) {
        return { x1, y1, x2, y2 };
      }
      return null;
    };

    for (let delta = 0; delta <= 150; delta += 4) {
      const signs = delta === 0 ? [1] : [1, -1];
      for (let s = 0; s < signs.length; s++) {
        const res = tryDir(a + delta * signs[s], L, halfAngle);
        if (res) return { px, py, ...res, angle: a, spread, parentR };
      }
    }

    for (let halfA = halfAngle + 4; halfA <= 44; halfA += 4) {
      for (let delta = 0; delta <= 150; delta += 6) {
        const signs = delta === 0 ? [1] : [1, -1];
        for (let s = 0; s < signs.length; s++) {
          const res = tryDir(a + delta * signs[s], L, halfA);
          if (res) return { px, py, ...res, angle: a, spread, parentR };
        }
      }
    }

    const ux = Math.cos(rad);
    const uy = Math.sin(rad);
    const vx = -Math.sin(rad);
    const vy = Math.cos(rad);
    const clampX = (val) => Math.max(margin - cx, Math.min(width - margin - cx, val));
    const clampY = (val) => Math.max(margin - cy, Math.min(height - margin - cy, val));

    return {
      px,
      py,
      x1: clampX(px + branchDist * ux - spread * vx),
      y1: clampY(py + branchDist * uy - spread * vy),
      x2: clampX(px + branchDist * ux + spread * vx),
      y2: clampY(py + branchDist * uy + spread * vy),
      angle: a,
      spread,
      parentR
    };
  }

  // Petal Tool Definitions (Icon SVG paths)
  const PETAL_TOOLS = [
    {
      name: 'Highlight',
      icon: '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>'
    },
    {
      name: 'Text Note',
      icon: '<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/>'
    },
    {
      name: 'Find',
      icon: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'
    },
    {
      name: 'Image Snip',
      icon: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>'
    },
    {
      name: 'Undo',
      icon: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>'
    },
    {
      name: 'Eraser',
      icon: '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>'
    },
    {
      name: 'Dashboard',
      icon: '<circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="4.8" r="2.1"/><circle cx="18.24" cy="8.4" r="2.1"/><circle cx="18.24" cy="15.6" r="2.1"/><circle cx="12" cy="19.2" r="2.1"/><circle cx="5.76" cy="15.6" r="2.1"/><circle cx="5.76" cy="8.4" r="2.1"/>'
    }
  ];

  // Default Seed / Mock Data for Meadow when storage is unpopulated
  const DEFAULT_BEDS = ['Cognition research', 'Reading list', 'Unsorted'];

  const SAMPLE_SNIPPETS = [
    'A claim worth citing later',
    'Definition to remember',
    'Compare with the earlier study',
    'Key number from the table',
    'Counter-argument to check',
    'Quote for the intro',
    'Method used by the authors',
    'Open question for follow-up'
  ];

  const SEED_PAGES = [
    ['en.wikipedia.org', 'Cuteness', [0, 0, 1, 3, 0, 2, 1, 3, 0], 2, 1, 0],
    ['arxiv.org', 'Attention paper', [2, 2, 3, 1, 2, 0, 2, 2, 3, 1, 2, 2], 3, 2, 0],
    ['nature.com', 'Soil microbiome review', [1, 1, 0, 1, 2, 1, 1, 0, 1, 1, 3, 1, 1], 1, 0, 0],
    ['news.ycombinator.com', 'Local-first software', [3, 0, 2, 3, 0], 0, 1, 1],
    ['developer.mozilla.org', 'Custom Highlight API', [2, 2, 1, 2, 2, 3, 2], 2, 0, 1],
    ['paulgraham.com', 'How to do great work', [0, 3, 3, 0, 1, 3, 0, 3, 3, 0, 2], 1, 1, 2],
    ['example.org', 'Spaced repetition', [3, 0, 3], 0, 0, 2]
  ];

  const SEED_JOURNAL = [
    ['Today · 14:02', 'Highlighted', 0, 'en.wikipedia.org', 'A claim worth citing later'],
    ['Today · 13:40', 'Image note', 2, 'nature.com', 'Snipped a chart region'],
    ['Today · 11:15', 'Text note', 3, 'arxiv.org', 'Check the appendix'],
    ['Yesterday · 18:30', 'Erased', 1, 'paulgraham.com', 'Removed one highlight'],
    ['Yesterday · 16:05', 'Highlighted', 3, 'developer.mozilla.org', 'Key number from the table'],
    ['Mon · 09:12', 'Text note', 0, 'news.ycombinator.com', 'Compare with local-first talk'],
    ['Mon · 09:01', 'Highlighted', 2, 'example.org', 'Definition to remember']
  ];

  return {
    HIGHLIGHT_COLORS,
    COLOR_NAMES,
    COLOR_KEYS,
    SKY_PHASES,
    PETAL_TOOLS,
    DEFAULT_BEDS,
    SAMPLE_SNIPPETS,
    SEED_PAGES,
    SEED_JOURNAL,
    getCurrentHour,
    getAutoSkyPhase,
    applySky,
    generateMotes,
    generateFlowerSvg,
    calculateRadialLayout,
    calculateBranchPositions
  };
});
