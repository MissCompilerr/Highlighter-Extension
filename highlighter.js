(() => {
  let highlightStyle;
  let activeColor = 'yellow';
  let maxOverlapLayers = 2;
  let mode = 'off';
  let storageKey;
  let restorePromise = Promise.resolve();
  let restoreSucceeded = false;
  let storageWriteQueue = Promise.resolve();
  let clearRequested = false;
  let autoSaveEnabled = true;
  let storageListenerRegistered = false;
  const highlightStore = new Map();
  const highlightsByColor = new Map();
  const settingsStorageKey = 'highlighterSettings';
  const highlightColors = {
    yellow: '#ffe066',
    green: '#b7efc5',
    blue: '#b8dcff',
    pink: '#ffc2d1',
    purple: '#d8b4fe',
    orange: '#fed7aa',
  };

  function generateHighlightId() {
    let id;
    do {
      id = `hl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    } while (highlightStore.has(id));
    return id;
  }

  function getNodePath(node) {
    const path = [];
    let current = node;
    while (current && current !== document.body) {
      const parent = current.parentNode;
      if (!parent) {
        return null;
      }

      const index = Array.prototype.indexOf.call(parent.childNodes, current);
      if (index < 0) {
        return null;
      }

      path.unshift(index);
      current = parent;
    }

    return current === document.body ? path : null;
  }

  function getNodeAtPath(path) {
    if (!Array.isArray(path) || !document.body) {
      return null;
    }

    let node = document.body;
    for (const index of path) {
      if (!Number.isInteger(index) || index < 0 || index >= node.childNodes.length) {
        return null;
      }
      node = node.childNodes[index];
    }
    return node;
  }

  function getBoundaryLimit(node) {
    if (node.nodeType === window.Node.TEXT_NODE || node.nodeType === window.Node.CDATA_SECTION_NODE) {
      return node.length;
    }
    return node.childNodes.length;
  }

  function isValidBoundary(node, offset) {
    return node && Number.isInteger(offset) && offset >= 0 && offset <= getBoundaryLimit(node);
  }

  function serializeRange(range) {
    const body = document.body;
    const startContainerPath = getNodePath(range.startContainer);
    const endContainerPath = getNodePath(range.endContainer);
    if (!body || !startContainerPath || !endContainerPath) {
      return null;
    }

    const prefixRange = document.createRange();
    prefixRange.selectNodeContents(body);
    prefixRange.setEnd(range.startContainer, range.startOffset);

    const suffixRange = document.createRange();
    suffixRange.selectNodeContents(body);
    suffixRange.setStart(range.endContainer, range.endOffset);

    return {
      text: range.toString(),
      prefix: prefixRange.toString().slice(-30),
      suffix: suffixRange.toString().slice(0, 30),
      startContainerPath,
      startOffset: range.startOffset,
      endContainerPath,
      endOffset: range.endOffset,
    };
  }

  function commonPrefixLength(first, second) {
    let length = 0;
    while (length < first.length && length < second.length && first[length] === second[length]) {
      length += 1;
    }
    return length;
  }

  function commonSuffixLength(first, second) {
    let length = 0;
    while (
      length < first.length &&
      length < second.length &&
      first[first.length - length - 1] === second[second.length - length - 1]
    ) {
      length += 1;
    }
    return length;
  }

  function createRangeAtTextOffsets(startOffset, endOffset, expectedText) {
    const body = document.body;
    if (!body) {
      return null;
    }

    const textNodes = [];
    const walker = document.createTreeWalker(body, window.NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      textNodes.push(walker.currentNode);
    }

    const findBoundary = (offset) => {
      let textOffset = 0;
      for (const node of textNodes) {
        const nextOffset = textOffset + node.length;
        if (offset <= nextOffset) {
          return { node, offset: offset - textOffset };
        }
        textOffset = nextOffset;
      }
      return null;
    };

    const start = findBoundary(startOffset);
    const end = findBoundary(endOffset);
    if (!start || !end) {
      return null;
    }

    const range = document.createRange();
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset);
    return range.toString() === expectedText ? range : null;
  }

  function deserializeRange(serializedData) {
    if (!serializedData || typeof serializedData.text !== 'string' || !document.body) {
      return null;
    }

    const startContainer = getNodeAtPath(serializedData.startContainerPath);
    const endContainer = getNodeAtPath(serializedData.endContainerPath);
    if (
      isValidBoundary(startContainer, serializedData.startOffset) &&
      isValidBoundary(endContainer, serializedData.endOffset)
    ) {
      const range = document.createRange();
      range.setStart(startContainer, serializedData.startOffset);
      range.setEnd(endContainer, serializedData.endOffset);
      if (range.toString() === serializedData.text) {
        return range;
      }
    }

    const bodyText = document.body.textContent || '';
    const prefix = typeof serializedData.prefix === 'string' ? serializedData.prefix : '';
    const suffix = typeof serializedData.suffix === 'string' ? serializedData.suffix : '';
    let bestIndex = -1;
    let bestScore = -1;
    let bestMatchCount = 0;
    let searchFrom = 0;

    while (serializedData.text.length > 0) {
      const index = bodyText.indexOf(serializedData.text, searchFrom);
      if (index < 0) {
        break;
      }

      const precedingText = bodyText.slice(Math.max(0, index - prefix.length), index);
      const followingText = bodyText.slice(index + serializedData.text.length);
      const score =
        commonSuffixLength(prefix, precedingText) +
        commonPrefixLength(suffix, followingText);
      if (score > bestScore) {
        bestIndex = index;
        bestScore = score;
        bestMatchCount = 1;
      } else if (score === bestScore) {
        bestMatchCount += 1;
      }
      searchFrom = index + 1;
    }

    if (bestIndex < 0) {
      return null;
    }

    return createRangeAtTextOffsets(bestIndex, bestIndex + serializedData.text.length, serializedData.text);
  }

  function isContextInvalidatedError(err) {
    const msg = String(err?.message || err || '');
    return msg.includes('Extension context invalidated') || msg.includes('chrome.storage.local is unavailable');
  }

  function getStorageArea() {
    const storageArea = globalThis.chrome?.storage?.local;
    if (!storageArea) {
      return null;
    }
    return storageArea;
  }

  function getStoredValue(key) {
    return new Promise((resolve, reject) => {
      const storageArea = getStorageArea();
      if (!storageArea) {
        resolve(undefined);
        return;
      }

      try {
        storageArea.get(key, (result) => {
          const error = globalThis.chrome?.runtime?.lastError;
          if (error) {
            if (isContextInvalidatedError(error)) {
              resolve(undefined);
              return;
            }
            reject(new Error(error.message));
            return;
          }
          resolve(result ? result[key] : undefined);
        });
      } catch (err) {
        if (isContextInvalidatedError(err)) {
          resolve(undefined);
          return;
        }
        reject(err);
      }
    });
  }

  function getStoredHighlights() {
    return getStoredValue(storageKey).then((records) => (Array.isArray(records) ? records : []));
  }

  function storeHighlights(records) {
    return new Promise((resolve, reject) => {
      const storageArea = getStorageArea();
      if (!storageArea) {
        resolve();
        return;
      }

      try {
        storageArea.set({ [storageKey]: records }, () => {
          const error = globalThis.chrome?.runtime?.lastError;
          if (error) {
            if (isContextInvalidatedError(error)) {
              resolve();
              return;
            }
            reject(new Error(error.message));
            return;
          }
          resolve();
        });
      } catch (err) {
        if (isContextInvalidatedError(err)) {
          resolve();
          return;
        }
        reject(err);
      }
    });
  }

  function normalizePageUrl(url) {
    const normalizedUrl = new URL(url);
    normalizedUrl.hash = '';
    return normalizedUrl.href;
  }

  function waitForDomSettle() {
    return new Promise((resolve) => {
      const scheduleRestore = () => window.setTimeout(resolve, 0);

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scheduleRestore, { once: true });
      } else {
        scheduleRestore();
      }
    });
  }

  function serializeStoredHighlights() {
    return Array.from(highlightStore.values()).map((item) => {
      const ranges = item.ranges || [item.range];
      let serializedRanges = ranges.map(serializeRange);
      if (serializedRanges.some((range) => !range)) {
        if (Array.isArray(item.serializedRanges) && item.serializedRanges.length > 0) {
          serializedRanges = item.serializedRanges;
        } else {
          return null;
        }
      } else {
        item.serializedRanges = serializedRanges;
      }

      const record = {
        id: item.id,
        text: item.text,
        color: item.color,
        url: item.url,
        createdAt: item.createdAt,
        serializedRange: serializedRanges[0],
      };
      if (serializedRanges.length > 1) {
        record.serializedRanges = serializedRanges;
      }
      return record;
    }).filter(Boolean);
  }

  function restoreHighlightRecords(records) {
    if (!Array.isArray(records)) {
      return;
    }

    for (const record of records) {
      const highlight = record && highlightsByColor.get(record.color);
      if (
        !record ||
        typeof record.id !== 'string' ||
        typeof record.text !== 'string' ||
        !highlight ||
        highlightStore.has(record.id)
      ) {
        continue;
      }

      const serializedRanges = Array.isArray(record.serializedRanges)
        ? record.serializedRanges
        : [record.serializedRange];
      const restoredRanges = [];
      for (const serializedRange of serializedRanges) {
        const range = deserializeRange(serializedRange);
        if (!range) {
          continue;
        }

        const existingRanges = Array.from(highlightStore.values())
          .flatMap((item) => item.ranges || [item.range]);
        const overlapCount = [...existingRanges, ...restoredRanges]
          .filter((existingRange) => rangesOverlap(range, existingRange))
          .length;
        if (overlapCount >= 2) {
          continue;
        }

        highlight.add(range);
        restoredRanges.push(range);
      }

      if (restoredRanges.length === 0) {
        continue;
      }

      highlightStore.set(record.id, {
        id: record.id,
        text: record.text,
        color: record.color,
        url: typeof record.url === 'string' ? record.url : storageKey,
        createdAt: Number.isFinite(record.createdAt) ? record.createdAt : Date.now(),
        range: restoredRanges[0],
        ranges: restoredRanges,
        serializedRanges,
      });
    }
  }

  function applySettings(settings) {
    if (!settings || typeof settings !== 'object') {
      activeColor = 'yellow';
      maxOverlapLayers = 2;
      return;
    }

    activeColor = Object.hasOwn(highlightColors, settings.defaultColor)
      ? settings.defaultColor
      : 'yellow';
    maxOverlapLayers = Number.isInteger(settings.maxOverlapLayers)
      ? Math.min(5, Math.max(1, settings.maxOverlapLayers))
      : 2;
  }

  async function restoreInitialState() {
    const highlighterSettings = await getStoredValue(settingsStorageKey);
    const quillnestSettings = await getStoredValue('quillnestSettings');
    const settings = { ...(highlighterSettings || {}), ...(quillnestSettings || {}) };
    applySettings(highlighterSettings);
    autoSaveEnabled = settings.autoSaveMarks !== false;
    if (!autoSaveEnabled) {
      return;
    }

    const records = await getStoredHighlights();
    if (!clearRequested) {
      restoreHighlightRecords(records);
    }
  }

  function handleStorageChanged(changes, areaName) {
    if (areaName !== 'local') {
      return;
    }

    if (Object.prototype.hasOwnProperty.call(changes, settingsStorageKey)) {
      applySettings(changes[settingsStorageKey].newValue);
    }
    if (Object.prototype.hasOwnProperty.call(changes, 'quillnestSettings') ||
      Object.prototype.hasOwnProperty.call(changes, settingsStorageKey)) {
      const patch = {
        ...(changes[settingsStorageKey]?.newValue || {}),
        ...(changes.quillnestSettings?.newValue || {}),
      };
      if (Object.prototype.hasOwnProperty.call(patch, 'autoSaveMarks')) {
        autoSaveEnabled = patch.autoSaveMarks !== false;
      }
    }

    if (storageKey && Object.prototype.hasOwnProperty.call(changes, storageKey)) {
      highlightsByColor.forEach((highlight) => highlight.clear());
      highlightStore.clear();
      const records = changes[storageKey].newValue;
      if (records === undefined) {
        return;
      }

      try {
        restoreHighlightRecords(records);
      } catch { }
    }
  }

  function persistHighlights(force = false) {
    syncStoredHighlights(force);
  }

  function syncStoredHighlights(force = false) {
    if (!storageKey || !getStorageArea()) {
      return;
    }

    storageWriteQueue = storageWriteQueue
      .then(() => restorePromise)
      .then(() => {
        if (!restoreSucceeded) {
          return;
        }
        if (!autoSaveEnabled && !force) {
          return;
        }
        return storeHighlights(serializeStoredHighlights());
      })
      .catch(() => { });
  }

  function getHighlightTextColor(hexColor) {
    const clean = String(hexColor || '').replace('#', '');
    if (clean.length !== 6) {
      return '#111827';
    }
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    const toLinear = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
    return luminance > 0.35 ? '#111827' : '#f8fafc';
  }

  function initHighlighter() {
    if (
      document.contentType !== 'text/html' ||
      !document.documentElement ||
      typeof window.Highlight !== 'function' ||
      !window.CSS?.highlights
    ) {
      return false;
    }

    if (highlightStyle) {
      return true;
    }

    storageKey = normalizePageUrl(window.location.href);
    highlightStyle = document.createElement('style');
    highlightStyle.textContent = Object.entries(highlightColors)
      .map(([color, value]) => {
        const textColor = getHighlightTextColor(value);
        return `
        ::highlight(user-highlight-${color}) {
          background-color: ${value};
          color: ${textColor};
          -webkit-text-fill-color: ${textColor};
          text-shadow: none;
        }
      `;
      })
      .join('');
    document.documentElement.append(highlightStyle);

    Object.keys(highlightColors).forEach((color) => {
      const highlight = new window.Highlight();
      highlightsByColor.set(color, highlight);
      window.CSS.highlights.set(`user-highlight-${color}`, highlight);
    });

    restorePromise = waitForDomSettle()
      .then(restoreInitialState)
      .catch(() => { })
      .finally(() => {
        restoreSucceeded = true;
      });
    const storageChanges = globalThis.chrome?.storage?.onChanged;
    if (storageChanges && !storageListenerRegistered) {
      storageChanges.addListener(handleStorageChanged);
      storageListenerRegistered = true;
    }
    return true;
  }

  function setActiveColor(color) {
    if (!Object.hasOwn(highlightColors, color)) {
      return false;
    }

    activeColor = color;
    return true;
  }

  function getActiveColor() {
    return activeColor;
  }

  function setMode(nextMode) {
    if (!['off', 'highlight', 'erase', 'text', 'image'].includes(nextMode)) {
      return false;
    }

    mode = nextMode;
    return true;
  }

  function getMode() {
    return mode;
  }

  function rangesOverlap(range1, range2) {
    return range1.compareBoundaryPoints(window.Range.END_TO_START, range2) < 0 &&
      range1.compareBoundaryPoints(window.Range.START_TO_END, range2) > 0;
  }

  function highlightSelection(color = activeColor) {
    const selectedColor = Object.hasOwn(highlightColors, color) ? color : activeColor;
    const highlight = highlightsByColor.get(selectedColor);
    if (!highlight) {
      return null;
    }

    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      return null;
    }

    const ranges = Array.from({ length: selection.rangeCount }, (_, index) =>
      selection.getRangeAt(index).cloneRange(),
    );
    const addedRanges = [];

    ranges.forEach((range) => {
      const existingRanges = Array.from(highlightStore.values())
        .flatMap((item) => item.ranges || [item.range]);
      const overlapCount = [...existingRanges, ...addedRanges]
        .filter((existingRange) => rangesOverlap(range, existingRange))
        .length;
      if (overlapCount >= maxOverlapLayers) {
        return;
      }

      highlight.add(range);
      addedRanges.push(range);
    });

    selection.removeAllRanges();
    if (addedRanges.length === 0) {
      return null;
    }

    const id = generateHighlightId();
    const range = addedRanges[0];
    const serializedRanges = addedRanges.map(serializeRange).filter(Boolean);
    highlightStore.set(id, {
      id,
      text: range.toString(),
      color: selectedColor,
      url: window.location.href,
      createdAt: Date.now(),
      range,
      ranges: addedRanges,
      serializedRanges,
    });
    syncStoredHighlights();
    return id;
  }

  function eraseHighlightById(id) {
    const item = highlightStore.get(id);
    const highlight = item && highlightsByColor.get(item.color);
    if (!item || !highlight) {
      return false;
    }

    (item.ranges || [item.range]).forEach((range) => highlight.delete(range));
    highlightStore.delete(id);
    syncStoredHighlights();
    return true;
  }

  function removeHighlight(id) {
    return eraseHighlightById(id);
  }

  function findHighlightAtPoint(x, y) {
    // 1. Check caret range from click coordinates
    if (typeof document.caretRangeFromPoint === 'function') {
      try {
        const caret = document.caretRangeFromPoint(x, y);
        if (caret) {
          for (const item of highlightStore.values()) {
            const ranges = item.ranges || [item.range];
            for (const range of ranges) {
              if (
                range.compareBoundaryPoints(window.Range.START_TO_START, caret) <= 0 &&
                range.compareBoundaryPoints(window.Range.END_TO_END, caret) >= 0
              ) {
                return item.id;
              }
            }
          }
        }
      } catch { }
    }

    // 2. Check bounding client rects with hit padding tolerance
    const pad = 6;
    for (const item of highlightStore.values()) {
      const ranges = item.ranges || [item.range];
      for (const range of ranges) {
        for (const rect of range.getClientRects()) {
          if (
            x >= rect.left - pad &&
            x <= rect.right + pad &&
            y >= rect.top - pad &&
            y <= rect.bottom + pad
          ) {
            return item.id;
          }
        }
      }
    }

    return null;
  }

  function undoLastHighlight() {
    let latest = null;
    for (const item of highlightStore.values()) {
      if (!latest || item.createdAt > latest.createdAt) {
        latest = item;
      }
    }
    if (latest) {
      const ranges = latest.ranges || [latest.range];
      const serializedRanges = (Array.isArray(latest.serializedRanges) && latest.serializedRanges.length > 0)
        ? latest.serializedRanges
        : ranges.map(serializeRange).filter(Boolean);
      const snapshot = {
        ...latest,
        serializedRanges,
        serializedRange: serializedRanges[0],
      };
      eraseHighlightById(latest.id);
      return snapshot;
    }
    return null;
  }

  function getHighlightById(id) {
    const item = highlightStore.get(id);
    if (!item) return null;
    const ranges = item.ranges || [item.range];
    const serializedRanges = (Array.isArray(item.serializedRanges) && item.serializedRanges.length > 0)
      ? item.serializedRanges
      : ranges.map(serializeRange).filter(Boolean);
    return {
      id: item.id,
      text: item.text,
      color: item.color,
      url: item.url,
      createdAt: item.createdAt,
      ranges,
      serializedRanges,
      serializedRange: serializedRanges[0],
    };
  }

  function clearAllHighlights() {
    clearRequested = true;
    if (!storageKey && !initHighlighter()) {
      return;
    }

    highlightsByColor.forEach((highlight) => highlight.clear());
    highlightStore.clear();
    syncStoredHighlights(true);
    globalThis.HighliteTextTool?.clearAllTextNotes();
    globalThis.HighliteImageTool?.clearAllImages();
  }

  function getAllHighlights() {
    return Array.from(
      highlightStore.values(),
      ({ id, text, url, createdAt, color }) => ({
        id,
        text,
        url,
        createdAt,
        color,
      }),
    );
  }

  globalThis.HighliteHighlighter = {
    initHighlighter,
    highlightSelection,
    removeHighlight,
    clearAllHighlights,
    getAllHighlights,
    setActiveColor,
    getActiveColor,
    setMode,
    getMode,
    eraseHighlightById,
    findHighlightAtPoint,
    undoLastHighlight,
    getHighlightById,
    restoreHighlightRecords,
    persistHighlights,
  };
})();
