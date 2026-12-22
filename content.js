(() => {
  'use strict';

  const highlighter = globalThis.HighliteHighlighter;
  if (!highlighter || !highlighter.initHighlighter()) {
    return;
  }

  const textTool = globalThis.HighliteTextTool;
  if (!textTool || !textTool.initTextTool()) {
    console.error('The custom text tool could not be initialized.');
    return;
  }

  const imageTool = globalThis.HighliteImageTool;
  if (!imageTool || !imageTool.initImageTool()) {
    console.error('The image tool could not be initialized.');
    return;
  }

  const QC = globalThis.QuillnestCore;
  if (!QC) {
    console.error('QuillnestCore is required for Quillnest content scripts.');
    return;
  }

  // Create isolated host container covering viewport
  const host = document.createElement('div');
  host.id = 'quillnest-root';
  host.style.position = 'fixed';
  host.style.inset = '0px';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '2147483647';

  const shadow = host.attachShadow({ mode: 'open' });

  // Load stylesheet inside shadow DOM
  const style = document.createElement('style');
  style.textContent = `
    :host {
      --bg: #ffffff;
      --sf: #ffffff;
      --ink: #0f172a;
      --mute: #64748b;
      --line: rgba(15, 23, 42, 0.12);
      --ind: #4f46e5;
      --ind2: #6366f1;
      --leaf: #059669;
      --eye: #b45309;
      --sh: 0 10px 28px rgba(15, 23, 42, 0.12), 0 2px 8px rgba(15, 23, 42, 0.06);
      --sp: cubic-bezier(0.34, 1.56, 0.64, 1);
      --surface: var(--sf);
      --shadow: var(--sh);
      --spring: var(--sp);
      --ring: rgba(79, 70, 229, 0.16);
      --tc: #4f46e5;
      /* White / light websites -> Airy frosted-pearl petals with crisp tinted rims & jewel icons */
      --petal-bg: linear-gradient(180deg, rgba(255, 255, 255, 0.98) 0%, color-mix(in srgb, var(--tc) 7%, #f8fafc) 100%);
      --petal-border: color-mix(in srgb, var(--tc) 48%, rgba(79, 70, 229, 0.24));
      --petal-shadow: 0 8px 20px rgba(15, 23, 42, 0.11), 0 2px 6px rgba(15, 23, 42, 0.06), inset 0 1px 0 #ffffff;
      --petal-hover-bg: linear-gradient(180deg, #ffffff 0%, color-mix(in srgb, var(--tc) 14%, #ffffff) 100%);
      --petal-hover-shadow: 0 0 0 2px var(--tc), 0 10px 24px color-mix(in srgb, var(--tc) 22%, rgba(15, 23, 42, 0.12));
      --petal-active-bg: linear-gradient(180deg, color-mix(in srgb, var(--tc) 14%, #ffffff), color-mix(in srgb, var(--tc) 22%, #ffffff));
      --petal-active-shadow: 0 0 0 2.5px var(--tc), 0 10px 22px color-mix(in srgb, var(--tc) 24%, rgba(15, 23, 42, 0.14));
      --glass-bg: rgba(255, 255, 255, 0.95);
      --glass-border: rgba(79, 70, 229, 0.16);
      --glass-shadow: 0 12px 32px rgba(15, 23, 42, 0.12), 0 2px 8px rgba(15, 23, 42, 0.06), inset 0 1px 0 #ffffff;
      --tip-bg: rgba(15, 23, 42, 0.92);
      --tip-fg: #f8fafc;
      --tip-border: rgba(255, 255, 255, 0.16);
      --branch-stroke: #4f46e5;
      --branch-halo: rgba(255, 255, 255, 0.96);
      --color-rim: rgba(15, 23, 42, 0.2);
      --color-inner-rim: rgba(255, 255, 255, 0.94);
      --scrim: radial-gradient(circle, rgba(99, 102, 241, 0.09), rgba(99, 102, 241, 0.02) 52%, transparent 70%);
      display: block;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      transition: opacity 120ms ease;
    }

    /* Dark / black websites -> Crisp white petals for sharp contrast */
    :host([data-page-tone="dark"]) {
      --bg: #ffffff;
      --sf: #ffffff;
      --ink: #0f172a;
      --mute: #64748b;
      --line: rgba(15, 23, 42, 0.12);
      --ind: #4f46e5;
      --ind2: #6366f1;
      --sh: 0 12px 32px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.2);
      --ring: rgba(255, 255, 255, 0.22);
      --petal-bg: linear-gradient(180deg, #ffffff 0%, #f4f6ff 100%);
      --petal-border: rgba(255, 255, 255, 0.95);
      --petal-shadow: 0 0 0 1px rgba(0, 0, 0, 0.32), 0 10px 26px rgba(0, 0, 0, 0.55), inset 0 1px 0 #ffffff;
      --petal-hover-bg: linear-gradient(180deg, #ffffff, color-mix(in srgb, var(--tc) 14%, #ffffff));
      --petal-hover-shadow: 0 0 0 2px var(--tc), 0 12px 28px rgba(0, 0, 0, 0.6), 0 0 22px rgba(255, 255, 255, 0.35);
      --petal-active-bg: linear-gradient(180deg, #ffffff, color-mix(in srgb, var(--tc) 22%, #ffffff));
      --petal-active-shadow: 0 0 0 2.5px var(--tc), 0 0 0 4.5px rgba(255, 255, 255, 0.85), 0 12px 28px rgba(0, 0, 0, 0.6);
      --glass-bg: rgba(255, 255, 255, 0.95);
      --glass-border: rgba(255, 255, 255, 0.85);
      --glass-shadow: 0 14px 36px rgba(0, 0, 0, 0.52), 0 0 0 1px rgba(0, 0, 0, 0.25);
      --tip-bg: rgba(255, 255, 255, 0.96);
      --tip-fg: #0f172a;
      --tip-border: rgba(15, 23, 42, 0.14);
      --branch-stroke: #ffffff;
      --branch-halo: rgba(15, 23, 42, 0.65);
      --color-rim: rgba(255, 255, 255, 0.9);
      --color-inner-rim: rgba(15, 23, 42, 0.35);
      --scrim: radial-gradient(circle, rgba(255, 255, 255, 0.14), rgba(255, 255, 255, 0.03) 52%, transparent 70%);
    }

    :host(.selecting) {
      opacity: 0.3;
    }

    .glass {
      background: var(--glass-bg);
      backdrop-filter: blur(18px) saturate(1.35);
      -webkit-backdrop-filter: blur(18px) saturate(1.35);
      border: 1px solid var(--glass-border);
      box-shadow: var(--glass-shadow);
      color: var(--ink);
    }

    /* 🌺 Floating Action Bubble (#b) — Crisp white+indigo orb on light pages; pure white on dark pages */
    .b {
      position: fixed;
      left: 0;
      top: 0;
      width: 46px;
      height: 46px;
      padding: 0;
      border-radius: 50%;
      background: linear-gradient(180deg, #ffffff 0%, #eef2ff 100%);
      color: #4338ca;
      border: 2px solid #4f46e5;
      box-shadow:
        0 8px 22px rgba(79, 70, 229, 0.18),
        0 2px 6px rgba(15, 23, 42, 0.08),
        inset 0 1px 0 #ffffff;
      cursor: grab;
      touch-action: none;
      pointer-events: auto;
      z-index: 2147483650;
      display: grid;
      place-items: center;
      transition: transform 0.42s var(--spring), opacity 0.2s ease, box-shadow 0.22s ease, border-color 0.2s ease, background 0.2s ease, color 0.2s ease;
      user-select: none;
      -webkit-user-select: none;
      opacity: 1 !important;
    }

    :host([data-page-tone="dark"]) .b {
      background: linear-gradient(180deg, #ffffff 0%, #f4f6ff 100%);
      color: #4338ca;
      border: 1.5px solid rgba(255, 255, 255, 0.96);
      box-shadow:
        0 0 0 1px rgba(0, 0, 0, 0.32),
        0 10px 26px rgba(0, 0, 0, 0.55),
        inset 0 1px 0 #ffffff;
    }

    .b.has-mode:not(.is-open) {
      border-color: #4f46e5;
      color: #4338ca;
      box-shadow:
        0 0 0 2.5px #ffffff,
        0 0 0 4.5px #4f46e5,
        0 10px 24px rgba(79, 70, 229, 0.26);
    }

    :host([data-page-tone="dark"]) .b.has-mode:not(.is-open) {
      border-color: #4f46e5;
      color: #4f46e5;
      box-shadow:
        0 0 0 2px #4f46e5,
        0 0 0 4.5px rgba(255, 255, 255, 0.85),
        0 10px 26px rgba(0, 0, 0, 0.6);
    }

    .b:hover, .b:focus-visible {
      transform: scale(1.08);
      outline: none;
      border-color: #4338ca;
      box-shadow:
        0 0 0 3px rgba(79, 70, 229, 0.16),
        0 10px 26px rgba(79, 70, 229, 0.24);
    }

    :host([data-page-tone="dark"]) .b:hover,
    :host([data-page-tone="dark"]) .b:focus-visible {
      border-color: #4f46e5;
      box-shadow:
        0 0 0 2px #4f46e5,
        0 12px 28px rgba(0, 0, 0, 0.6),
        0 0 22px rgba(255, 255, 255, 0.35);
    }

    .b.drag {
      transition: none;
      cursor: grabbing;
    }

    .b:not(:hover):not(.is-open):not(.drag):not(:focus-visible):not(.has-mode) {
      opacity: 0.92;
    }

    .b svg {
      position: absolute;
      width: 21px;
      height: 21px;
      filter: none;
      transition: transform 0.4s var(--spring), opacity 0.2s ease;
    }

    .b .x {
      opacity: 0;
      transform: rotate(-90deg);
    }

    .b.is-open .x {
      opacity: 1;
      transform: none;
    }

    .b.is-open .pen {
      opacity: 0;
      transform: rotate(90deg);
    }

    /* Radial Blooming Petals Container */
    .fl {
      position: fixed;
      left: 0;
      top: 0;
      width: 0;
      height: 0;
      z-index: 2147483634;
      pointer-events: none;
      transition: transform 0.45s var(--spring);
    }

    .fl::before {
      content: "";
      position: absolute;
      left: -136px;
      top: -136px;
      width: 272px;
      height: 272px;
      border-radius: 50%;
      background: var(--scrim);
      transform: scale(0.2);
      opacity: 0;
      transition: transform 0.55s var(--spring), opacity 0.28s ease;
    }

    .fl.open::before {
      transform: scale(1);
      opacity: 0.9;
    }

    .petal {
      position: absolute;
      left: calc(var(--s, 44px) / -2);
      top: calc(var(--s, 44px) / -2);
      width: var(--s, 44px);
      height: var(--s, 44px);
      padding: 0;
      border-radius: 50%;
      background: var(--petal-bg);
      color: var(--tc);
      border: 1.5px solid var(--petal-border);
      box-shadow: var(--petal-shadow);
      -webkit-backdrop-filter: blur(16px) saturate(1.35);
      backdrop-filter: blur(16px) saturate(1.35);
      display: grid;
      place-items: center;
      cursor: pointer;
      opacity: 0;
      pointer-events: none;
      transform: rotate(calc(var(--r, 0deg) - 70deg)) scale(0.15);
      transition: transform 0.48s var(--spring), opacity 0.2s ease, background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
      transition-delay: calc((6 - var(--i, 0)) * 18ms);
    }

    .fl.open .petal:not(.color-petal):not(.sub-petal) {
      opacity: 1;
      pointer-events: auto;
      transform: translate(var(--x, 0px), var(--y, 0px)) rotate(var(--r, 0deg)) scale(1);
      transition-delay: calc(var(--i, 0) * 40ms);
    }

    /* 🌸 When colors are bloomed, tuck away tool petals so ONLY the 6 color petals appear */
    .fl.open.colors-bloomed .petal:not(.color-petal) {
      opacity: 0 !important;
      pointer-events: none !important;
      transform: translate(0px, 0px) rotate(calc(var(--r, 0deg) - 70deg)) scale(0.12) !important;
      transition: transform 0.32s var(--spring), opacity 0.16s ease !important;
    }

    .petal .ic {
      display: grid;
      transition: transform 0.48s var(--spring);
      transition-delay: inherit;
      transform: rotate(calc(70deg - var(--r, 0deg)));
    }

    .fl.open .petal:not(.color-petal):not(.sub-petal) .ic {
      transform: rotate(calc(-1 * var(--r, 0deg)));
    }

    .petal svg {
      width: calc(var(--s, 44px) * 0.45);
      height: calc(var(--s, 44px) * 0.45);
      stroke-width: 2.2;
    }

    .petal[data-tone-tinted="true"] {
      --tc: var(--tc-light, #4f46e5);
    }

    :host([data-page-tone="dark"]) .petal[data-tone-tinted="true"] {
      --tc: var(--tc-light, #4f46e5);
    }

    .petal:not(.color-petal):hover,
    .petal:not(.color-petal):focus-visible {
      background: var(--petal-hover-bg);
      border-color: var(--tc);
      box-shadow: var(--petal-hover-shadow);
      outline: none;
    }

    .petal:not(.color-petal).on {
      background: var(--petal-active-bg);
      border-color: var(--tc);
      box-shadow: var(--petal-active-shadow);
    }

    /* 🎨 6 Vibrant Color Petals in 90 Degrees */
    .petal.color-petal {
      position: absolute;
      width: var(--s, 38px);
      height: var(--s, 38px);
      left: calc(var(--s, 38px) / -2);
      top: calc(var(--s, 38px) / -2);
      border-radius: 50%;
      background: radial-gradient(circle at 32% 30%, var(--pc-bright, #fff) 0%, var(--pcp, var(--pc, #ffd600)) 68%, var(--pc-dark, #e6b800) 100%);
      color: #0f172a;
      border: 2px solid var(--color-inner-rim);
      box-shadow: 0 0 0 1.5px var(--color-rim), 0 6px 16px rgba(15, 23, 42, 0.22);
      z-index: 2147483648;
      display: grid;
      place-items: center;
      cursor: pointer;
      opacity: 0;
      pointer-events: none;
      transform: rotate(calc(var(--r, 0deg) - 70deg)) scale(0.1);
      transition: transform 0.45s var(--spring), opacity 0.22s ease, box-shadow 0.22s ease;
      transition-delay: calc((5 - var(--ci, 0)) * 24ms);
    }

    .fl.open.colors-bloomed .petal.color-petal {
      opacity: 1;
      pointer-events: auto;
      transform: translate(var(--x, 0px), var(--y, 0px)) rotate(var(--r, 0deg)) scale(1);
      transition-delay: calc(var(--ci, 0) * 35ms + 50ms);
      box-shadow: 0 0 0 1.5px var(--color-rim), 0 6px 18px rgba(15, 23, 42, 0.26), 0 0 14px color-mix(in srgb, var(--pc, #fff) 35%, transparent);
    }

    .fl.open.colors-bloomed .petal.color-petal:hover,
    .fl.open.colors-bloomed .petal.color-petal:focus-visible {
      transform: translate(var(--x, 0px), var(--y, 0px)) rotate(var(--r, 0deg)) scale(1.22);
      box-shadow: 0 0 0 2.5px #ffffff, 0 0 0 4.5px var(--pc, #6366f1), 0 10px 26px rgba(15, 23, 42, 0.34);
      outline: none;
      z-index: 2147483650;
    }

    .fl.open.colors-bloomed .petal.color-petal.on {
      transform: translate(var(--x, 0px), var(--y, 0px)) rotate(var(--r, 0deg)) scale(1.16);
      box-shadow: 0 0 0 2.5px #ffffff, 0 0 0 5px var(--pc-dark, var(--ind)), 0 10px 24px rgba(15, 23, 42, 0.32);
      z-index: 2147483649;
    }

    .petal.color-petal .dot-core {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: rgba(15, 23, 42, 0.55);
      box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.72);
      transition: transform 0.2s ease, background-color 0.2s ease;
    }

    .fl.open.colors-bloomed .petal.color-petal:hover .dot-core,
    .fl.open.colors-bloomed .petal.color-petal.on .dot-core {
      transform: scale(1.25);
      background: #0f172a;
    }

    /* Floating Magnetic Tooltip */
    .tip {
      position: fixed;
      left: 0;
      top: 0;
      z-index: 2147483645;
      background: var(--tip-bg);
      color: var(--tip-fg);
      border: 1px solid var(--tip-border);
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.015em;
      padding: 5px 12px;
      border-radius: 999px;
      pointer-events: none;
      opacity: 0;
      -webkit-backdrop-filter: blur(12px);
      backdrop-filter: blur(12px);
      transition: opacity 0.15s ease, transform 0.12s ease;
      white-space: nowrap;
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.24);
    }

    .tip.show {
      opacity: 1;
    }

    /* 🌿 Connecting Lines & Petal Branches for Undo (Undo/Redo) and Image (Upload/Snap) */
    .petal-branch-svg {
      position: absolute;
      left: -500px;
      top: -500px;
      width: 1000px;
      height: 1000px;
      overflow: visible;
      pointer-events: none;
      z-index: 2147483644;
    }

    .branch-group {
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.25s ease;
    }

    .branch-group.open {
      opacity: 1;
    }

    .branch-line {
      fill: none;
      stroke: var(--branch-stroke);
      stroke-width: 2.5;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-dasharray: 240;
      stroke-dashoffset: 240;
      transition: stroke-dashoffset 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
      filter: drop-shadow(0 0 2px var(--branch-halo)) drop-shadow(0 2px 6px rgba(79, 70, 229, 0.35));
    }

    .branch-group.open .branch-line {
      stroke-dashoffset: 0;
    }

    .branch-dot {
      fill: var(--branch-stroke);
      stroke: var(--branch-halo);
      stroke-width: 1.6;
      opacity: 0;
      transition: opacity 0.2s ease 0.22s;
      filter: drop-shadow(0 1px 4px rgba(79, 70, 229, 0.45));
    }

    .branch-group.open .branch-dot {
      opacity: 1;
    }

    .petal.sub-petal {
      position: absolute;
      width: var(--s, 38px);
      height: var(--s, 38px);
      left: calc(var(--s, 38px) / -2);
      top: calc(var(--s, 38px) / -2);
      border-radius: 50%;
      background: var(--petal-bg);
      color: var(--tc);
      border: 1.5px solid var(--petal-border);
      box-shadow: var(--petal-shadow);
      z-index: 2147483649;
      display: grid;
      place-items: center;
      cursor: pointer;
      opacity: 0;
      pointer-events: none;
      transform: translate(var(--px, 0px), var(--py, 0px)) rotate(var(--r, 0deg)) scale(0.2);
      transition: transform 0.42s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.22s ease, background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
      padding: 0;
    }

    .petal.sub-petal.undo-sub {
      --tc: #1d4ed8;
    }

    .petal.sub-petal:not(.undo-sub) {
      --tc: #0e7490;
    }

    .petal.sub-petal.open {
      opacity: 1;
      pointer-events: auto;
      transform: translate(var(--x, 0px), var(--y, 0px)) rotate(var(--r, 0deg)) scale(1);
    }

    .petal.sub-petal .ic {
      display: grid;
      place-items: center;
      width: 100%;
      height: 100%;
      transform: rotate(calc(-1 * var(--r, 0deg)));
    }

    .petal.sub-petal svg {
      width: 18px;
      height: 18px;
    }

    .petal.sub-petal:hover,
    .petal.sub-petal:focus-visible {
      background: var(--petal-hover-bg) !important;
      color: var(--tc) !important;
      border-color: var(--tc) !important;
      box-shadow: var(--petal-hover-shadow) !important;
      transform: translate(var(--x, 0px), var(--y, 0px)) rotate(var(--r, 0deg)) scale(1.16) !important;
      outline: none;
    }

    .petal.branch-active {
      background: var(--petal-active-bg) !important;
      border-color: var(--tc) !important;
      box-shadow: var(--petal-active-shadow) !important;
    }

    /* 🌸 Compact Mode for Floating Action Bubble & Petals */
    .b.compact {
      width: 36px;
      height: 36px;
    }

    .b.compact svg {
      width: 17px;
      height: 17px;
    }

    .fl.compact .petal:not(.color-petal) {
      --s: 36px;
    }

    .fl.compact .petal.color-petal {
      --s: 28px;
    }

    .toast {
      position: fixed;
      z-index: 2147483656;
      left: 50%;
      top: 24px;
      transform: translate(-50%, -20px);
      padding: 8px 20px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 600;
      opacity: 0;
      transition: 0.35s var(--sp);
      pointer-events: none;
    }

    .toast.show {
      opacity: 1;
      transform: translate(-50%, 0);
    }

    /* 🔍 In-Page Find Bar */
    .findbar {
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%) translateY(-40px);
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 7px 14px;
      border-radius: 999px;
      z-index: 2147483655;
      pointer-events: auto;
      opacity: 0;
      transition: transform 0.3s var(--spring), opacity 0.2s ease;
    }

    .findbar.show {
      transform: translateX(-50%) translateY(0);
      opacity: 1;
    }

    .findbar input {
      border: 0;
      background: none;
      font: inherit;
      font-size: 14px;
      color: var(--ink);
      outline: 0;
      width: 190px;
    }

    .findbar input::placeholder {
      color: var(--mute);
    }

    .findbar .find-count {
      font-size: 12px;
      font-weight: 600;
      color: var(--mute);
      white-space: nowrap;
      min-width: 50px;
      text-align: center;
    }

    .findbar-btn {
      border: 0;
      background: none;
      color: var(--ink);
      border-radius: 50%;
      width: 26px;
      height: 26px;
      cursor: pointer;
      display: grid;
      place-items: center;
      font-size: 13px;
      transition: background 0.15s ease, color 0.15s ease;
    }

    .findbar-btn:hover {
      background: color-mix(in srgb, var(--ind) 16%, transparent);
      color: var(--ind);
    }
  `;

  // Markup
  const markup = `
    <div class="fl" id="fl"></div>
    <div class="tip" id="tip"></div>
    <button class="b" id="b" aria-label="Quillnest palette" aria-expanded="false">
      <svg class="pen" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 19l7-7 3 3-7 7-3-3z"/>
        <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/>
        <path d="M2 2l7.586 7.586"/>
        <circle cx="11" cy="11" r="2"/>
      </svg>
      <svg class="x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
        <path d="M18 6 6 18"/>
        <path d="m6 6 12 12"/>
      </svg>
    </button>

    <!-- 🔍 In-Page Find Bar -->
    <div class="findbar glass" id="findbar">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
      <input id="find-input" placeholder="Find highlights on page…" autocomplete="off">
      <span class="find-count" id="find-count">0 of 0</span>
      <button class="findbar-btn" id="find-prev" title="Previous match (Shift+Enter)" type="button">∧</button>
      <button class="findbar-btn" id="find-next" title="Next match (Enter)" type="button">∨</button>
      <button class="findbar-btn" id="find-close" title="Close (Esc)" type="button">✕</button>
    </div>

    <div class="toast glass" id="toast"></div>
  `;

  const container = document.createElement('div');
  container.innerHTML = markup;
  shadow.append(style, container);

  const $s = (selector) => shadow.querySelector(selector);
  const $$s = (selector) => [...shadow.querySelectorAll(selector)];

  const b = $s('#b');
  const fl = $s('#fl');
  const tip = $s('#tip');
  const toastEl = $s('#toast');
  const findbar = $s('#findbar');
  const findInput = $s('#find-input');
  const findCount = $s('#find-count');
  const findPrev = $s('#find-prev');
  const findNext = $s('#find-next');
  const findClose = $s('#find-close');

  let isCompact = false;
  let isDomainDisabled = false;

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  window.addEventListener('message', (event) => {
    if (event.data?.type === 'QUILLNEST_TOAST' && event.data.message) {
      toast(event.data.message);
    }
  });

  // --- Dynamic Radial Layout & Bubble Dragging ---
  const deg = Math.PI / 180;
  const N = 7;
  const T = QC.PETAL_TOOLS;

  let open = false;
  let edge = 'right';
  let along = window.innerHeight * 0.5;
  let drag = null;
  let pos = null;
  let lay = null;

  const TOOL_TINTS_DARK = ['#ffe066', '#ff8fb1', '#6ee7b7', '#22d3ee', '#93c5fd', '#fdba74', '#c4b5fd'];
  const TOOL_TINTS_LIGHT = ['#b45309', '#be185d', '#047857', '#0e7490', '#1d4ed8', '#c2410c', '#6d28d9'];
  const ps = T.map((tool, i) => {
    const btn = document.createElement('button');
    btn.className = 'petal';
    btn.dataset.toneTinted = 'true';
    btn.style.setProperty('--tc-dark', TOOL_TINTS_DARK[i] || '#a5b4fc');
    btn.style.setProperty('--tc-light', TOOL_TINTS_LIGHT[i] || '#4f46e5');
    btn.setAttribute('aria-label', tool.name);
    btn.style.setProperty('--i', i);
    btn.innerHTML = `<span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${tool.icon}</svg></span>`;
    btn.onpointerenter = btn.onfocus = () => showTip(btn, tool.name);
    btn.onpointerleave = btn.onblur = () => tip.classList.remove('show');
    btn.onclick = () => handlePetalClick(i, btn);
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

  const cps = colorKeys.map((cKey, i) => {
    const btn = document.createElement('button');
    btn.className = 'petal color-petal' + (cKey === highlighter.getActiveColor() ? ' on' : '');
    btn.setAttribute('aria-label', `${colorNames[i]} highlight`);
    btn.style.setProperty('--ci', i);
    const theme = brightPetalTheme[cKey] || { base: colorValues[i], bright: '#ffffff', glow: 'rgba(0,0,0,0.2)', dark: colorValues[i] };
    btn.style.setProperty('--pc', theme.base);
    btn.style.setProperty('--pcp', colorValues[i] || theme.base);
    btn.style.setProperty('--pc-bright', theme.bright);
    btn.style.setProperty('--pc-glow', theme.glow);
    btn.style.setProperty('--pc-dark', theme.dark);
    btn.innerHTML = `<span class="dot-core"></span>`;
    btn.onpointerenter = btn.onfocus = () => showTip(btn, `${colorNames[i]} highlight`);
    btn.onpointerleave = btn.onblur = () => tip.classList.remove('show');
    btn.onclick = (e) => {
      e.stopPropagation();
      highlighter.setActiveColor(cKey);
      setMode('highlight');
      updateColorPetals();
      toast(`Color: ${colorNames[i]}`);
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
    'Upload directly to browser',
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    () => executeUploadToBrowser()
  );

  const imgSubSnap = createSubPetal(
    'img-sub img-sub-snap',
    'Snap & save',
    '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    () => executeSnapAndSaveMeadow()
  );

  let activeBranch = null; // 'undo' | 'image' | null
  const undoHistory = [];
  const redoHistory = [];
  const MAX_UNDO_HISTORY = 30;

  function recordUndoAction(action) {
    if (!action) return;
    undoHistory.push(action);
    if (undoHistory.length > MAX_UNDO_HISTORY) {
      undoHistory.shift();
    }
    redoHistory.length = 0;
  }

  imageTool?.addChangeListener?.((action) => {
    recordUndoAction(action);
  });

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
      toast('Image options bloomed: Upload directly to browser or Snap & save 📁');
    }
  }

  function toggleBranch(branchName) {
    if (activeBranch === branchName) {
      closeBranches();
      if (getMode() !== 'off') setMode('off');
      toast(branchName === 'image' ? 'Image options closed' : 'Undo options closed');
    } else {
      if (getMode() !== 'off') setMode('off');
      openBranch(branchName);
    }
  }

  function executeUndo() {
    if (undoHistory.length > 0) {
      const action = undoHistory.pop();
      if (action.type === 'add-highlight' && action.data) {
        const snapshot = highlighter?.getHighlightById?.(action.data.id) || action.data;
        if (highlighter?.eraseHighlightById?.(action.data.id)) {
          redoHistory.push({ type: 'add-highlight', data: snapshot });
          toast(`Undid highlight: "${(snapshot.text || '').slice(0, 24)}…"`);
          return;
        }
      } else if (action.type === 'erase-highlight' && action.data) {
        if (highlighter?.restoreHighlightRecords) {
          highlighter.restoreHighlightRecords([action.data]);
          highlighter.persistHighlights?.();
          redoHistory.push(action);
          toast(`Restored erased highlight: "${(action.data.text || '').slice(0, 24)}…"`);
          return;
        }
      } else if (action.type === 'add-text' && action.data) {
        const liveText = textTool?.textStore?.get(action.data.id);
        const snapshot = liveText ? { ...liveText } : { ...action.data };
        if (textTool?.deleteTextNote?.(action.data.id)) {
          redoHistory.push({ type: 'add-text', data: snapshot });
          toast(`Undid text note: "${(snapshot.text || 'Note').slice(0, 24)}…"`);
          return;
        }
      } else if (action.type === 'erase-text' && action.data) {
        if (textTool?.restoreTextNote?.(action.data)) {
          redoHistory.push(action);
          toast(`Restored erased note: "${(action.data.text || 'Note').slice(0, 24)}…"`);
          return;
        }
      } else if (action.type === 'add-image' && action.data) {
        if (typeof imageTool?.removeImage === 'function' && imageTool.removeImage(action.data.id, { silent: true })) {
          redoHistory.push(action);
          toast('Undid image note 🖼️');
          return;
        }
      } else if (action.type === 'erase-image' && action.data) {
        if (imageTool?.renderImage) {
          imageTool.renderImage(action.data);
          imageTool.persistImages?.();
          redoHistory.push(action);
          toast('Restored erased image snip 🖼️');
          return;
        }
      }
    }

    let latestHl = null;
    if (highlighter?.getAllHighlights) {
      const hls = highlighter.getAllHighlights();
      for (const h of hls) {
        if (!latestHl || (h.createdAt || 0) > (latestHl.createdAt || 0)) {
          latestHl = h;
        }
      }
    }

    let latestTxt = null;
    if (textTool?.textStore) {
      for (const t of textTool.textStore.values()) {
        if (!latestTxt || (t.createdAt || 0) > (latestTxt.createdAt || 0)) {
          latestTxt = t;
        }
      }
    }

    let latestImg = null;
    if (imageTool?.imageStore) {
      for (const img of imageTool.imageStore.values()) {
        if (!latestImg || (img.createdAt || 0) > (latestImg.createdAt || 0)) {
          latestImg = img;
        }
      }
    }

    const hlTime = latestHl?.createdAt || 0;
    const txtTime = latestTxt?.createdAt || 0;
    const imgTime = latestImg?.createdAt || 0;
    const maxTime = Math.max(hlTime, txtTime, imgTime);

    if (maxTime === 0) {
      const undone = highlighter?.undoLastHighlight?.();
      if (undone) {
        redoHistory.push({ type: 'highlight', data: undone });
        toast(`Undid highlight: "${(undone.text || '').slice(0, 24)}…"`);
      } else {
        toast('Nothing to undo');
      }
    } else if (maxTime === hlTime && latestHl) {
      const undone = highlighter.undoLastHighlight();
      if (undone) {
        redoHistory.push({ type: 'highlight', data: undone });
        toast(`Undid highlight: "${(undone.text || '').slice(0, 24)}…"`);
      } else {
        toast('Nothing to undo');
      }
    } else if (maxTime === txtTime && latestTxt) {
      textTool.deleteTextNote(latestTxt.id);
      redoHistory.push({ type: 'text', data: latestTxt });
      toast(`Undid text note: "${(latestTxt.text || 'Note').slice(0, 24)}…"`);
    } else if (maxTime === imgTime && latestImg) {
      if (typeof imageTool.removeImage === 'function') {
        imageTool.removeImage(latestImg.id);
      }
      redoHistory.push({ type: 'image', data: latestImg });
      toast('Undid image snip');
    } else {
      toast('Nothing to undo');
    }
  }

  function executeRedo() {
    if (redoHistory.length === 0) {
      toast('Nothing to redo');
      return;
    }
    const item = redoHistory.pop();
    if ((item.type === 'highlight' || item.type === 'add-highlight') && item.data) {
      if (highlighter?.restoreHighlightRecords) {
        highlighter.restoreHighlightRecords([item.data]);
        highlighter.persistHighlights?.();
        undoHistory.push({ type: 'add-highlight', data: item.data });
        toast(`Redid highlight: "${(item.data.text || '').slice(0, 24)}…" ✨`);
      } else {
        toast('Restored highlight ✨');
      }
    } else if (item.type === 'erase-highlight' && item.data) {
      if (highlighter?.eraseHighlightById?.(item.data.id)) {
        undoHistory.push(item);
        toast(`Re-erased highlight: "${(item.data.text || '').slice(0, 24)}…"`);
      }
    } else if ((item.type === 'text' || item.type === 'add-text') && item.data) {
      if (textTool?.restoreTextNote?.(item.data)) {
        undoHistory.push({ type: 'add-text', data: item.data });
        toast(`Redid text note: "${(item.data.text || 'Note').slice(0, 24)}…" ✨`);
      } else if (textTool?.createText) {
        const created = textTool.createText(item.data.x, item.data.y);
        if (created) undoHistory.push({ type: 'add-text', data: { ...created } });
        toast('Restored text note ✨');
      } else {
        toast('Restored text note ✨');
      }
    } else if (item.type === 'erase-text' && item.data) {
      if (textTool?.deleteTextNote?.(item.data.id)) {
        undoHistory.push(item);
        toast('Re-erased text note');
      }
    } else if ((item.type === 'image' || item.type === 'add-image') && item.data) {
      if (imageTool?.renderImage) {
        imageTool.renderImage(item.data);
        imageTool.persistImages?.();
        undoHistory.push({ type: 'add-image', data: item.data });
        toast('Redid image snip 🖼️✨');
      } else {
        toast('Restored image ✨');
      }
    } else if (item.type === 'erase-image' && item.data) {
      if (typeof imageTool?.removeImage === 'function') {
        imageTool.removeImage(item.data.id, { silent: true });
        undoHistory.push(item);
        toast('Re-erased image snip');
      }
    }
  }

  function executeUploadToBrowser() {
    closeBranches();
    setOpen(false);
    if (imageTool?.uploadImage) {
      imageTool.uploadImage((inserted) => {
        toast(inserted
          ? 'Image uploaded directly to browser page! 📁✨'
          : 'Upload cancelled — no image was added.');
      });
    } else {
      toast('Image upload is unavailable on this page.');
    }
  }

  function executeSnapAndSaveMeadow() {
    closeBranches();
    setOpen(false, { keepMode: true });
    setMode('image');
    const started = imageTool.startRegionSnip(
      (hidden) => {
        host.style.visibility = hidden ? 'hidden' : '';
      },
      () => {
        setMode('off');
      }
    );
    if (started === false) {
      setMode('off');
      toast('A snip is already in progress. Press Esc to cancel it first.');
      return;
    }
    toast('Drag to crop region — snapped image will be placed on the page and saved 🖼️');
  }

  function center(o) {
    const k = o ? (isCompact ? 46 : 56) : (isCompact ? 30 : 38);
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
    const bRad = isCompact ? 18 : 24;

    b.style.transform = `translate(${c.x - bRad}px, ${c.y - bRad}px)`;
    fl.style.transform = `translate(${c.x}px, ${c.y}px)`;
    lay = QC.calculateRadialLayout(o.x, o.y, W, H);

    ps.forEach((p, i) => {
      const a = lay.angles[i];
      p.style.setProperty('--x', `${lay.rs[i] * Math.cos(a * deg) + o.x - c.x}px`);
      p.style.setProperty('--y', `${lay.rs[i] * Math.sin(a * deg) + o.y - c.y}px`);
      p.style.setProperty('--r', `${a + 45}deg`);
      p.style.setProperty('--s', isCompact ? `${Math.round(lay.sz[i] * 0.82)}px` : `${lay.sz[i]}px`);
    });

    // Position the 6 vibrant color petals evenly across the 90-degree fan
    const sortedIndices = Array.from({ length: ps.length }, (_, i) => i)
      .sort((i1, i2) => lay.angles[i1] - lay.angles[i2]);
    const minAngle = lay.angles[sortedIndices[0]];
    const maxAngle = lay.angles[sortedIndices[sortedIndices.length - 1]];
    const colorR = isCompact ? 72 : 86;

    cps.forEach((cp, k) => {
      const fraction = k / (cps.length - 1);
      const angle = minAngle + fraction * (maxAngle - minAngle);
      cp.style.setProperty('--x', `${colorR * Math.cos(angle * deg) + o.x - c.x}px`);
      cp.style.setProperty('--y', `${colorR * Math.sin(angle * deg) + o.y - c.y}px`);
      cp.style.setProperty('--r', `${angle + 45}deg`);
      cp.style.setProperty('--s', isCompact ? '32px' : '38px');
    });

    // Position branch lines and sub-petals for Undo (idx 4) and Image (idx 3)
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
        margin: isCompact ? 24 : 28,
        childR: isCompact ? 16 : 19,
        bubbleR: bRad,
        scale: isCompact ? 0.82 : 1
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
      childEl.style.setProperty('--s', isCompact ? '32px' : '38px');
    }

    const undoBranchPos = calculateBranchPositions(4, isCompact ? 56 : 68, isCompact ? 28 : 36);
    if (undoBranchPos) {
      const childR = isCompact ? 16 : 19;
      drawBranchCurve(undoBranchPos, undoBranchPos.x1, undoBranchPos.y1, undoLine1, undoDot1, undoSubUndo, -1, 4, childR);
      drawBranchCurve(undoBranchPos, undoBranchPos.x2, undoBranchPos.y2, undoLine2, undoDot2, undoSubRedo, 1, 4, childR);
    }

    const imgBranchPos = calculateBranchPositions(3, isCompact ? 56 : 68, isCompact ? 28 : 36);
    if (imgBranchPos) {
      const childR = isCompact ? 16 : 19;
      drawBranchCurve(imgBranchPos, imgBranchPos.x1, imgBranchPos.y1, imgLine1, imgDot1, imgSubUpload, -1, 3, childR);
      drawBranchCurve(imgBranchPos, imgBranchPos.x2, imgBranchPos.y2, imgLine2, imgDot2, imgSubSnap, 1, 3, childR);
    }
  }

  function parseRgbColor(colorStr) {
    if (!colorStr || typeof colorStr !== 'string') return null;
    const match = colorStr.match(/rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/i);
    if (!match) return null;
    const r = Number(match[1]);
    const g = Number(match[2]);
    const bVal = Number(match[3]);
    const a = match[4] !== undefined ? Number(match[4]) : 1;
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(bVal) || a < 0.12) return null;
    return { r, g, b: bVal, a };
  }

  function detectPageTone() {
    try {
      const c = center(open);
      const samplePoints = [
        [Math.max(2, Math.min(window.innerWidth - 2, Math.round(c.x))), Math.max(2, Math.min(window.innerHeight - 2, Math.round(c.y)))],
        [Math.round(window.innerWidth * 0.5), Math.round(window.innerHeight * 0.5)]
      ];
      const candidates = [];
      for (const [sx, sy] of samplePoints) {
        let cur = document.elementFromPoint(sx, sy);
        let steps = 0;
        while (cur && cur !== document.documentElement && steps < 6) {
          if (cur !== host && !candidates.includes(cur)) candidates.push(cur);
          cur = cur.parentElement;
          steps++;
        }
      }
      if (document.body) candidates.push(document.body);
      if (document.documentElement) candidates.push(document.documentElement);

      for (const el of candidates) {
        const bg = getComputedStyle(el).backgroundColor;
        const parsed = parseRgbColor(bg);
        if (parsed) {
          const lum = 0.2126 * parsed.r + 0.7152 * parsed.g + 0.0722 * parsed.b;
          return lum < 142 ? 'dark' : 'light';
        }
      }

      // If no explicit opaque background was set, check CSS color-scheme & body text color
      const rootScheme = (getComputedStyle(document.documentElement).colorScheme || '').toLowerCase();
      const bodyScheme = document.body ? (getComputedStyle(document.body).colorScheme || '').toLowerCase() : '';
      const allowsDarkCanvas = rootScheme.includes('dark') || bodyScheme.includes('dark');
      if (allowsDarkCanvas && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }

      if (document.body) {
        const fg = parseRgbColor(getComputedStyle(document.body).color);
        if (fg) {
          const fgLum = 0.2126 * fg.r + 0.7152 * fg.g + 0.0722 * fg.b;
          if (fgLum > 175) return 'dark';
        }
      }
    } catch (_) {
      // Fall back to light canvas
    }
    return 'light';
  }

  function updatePageTone() {
    const tone = detectPageTone();
    if (host.getAttribute('data-page-tone') !== tone) {
      host.setAttribute('data-page-tone', tone);
    }
  }

  function setOpen(v, opts = {}) {
    if (v) updatePageTone();
    open = v;
    fl.classList.toggle('open', v);
    if (!v) {
      fl.classList.remove('colors-bloomed');
      closeBranches();
      if (!opts.keepMode && getMode() !== 'off') {
        setMode('off');
      }
    } else if (getMode() === 'highlight') {
      fl.classList.add('colors-bloomed');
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
      const bRad = isCompact ? 18 : 24;
      b.style.transform = `translate(${e.clientX - bRad}px, ${e.clientY - bRad}px)`;
      pos = { x: e.clientX, y: e.clientY };
      fl.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    }
  };

  function handleCenterButtonClick() {
    if (open) {
      // Single click on center ✕ completely closes colors, tools, and active pencil/tool mode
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
      updatePageTone();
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
    const current = shadow.activeElement;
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

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (findbar.classList.contains('show')) {
        closeFindBar();
      } else if (fl.classList.contains('colors-bloomed')) {
        // Stage 1 on Escape: close colors
        fl.classList.remove('colors-bloomed');
      } else if (open) {
        // Stage 2 on Escape: close palette
        setOpen(false);
        b.focus();
      } else if (getMode() !== 'off') {
        setMode('off');
      }
    }
  });

  window.addEventListener('resize', place);
  place();

  // --- Tool & Highlighter Modes Binding ---
  const cursorStyle = document.createElement('style');
  const highlighterCursor = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="m5 25 3-8L21 4a3 3 0 0 1 4 0l3 3a3 3 0 0 1 0 4L16 23l-8 3z" fill="#4f46e5" stroke="#4f46e5" stroke-width="2" stroke-linejoin="round"/><path d="m8 17 7 7M5 25l-1 4 4-1" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  cursorStyle.textContent = `* { cursor: url("data:image/svg+xml,${encodeURIComponent(highlighterCursor)}") 4 28, crosshair !important; }`;

  const eraserCursorStyle = document.createElement('style');
  const eraserCursor = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="m5 19 13-13a3 3 0 0 1 4.2 0l4.8 4.8a3 3 0 0 1 0 4.2L14 28H8l-3-3a4.2 4.2 0 0 1 0-6z" fill="#dc2626" stroke="#dc2626" stroke-width="2" stroke-linejoin="round"/><path d="m11 13 9 9" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;
  eraserCursorStyle.textContent = `* { cursor: url("data:image/svg+xml,${encodeURIComponent(eraserCursor)}") 4 28, cell !important; }`;

  const textCursorStyle = document.createElement('style');
  textCursorStyle.textContent = '* { cursor: crosshair !important; }';

  function getMode() {
    return highlighter.getMode();
  }

  function setMode(nextMode) {
    if (!highlighter.setMode(nextMode)) return;

    textTool.setMode(nextMode);
    imageTool.setMode(nextMode);

    cursorStyle.remove();
    eraserCursorStyle.remove();
    textCursorStyle.remove();

    if (nextMode === 'highlight') {
      document.documentElement.append(cursorStyle);
      fl.classList.add('colors-bloomed');
      updateColorPetals();
    } else {
      fl.classList.remove('colors-bloomed');
    }

    if (nextMode === 'erase') {
      document.documentElement.append(eraserCursorStyle);
    } else if (nextMode === 'text') {
      document.documentElement.append(textCursorStyle);
    }

    // Update petal active states (only the active tool stays highlighted)
    b.classList.toggle('has-mode', nextMode !== 'off');
    ps.forEach((p, idx) => {
      if (nextMode === 'highlight' && idx === 0) p.classList.add('on');
      else if (nextMode === 'text' && idx === 1) p.classList.add('on');
      else if (nextMode === 'image' && idx === 3) p.classList.add('on');
      else if (nextMode === 'erase' && idx === 5) p.classList.add('on');
      else p.classList.remove('on');
    });
  }

  function handlePetalClick(index, btn) {
    if (index !== 0) {
      fl.classList.remove('colors-bloomed');
    }
    if (index !== 4 && activeBranch === 'undo') {
      closeBranches();
    }
    if (index !== 3 && activeBranch === 'image') {
      closeBranches();
    }

    switch (index) {
      case 0: // Highlight
        closeBranches();
        if (getMode() === 'highlight') {
          setMode('off');
          toast('Highlighter off');
        } else {
          setMode('highlight');
          fl.classList.add('colors-bloomed');
          updateColorPetals();
          toast('Highlighter ready. Pick a color or drag across text.');
        }
        break;
      case 1: // Text Note
        closeBranches();
        if (getMode() === 'text') {
          setMode('off');
          toast('Text note off');
        } else {
          setMode('text');
          toast('Text note ready. Click anywhere on page.');
        }
        break;
      case 2: // Find
        closeBranches();
        if (getMode() !== 'off') setMode('off');
        if (findbar && findbar.classList.contains('show')) {
          closeFindBar();
          toast('Find bar closed');
        } else {
          openFindBar();
        }
        break;
      case 3: // Image Snip (Toggle connecting branches & mode off when clicked again)
        if (getMode() === 'image' && activeBranch !== 'image') {
          setMode('off');
          toast('Image tool closed');
        } else {
          toggleBranch('image');
        }
        break;
      case 4: // Undo (Toggle Undo/Redo connecting branches)
        toggleBranch('undo');
        break;
      case 5: // Eraser
        closeBranches();
        setMode(getMode() === 'erase' ? 'off' : 'erase');
        toast(getMode() === 'erase' ? 'Eraser active. Click marks to remove.' : 'Eraser off');
        break;
      case 6: // Meadow Sanctuary (Opens Settings Sanctuary in new tab)
        closeBranches();
        setOpen(false);
        if (!globalThis.chrome?.runtime?.id) {
          toast('Extension reloaded — please refresh this page to open Dashboard.');
          break;
        }
        try {
          chrome.runtime.sendMessage({ action: 'OPEN_SETTINGS' }, (res) => {
            if (chrome.runtime.lastError || res?.error) {
              toast('Could not open Dashboard — try refreshing this page.');
            }
          });
          toast('Opening Quillnest Dashboard…');
        } catch (_) {
          toast('Extension reloaded — please refresh this page to open Dashboard.');
        }
        break;
    }
  }

  // --- Find Bar Controller ---
  let findMatches = [];
  let currentFindIndex = -1;

  function openFindBar() {
    setOpen(false);
    if (findbar) findbar.classList.add('show');
    if (findInput) {
      findInput.focus();
      findInput.select();
    }
    updateFindMatches();
  }

  function closeFindBar() {
    if (findbar) findbar.classList.remove('show');
    findMatches = [];
    currentFindIndex = -1;
    if (findCount) findCount.textContent = '0 of 0';
  }

  function updateFindMatches() {
    const query = findInput ? findInput.value.trim().toLowerCase() : '';
    const allHl = (highlighter && typeof highlighter.getAllHighlights === 'function')
      ? (highlighter.getAllHighlights() || [])
      : [];
    const allNotes = (textTool && typeof textTool.getAllTextNotes === 'function')
      ? (textTool.getAllTextNotes() || [])
      : [];

    findMatches = [];
    if (query) {
      allHl.forEach((h) => {
        if (h && h.text && h.text.toLowerCase().includes(query)) {
          findMatches.push({ type: 'highlight', id: h.id, text: h.text });
        }
      });
      allNotes.forEach((n) => {
        if (n && n.text && n.text.toLowerCase().includes(query)) {
          findMatches.push({ type: 'text', id: n.id, text: n.text });
        }
      });
    }

    if (findMatches.length > 0) {
      currentFindIndex = 0;
      if (findCount) findCount.textContent = `1 of ${findMatches.length}`;
      scrollToFindMatch(0);
    } else {
      currentFindIndex = -1;
      const count = allHl.length;
      if (findCount) findCount.textContent = query ? '0 of 0' : `${count} marks`;
    }
  }

  function navigateFind(dir) {
    if (!findMatches || findMatches.length === 0) return;
    currentFindIndex = (currentFindIndex + dir + findMatches.length) % findMatches.length;
    if (findCount) {
      findCount.textContent = `${currentFindIndex + 1} of ${findMatches.length}`;
    }
    scrollToFindMatch(currentFindIndex);
  }

  function scrollToFindMatch(index) {
    const match = findMatches[index];
    if (!match) return;
    try {
      if (match.type === 'highlight') {
        const item = highlighter.getHighlightById?.(match.id);
        const range = item?.ranges?.[0];
        if (range && range.startContainer) {
          const el = range.startContainer.parentElement || range.startContainer;
          if (el && typeof el.scrollIntoView === 'function') {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            flashElement(el);
          }
        }
      } else if (match.type === 'text') {
        const noteEl = document.querySelector(`[data-quillnest-note-id="${match.id}"]`) ||
          document.querySelector(`#quillnest-note-${match.id}`) ||
          document.querySelector(`.quillnest-text-note[data-id="${match.id}"]`);
        if (noteEl && typeof noteEl.scrollIntoView === 'function') {
          noteEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          flashElement(noteEl);
        }
      }
    } catch (e) {
      console.warn('Could not scroll to find match', e);
    }
  }

  function flashElement(el) {
    if (!el || !el.style) return;
    const origOutline = el.style.outline;
    const origTransition = el.style.transition;
    el.style.transition = 'outline 0.2s ease';
    el.style.outline = '3px solid #4f46e5';
    setTimeout(() => {
      if (!el || !el.style) return;
      el.style.outline = origOutline;
      el.style.transition = origTransition;
    }, 1500);
  }

  if (findInput) {
    findInput.oninput = updateFindMatches;
    findInput.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        navigateFind(e.shiftKey ? -1 : 1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeFindBar();
      }
    };
  }
  if (findNext) findNext.onclick = () => navigateFind(1);
  if (findPrev) findPrev.onclick = () => navigateFind(-1);
  if (findClose) findClose.onclick = closeFindBar;

  // Color petal active updates
  function updateColorPetals() {
    const cur = highlighter.getActiveColor();
    cps.forEach((cp, idx) => {
      cp.classList.toggle('on', colorKeys[idx] === cur);
    });
  }

  // --- Page Interactions (Text, Eraser, Drag-Fade) ---
  let pageMouseDown = false;
  let autoFadeWhileDragging = true;

  function eraseAtPoint(x, y) {
    const id = highlighter.findHighlightAtPoint(x, y);
    if (id !== null) {
      const item = highlighter.getHighlightById?.(id);
      if (highlighter.eraseHighlightById(id) && item) {
        recordUndoAction({ type: 'erase-highlight', data: item });
      }
      const snippet = item?.text ? `"${item.text.slice(0, 24)}…"` : '';
      toast(`Erased highlight ${snippet}`);
      return true;
    }
    const textId = textTool.findTextNoteAtPoint(x, y);
    if (textId !== null) {
      const txtItem = textTool.textStore?.get(textId);
      const snapshot = txtItem ? { ...txtItem } : null;
      if (textTool.deleteTextNote(textId) && snapshot) {
        recordUndoAction({ type: 'erase-text', data: snapshot });
      }
      toast('Erased text note');
      return true;
    }
    if (imageTool.deleteImageAtPoint(x, y)) {
      toast('Erased image note');
      return true;
    }
    return false;
  }

  document.addEventListener('click', (event) => {
    if (host.contains(event.target)) return;

    if (getMode() === 'erase') {
      event.preventDefault();
      event.stopPropagation();
      eraseAtPoint(event.clientX, event.clientY);
      return;
    }

    if (getMode() === 'text' && !textTool.containsTarget(event.target)) {
      event.preventDefault();
      event.stopPropagation();
      const created = textTool.createText(event.pageX, event.pageY);
      if (created) {
        recordUndoAction({ type: 'add-text', data: { ...created } });
      }
    }
  }, true);

  document.addEventListener('mousedown', (event) => {
    if (!host.contains(event.target)) {
      pageMouseDown = true;
      if (autoFadeWhileDragging) {
        host.classList.add('selecting');
      }
      if (getMode() === 'erase') {
        event.preventDefault();
        eraseAtPoint(event.clientX, event.clientY);
      }
    }
  });

  document.addEventListener('mousemove', (event) => {
    if (pageMouseDown && getMode() === 'erase') {
      eraseAtPoint(event.clientX, event.clientY);
    }
  });

  document.addEventListener('mouseup', (event) => {
    if (!pageMouseDown) return;
    pageMouseDown = false;
    host.classList.remove('selecting');

    if (host.contains(event.target)) return;

    if (getMode() === 'highlight') {
      const newId = highlighter.highlightSelection();
      if (newId) {
        const snapshot = highlighter.getHighlightById?.(newId);
        if (snapshot) {
          recordUndoAction({ type: 'add-highlight', data: snapshot });
        }
      }
    } else if (getMode() === 'erase') {
      eraseAtPoint(event.clientX, event.clientY);
    }
  });

  document.addEventListener('paste', (event) => {
    // 1. Never paste if Quillnest is disabled on this domain
    if (isDomainDisabled) return;

    // 2. ONLY intercept paste if user explicitly triggered Image mode!
    if (getMode() !== 'image') return;

    // 3. Never intercept paste inside text inputs, textareas, contenteditable editors, or forms
    const target = event.target;
    if (target && (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable ||
      Boolean(target.closest?.('input, textarea, [contenteditable="true"]'))
    )) {
      return;
    }

    // 4. Check if clipboard actually has an image
    const items = Array.from(event.clipboardData?.items || []);
    const hasImage = items.some((item) => item.type && item.type.startsWith('image/'));
    if (!hasImage) {
      return; // Plain text or non-image paste: let browser handle natively!
    }

    if (imageTool.insertImageFromPasteEvent(event)) {
      setMode('off');
      toast('📷 Image note pasted onto page & saved as an image note');
    }
  });

  function updateDomainVisibility(disabledDomains) {
    const hostname = window.location.hostname;
    isDomainDisabled = Array.isArray(disabledDomains) && disabledDomains.includes(hostname);
    host.style.display = isDomainDisabled ? 'none' : '';
  }

  // Load Preferences & Sync with Extension Popup Settings
  if (globalThis.chrome?.storage?.local) {
    globalThis.chrome.storage.local.get(['highlighterSettings', 'quillnestSettings', 'quillnestDisabledDomains'], (res) => {
      const s = { ...(res?.highlighterSettings || {}), ...(res?.quillnestSettings || {}) };
      if (typeof s.autoFadeWhileDragging === 'boolean') {
        autoFadeWhileDragging = s.autoFadeWhileDragging;
      }
      if (typeof s.compactToolbar === 'boolean') {
        isCompact = s.compactToolbar;
        b.classList.toggle('compact', isCompact);
        fl.classList.toggle('compact', isCompact);
        place();
      }
      if (s.defaultColor) {
        highlighter.setActiveColor(s.defaultColor);
        updateColorPetals();
      }
      if (res?.quillnestDisabledDomains) {
        updateDomainVisibility(res.quillnestDisabledDomains);
      }
    });

    if (globalThis.chrome?.storage?.onChanged) {
      globalThis.chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        if (changes.quillnestDisabledDomains) {
          updateDomainVisibility(changes.quillnestDisabledDomains.newValue);
        }
        if (changes.quillnestSettings || changes.highlighterSettings) {
          const s = { ...(changes.highlighterSettings?.newValue || {}), ...(changes.quillnestSettings?.newValue || {}) };
          if (typeof s.compactToolbar === 'boolean') {
            isCompact = s.compactToolbar;
            b.classList.toggle('compact', isCompact);
            fl.classList.toggle('compact', isCompact);
            place();
          }
          if (typeof s.autoFadeWhileDragging === 'boolean') {
            autoFadeWhileDragging = s.autoFadeWhileDragging;
          }
          if (s.defaultColor) {
            highlighter.setActiveColor(s.defaultColor);
            updateColorPetals();
          }
        }
      });
    }
  }

  document.documentElement.append(host);
  updatePageTone();

  // Keep page tone synced with dynamic theme switches (SPA dark/light toggles, OS scheme)
  let toneTimer = null;
  const scheduleToneUpdate = () => {
    clearTimeout(toneTimer);
    toneTimer = setTimeout(updatePageTone, 120);
  };
  if (typeof MutationObserver === 'function') {
    const toneObserver = new MutationObserver(scheduleToneUpdate);
    toneObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'data-color-mode', 'data-mode', 'style']
    });
    if (document.body) {
      toneObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ['class', 'data-theme', 'data-color-mode', 'data-mode', 'style']
      });
    }
  }
  window.matchMedia?.('(prefers-color-scheme: dark)')?.addEventListener?.('change', scheduleToneUpdate);

  // Dashboard media-library actions (Snip / Place image)
  if (globalThis.chrome?.runtime?.onMessage) {
    globalThis.chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message?.type === 'START_SNIP') {
        if (imageTool.isSnipping) {
          sendResponse({ error: 'A snip is already in progress.' });
          return false;
        }

        imageTool.setMode('image');
        const started = imageTool.startRegionSnip(
          (hidden) => {
            host.style.visibility = hidden ? 'hidden' : '';
          },
          () => {
            imageTool.setMode('off');
          }
        );
        sendResponse(started
          ? { ok: true }
          : { error: 'The snip tool could not start on this page.' });
        return false;
      }

      if (message?.type === 'PLACE_IMAGE') {
        if (typeof message.dataUrl !== 'string' || !message.dataUrl.startsWith('data:image/')) {
          sendResponse({ error: 'This media item has no image data to place.' });
          return false;
        }

        const preview = new Image();
        preview.onload = () => {
          try {
            const maxWidth = Math.min(480, Math.max(160, window.innerWidth * 0.8));
            const maxHeight = Math.min(400, Math.max(160, window.innerHeight * 0.8));
            const scale = Math.min(1, maxWidth / preview.naturalWidth, maxHeight / preview.naturalHeight);
            const width = Math.max(1, Math.round(preview.naturalWidth * scale));
            const height = Math.max(1, Math.round(preview.naturalHeight * scale));
            const placed = imageTool.placeImage(message.dataUrl, width, height, undefined, undefined, { name: message.title || '' });
            sendResponse(placed
              ? { ok: true, id: placed.id }
              : { error: 'The image could not be placed on this page.' });
          } catch (error) {
            sendResponse({ error: error.message || 'The image could not be placed on this page.' });
          }
        };
        preview.onerror = () => sendResponse({ error: 'The image data could not be decoded.' });
        preview.src = message.dataUrl;
        return true;
      }

      return false;
    });
  }
})();
