(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const QC = globalThis.QuillnestCore;

  const domainEl = $('#pop-domain');
  const marksCountEl = $('#pop-marks-count');
  const keepToolbarSw = $('#pop-keep-toolbar');
  const autoSaveSw = $('#pop-auto-save');
  const compactToolbarSw = $('#pop-compact-toolbar');
  const openMeadowBtn = $('#pop-open-meadow');
  const miniCat = $('#pop-mini-cat');
  const catText = $('#pop-cat-text');

  let currentUrl = '';
  let currentDomain = '';

  function applyPopupTheme(settings) {
    const s = settings || {};
    const phase = (s.skyPhase === 'night' || s.darkTheme === true) ? 'night' : 'dusk';
    const isLight = phase === 'dusk';
    document.documentElement.dataset.ph = phase;
    document.documentElement.dataset.theme = isLight ? 'light' : 'dark';
    if (document.body) {
      document.body.dataset.ph = phase;
      document.body.dataset.theme = isLight ? 'light' : 'dark';
    }
    if (QC && QC.applySky) {
      QC.applySky(phase, document.body, null);
    }
  }

  // Default to dashboard Dusk (White / Biscuit & Navy) until storage loads
  applyPopupTheme({ skyPhase: 'dusk' });

  // Get current active tab
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    if (!tab?.url) return;

    currentUrl = tab.url;
    try {
      const u = new URL(tab.url);
      currentDomain = u.hostname || 'This Page';
      if (domainEl) domainEl.textContent = currentDomain;
    } catch {
      currentDomain = 'This Page';
      if (domainEl) domainEl.textContent = currentDomain;
    }

    loadSettingsAndMarks();
  });

  function loadSettingsAndMarks() {
    chrome.storage.local.get(null, (allData) => {
      // 1. Check if toolbar is kept on this domain
      const disabledDomains = Array.isArray(allData.quillnestDisabledDomains) ? allData.quillnestDisabledDomains : [];
      if (keepToolbarSw) {
        keepToolbarSw.checked = !disabledDomains.includes(currentDomain);
      }

      // 2. Check auto-save setting
      const s = allData.quillnestSettings || allData.highlighterSettings || {};
      if (autoSaveSw) {
        autoSaveSw.checked = s.autoSaveMarks !== false; // default true
      }

      // 3. Check compact toolbar setting ("make it small")
      if (compactToolbarSw) {
        compactToolbarSw.checked = Boolean(s.compactToolbar);
      }

      // 4. Sync popup theme with dashboard skyPhase (Dusk = Biscuit & Navy, Night = Obsidian Black)
      applyPopupTheme(s);

      // 5. Count marks for current page (highlights, text notes, and image snips)
      let pageHighlights = 0;
      let pageImages = 0;
      let pageTexts = 0;
      Object.entries(allData).forEach(([key, val]) => {
        if (!key.includes(currentDomain) || !Array.isArray(val)) return;
        if (key.startsWith('image_notes_')) pageImages += val.length;
        else if (key.startsWith('text_notes_')) pageTexts += val.length;
        else if (key.startsWith('http://') || key.startsWith('https://') || key.startsWith('file://')) pageHighlights += val.length;
      });

      const totalMarks = pageHighlights + pageImages + pageTexts;
      if (marksCountEl) {
        if (totalMarks === 0) {
          marksCountEl.textContent = '0 marks';
        } else {
          const parts = [];
          if (pageHighlights > 0) parts.push(`${pageHighlights} hl`);
          if (pageImages > 0) parts.push(`${pageImages} img`);
          if (pageTexts > 0) parts.push(`${pageTexts} txt`);
          marksCountEl.textContent = `${totalMarks} mark${totalMarks === 1 ? '' : 's'} (${parts.join(', ')})`;
        }
      }
    });
  }

  // Live sync theme, marks count, and toggles in real time if storage changes while popup is open
  if (chrome?.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (changes.quillnestSettings || changes.highlighterSettings) {
        const s = changes.quillnestSettings?.newValue || changes.highlighterSettings?.newValue || {};
        applyPopupTheme(s);
      }
      loadSettingsAndMarks();
    });
  }

  // Setting 1: Keep Toolbar on this Website
  if (keepToolbarSw) {
    keepToolbarSw.onchange = () => {
      const keep = keepToolbarSw.checked;
      chrome.storage.local.get('quillnestDisabledDomains', (res) => {
        let list = Array.isArray(res.quillnestDisabledDomains) ? res.quillnestDisabledDomains : [];
        if (keep) {
          list = list.filter((d) => d !== currentDomain);
        } else {
          if (!list.includes(currentDomain)) list.push(currentDomain);
        }
        chrome.storage.local.set({ quillnestDisabledDomains: list });
      });
    };
  }

  // Setting 2: Save Every Time You Visit
  if (autoSaveSw) {
    autoSaveSw.onchange = () => {
      const autoSave = autoSaveSw.checked;
      chrome.storage.local.get(['quillnestSettings', 'highlighterSettings'], (res) => {
        const s = { ...(res.quillnestSettings || res.highlighterSettings || {}), autoSaveMarks: autoSave };
        chrome.storage.local.set({ quillnestSettings: s, highlighterSettings: s });
      });
    };
  }

  // Setting 3: Make Toolbar Small (Compact Mode)
  if (compactToolbarSw) {
    compactToolbarSw.onchange = () => {
      const compact = compactToolbarSw.checked;
      chrome.storage.local.get(['quillnestSettings', 'highlighterSettings'], (res) => {
        const s = { ...(res.quillnestSettings || res.highlighterSettings || {}), compactToolbar: compact };
        chrome.storage.local.set({ quillnestSettings: s, highlighterSettings: s });
      });
    };
  }

  // Open Full Meadow Sanctuary (Screenshot 1)
  if (openMeadowBtn) {
    openMeadowBtn.onclick = () => {
      chrome.tabs.create({ url: chrome.runtime.getURL('settings.html') });
      window.close();
    };
  }

  // Reload Extension
  const reloadBtn = $('#pop-reload-btn');
  if (reloadBtn) {
    reloadBtn.onclick = () => {
      chrome.runtime.sendMessage({ action: 'RELOAD_EXTENSION' });
      window.close();
    };
  }

  // Mini Cat Petting Interaction
  if (miniCat) {
    miniCat.onclick = () => {
      const purrs = ['Purr… ❤️', 'Meow~ 🌸', 'Purrrr… 🐾', 'Soft purr ✨'];
      if (catText) {
        catText.textContent = purrs[Math.floor(Math.random() * purrs.length)];
        setTimeout(() => (catText.textContent = 'Purr…'), 2000);
      }
    };
  }
})();
