(() => {
  const textStore = new Map();
  const textElements = new Map();
  const styleChangeListeners = new Set();
  const fontSizes = [14, 18, 24];
  const textColors = ['#09090B', '#DC2626', '#FFFFFF'];
  let storageKey = null;
  let restorePromise = Promise.resolve(false);
  let storageWriteQueue = Promise.resolve();
  let restoreSucceeded = false;
  let autoSaveEnabled = true;
  const activeTextStyle = {
    fontSize: 16,
    bold: false,
    italic: false,
    color: '#09090B',
  };
  let selectedTextId = null;
  let activeMode = 'off';
  let overlay = null;
  let textRoot = null;

  function getActiveTextStyle() {
    return { ...activeTextStyle };
  }

  function notifyStyleChange() {
    const style = getActiveTextStyle();
    styleChangeListeners.forEach((listener) => listener(style, selectedTextId));
  }

  function normalizePageUrl(url) {
    const normalizedUrl = new URL(url);
    normalizedUrl.hash = '';
    return normalizedUrl.href;
  }

  function serializeTextNotes() {
    return Array.from(textStore.values(), ({
      id,
      text,
      x,
      y,
      fontSize,
      bold,
      italic,
      color,
      paperColor,
      url,
      createdAt,
    }) => ({
      id,
      text,
      x,
      y,
      fontSize,
      bold,
      italic,
      color,
      paperColor: paperColor || 'paper-cream',
      url,
      createdAt,
    }));
  }

  function persistTextNotes() {
    if (!globalThis.chrome?.runtime?.id || !storageKey) {
      return;
    }

    storageWriteQueue = storageWriteQueue
      .then(() => restorePromise)
      .then(() => {
        if (!restoreSucceeded || !autoSaveEnabled || !globalThis.chrome?.runtime?.id) {
          return;
        }

        const storageArea = globalThis.chrome.storage?.local;
        if (!storageArea) {
          console.error('chrome.storage.local is unavailable; text notes could not be saved.');
          return;
        }

        return new Promise((resolve, reject) => {
          try {
            storageArea.set({ [storageKey]: serializeTextNotes() }, () => {
              if (!globalThis.chrome?.runtime?.id) {
                resolve();
                return;
              }

              const error = globalThis.chrome.runtime.lastError;
              if (error) {
                reject(new Error(error.message));
                return;
              }
              resolve();
            });
          } catch (error) {
            if (!globalThis.chrome?.runtime?.id) {
              resolve();
            } else {
              reject(error);
            }
          }
        });
      })
      .catch((error) => {
        console.error('Failed to save text notes for this page.', error);
      });
  }

  function removeTextNotesFromPage() {
    if (!globalThis.chrome?.runtime?.id || !storageKey) {
      return;
    }

    storageWriteQueue = storageWriteQueue
      .then(() => restorePromise)
      .then(() => {
        if (!globalThis.chrome?.runtime?.id) {
          return;
        }

        const storageArea = globalThis.chrome.storage?.local;
        if (!storageArea) {
          console.error('chrome.storage.local is unavailable; text notes could not be cleared.');
          return;
        }

        return new Promise((resolve, reject) => {
          try {
            storageArea.remove(storageKey, () => {
              if (!globalThis.chrome?.runtime?.id) {
                resolve();
                return;
              }

              const error = globalThis.chrome.runtime.lastError;
              if (error) {
                reject(new Error(error.message));
                return;
              }
              resolve();
            });
          } catch (error) {
            if (!globalThis.chrome?.runtime?.id) {
              resolve();
            } else {
              reject(error);
            }
          }
        });
      })
      .catch((error) => {
        console.error('Failed to clear text notes for this page.', error);
      });
  }

  function restoreTextNotes() {
    if (!globalThis.chrome?.runtime?.id) {
      return Promise.resolve(false);
    }

    const storageArea = globalThis.chrome.storage?.local;
    if (!storageArea) {
      console.error('chrome.storage.local is unavailable; text notes could not be restored.');
      return Promise.resolve(false);
    }

    return new Promise((resolve) => {
      try {
        storageArea.get([storageKey, 'quillnestSettings', 'highlighterSettings'], (result) => {
          if (!globalThis.chrome?.runtime?.id) {
            resolve(false);
            return;
          }

          const error = globalThis.chrome.runtime.lastError;
          if (error) {
            console.error('Failed to restore text notes for this page.', error.message);
            resolve(false);
            return;
          }

          const settings = { ...(result?.highlighterSettings || {}), ...(result?.quillnestSettings || {}) };
          autoSaveEnabled = settings.autoSaveMarks !== false;
          if (!autoSaveEnabled) {
            restoreSucceeded = true;
            resolve(true);
            return;
          }

          const records = result?.[storageKey];
          if (records === undefined) {
            restoreSucceeded = true;
            resolve(true);
            return;
          }
          if (!Array.isArray(records)) {
            console.error('Stored text notes for this page must be an array.');
            resolve(false);
            return;
          }

          records.forEach((record) => {
            if (
              !record ||
              typeof record.id !== 'string' ||
              typeof record.text !== 'string' ||
              !Number.isFinite(record.x) ||
              !Number.isFinite(record.y) ||
              !Number.isFinite(record.fontSize) ||
              typeof record.bold !== 'boolean' ||
              typeof record.italic !== 'boolean' ||
              !textColors.includes(record.color) ||
              textStore.has(record.id)
            ) {
              console.error('Skipped an invalid stored text note.', record);
              return;
            }

            const text = {
              id: record.id,
              text: record.text,
              x: record.x,
              y: record.y,
              fontSize: record.fontSize,
              bold: record.bold,
              italic: record.italic,
              color: record.color,
              url: typeof record.url === 'string' ? record.url : window.location.href,
              createdAt: Number.isFinite(record.createdAt) ? record.createdAt : Date.now(),
            };
            renderTextNote(text, false);
          });

          restoreSucceeded = true;
          resolve(true);
        });
      } catch (error) {
        if (globalThis.chrome?.runtime?.id) {
          console.error('Failed to restore text notes for this page.', error);
        }
        resolve(false);
      }
    });
  }

  function handleStorageChanged(changes, areaName) {
    if (areaName !== 'local') {
      return;
    }

    if (Object.prototype.hasOwnProperty.call(changes, 'quillnestSettings') ||
        Object.prototype.hasOwnProperty.call(changes, 'highlighterSettings')) {
      const patch = {
        ...(changes.highlighterSettings?.newValue || {}),
        ...(changes.quillnestSettings?.newValue || {}),
      };
      if (Object.prototype.hasOwnProperty.call(patch, 'autoSaveMarks')) {
        autoSaveEnabled = patch.autoSaveMarks !== false;
      }
    }

    if (
      storageKey &&
      Object.prototype.hasOwnProperty.call(changes, storageKey) &&
      changes[storageKey].newValue === undefined
    ) {
      removeAllTextNotes();
    }
  }

  function initializeTextStorage() {
    if (storageKey) {
      return;
    }

    try {
      storageKey = `text_notes_${normalizePageUrl(window.location.href)}`;
    } catch (error) {
      console.error('Failed to normalize the current URL for text-note storage.', error);
      return;
    }

    restorePromise = restoreTextNotes();
    if (!globalThis.chrome?.runtime?.id) {
      return;
    }

    try {
      globalThis.chrome.storage?.onChanged?.addListener(handleStorageChanged);
    } catch (error) {
      if (globalThis.chrome?.runtime?.id) {
        console.error('Failed to listen for text-note storage changes.', error);
      }
    }
  }

  function applyActiveTextStyle() {
    const text = textStore.get(selectedTextId);
    const editor = textElements.get(selectedTextId);
    if (text && editor) {
      Object.assign(text, activeTextStyle);
      editor.style.fontSize = `${text.fontSize}px`;
      editor.style.fontWeight = text.bold ? '700' : '400';
      editor.style.fontStyle = text.italic ? 'italic' : 'normal';
      editor.style.color = text.color;
      persistTextNotes();
    } else if (selectedTextId !== null) {
      selectedTextId = null;
    }

    notifyStyleChange();
    return getActiveTextStyle();
  }

  function setMode(mode) {
    const wasTextMode = activeMode === 'text';
    activeMode = mode === 'text' ? 'text' : (mode === 'erase' ? 'erase' : 'off');
    const isTextMode = activeMode === 'text';
    const isEraseMode = activeMode === 'erase';

    textElements.forEach((editor) => {
      if (!isTextMode && wasTextMode) {
        editor.blur();
      }

      editor.contentEditable = String(isTextMode);
      editor.dataset.editable = String(isTextMode);
      editor.dataset.erase = String(isEraseMode);
      editor.tabIndex = isTextMode ? 0 : -1;
      editor.style.pointerEvents = isEraseMode ? 'none' : 'auto';
      editor.style.userSelect = isTextMode ? 'text' : 'none';
    });
  }

  function selectText(id) {
    const text = textStore.get(id);
    if (!text) {
      return;
    }

    selectedTextId = id;
    Object.assign(activeTextStyle, {
      fontSize: text.fontSize,
      bold: text.bold,
      italic: text.italic,
      color: text.color,
    });
    notifyStyleChange();
  }

  function cycleFontSize() {
    const currentIndex = fontSizes.indexOf(activeTextStyle.fontSize);
    activeTextStyle.fontSize = fontSizes[currentIndex < 0 ? 1 : (currentIndex + 1) % fontSizes.length];
    return applyActiveTextStyle();
  }

  function toggleBold() {
    activeTextStyle.bold = !activeTextStyle.bold;
    return applyActiveTextStyle();
  }

  function toggleItalic() {
    activeTextStyle.italic = !activeTextStyle.italic;
    return applyActiveTextStyle();
  }

  function setTextColor(color) {
    if (!textColors.includes(color)) {
      console.error('Unsupported custom text color.', color);
      return false;
    }

    activeTextStyle.color = color;
    applyActiveTextStyle();
    return true;
  }

  function addStyleChangeListener(listener) {
    if (typeof listener !== 'function') {
      console.error('Custom text style listener must be a function.');
      return false;
    }

    styleChangeListeners.add(listener);
    listener(getActiveTextStyle(), selectedTextId);
    return true;
  }

  function generateTextId() {
    let id;
    do {
      id = `txt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    } while (textStore.has(id));
    return id;
  }

  function updateOverlayHeight() {
    if (!overlay) {
      return;
    }

    const bodyHeight = document.body?.scrollHeight || 0;
    overlay.style.minHeight = `${Math.max(document.documentElement.scrollHeight, bodyHeight)}px`;
  }

  function initTextTool() {
    if (overlay) {
      if (!overlay.isConnected) {
        document.documentElement.append(overlay);
      }
      updateOverlayHeight();
      initializeTextStorage();
      return true;
    }

    if (!document.documentElement || typeof document.createElement !== 'function') {
      return false;
    }

    overlay = document.createElement('div');
    overlay.style.position = 'absolute';
    overlay.style.top = '0';
    overlay.style.left = '0';
    overlay.style.width = '100%';
    overlay.style.height = '100%';
    overlay.style.pointerEvents = 'none';
    overlay.style.zIndex = '2147483644';
    updateOverlayHeight();

    textRoot = overlay.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = `
      .text-annotation {
        background: #fefce8;
        background-image: linear-gradient(135deg, #fffdf0 0%, #fef9c3 100%);
        box-sizing: border-box;
        color: #1c1917;
        cursor: default;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Comic Sans MS", cursive, sans-serif;
        font-size: 15px;
        font-style: normal;
        font-weight: 400;
        line-height: 1.45;
        min-height: 38px;
        min-width: 90px;
        max-width: 320px;
        padding: 10px 14px 10px 14px;
        border-radius: 4px 4px 8px 2px;
        border: 1px solid rgba(234, 179, 8, 0.28);
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12), 0 1px 3px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.85);
        outline: none;
        overflow-wrap: anywhere;
        pointer-events: none;
        position: absolute;
        user-select: none;
        white-space: pre-wrap;
        transition: box-shadow 0.2s ease, transform 0.2s ease;
      }

      /* Charming frosted paper tape strip at the top */
      .text-annotation::after {
        content: "";
        position: absolute;
        top: -7px;
        left: 50%;
        transform: translateX(-50%);
        width: 36px;
        height: 12px;
        background: rgba(255, 255, 255, 0.7);
        backdrop-filter: blur(2px);
        border: 1px solid rgba(255, 255, 255, 0.45);
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
        pointer-events: none;
        border-radius: 2px;
      }

      /* Drag handle */
      .text-annotation::before {
        color: #78716c;
        content: "⋮⋮";
        cursor: grab;
        font-size: 11px;
        left: 4px;
        line-height: 14px;
        opacity: 0;
        padding: 1px 5px;
        pointer-events: auto;
        position: absolute;
        top: -18px;
        user-select: none;
        background: rgba(255, 255, 255, 0.9);
        border-radius: 4px;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
      }

      .text-annotation[data-editable="true"] {
        cursor: text;
        pointer-events: auto;
        user-select: text;
      }

      .text-annotation[data-editable="false"] {
        cursor: grab;
        pointer-events: auto;
        user-select: none;
      }

      .text-annotation.is-dragging,
      .text-annotation.is-dragging[data-editable="false"] {
        cursor: grabbing !important;
      }

      .text-annotation:hover,
      .text-annotation[data-editable="true"]:focus {
        box-shadow: 0 8px 22px rgba(0, 0, 0, 0.18), 0 0 0 1.5px rgba(234, 179, 8, 0.45);
      }

      .text-annotation:hover::before,
      .text-annotation[data-editable="true"]:focus::before {
        opacity: 1;
      }

      .text-annotation:focus {
        outline: none;
      }

      .text-annotation[data-erase="true"] {
        pointer-events: none !important;
      }

      .text-annotation[data-erase="true"]::before {
        opacity: 0;
        pointer-events: none;
      }

      /* Light color paper types */
      .text-annotation.paper-cream {
        background-image: linear-gradient(135deg, #fffdf0 0%, #fef9c3 100%);
        border-color: rgba(234, 179, 8, 0.28);
      }
      .text-annotation.paper-rose {
        background-image: linear-gradient(135deg, #fff5f7 0%, #fce7f3 100%);
        border-color: rgba(244, 114, 182, 0.28);
      }
      .text-annotation.paper-mint {
        background-image: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
        border-color: rgba(74, 222, 128, 0.28);
      }
      .text-annotation.paper-blue {
        background-image: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
        border-color: rgba(56, 189, 248, 0.28);
      }
      .text-annotation.paper-lavender {
        background-image: linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%);
        border-color: rgba(192, 132, 252, 0.28);
      }

      .text-annotation[data-editable="false"]:focus {
        outline: none;
      }
    `;
    textRoot.append(style);
    document.documentElement.append(overlay);
    initializeTextStorage();
    return true;
  }

  function renderTextNote(text, focusEditor) {
    const editor = document.createElement('div');
    const paperClasses = ['paper-cream', 'paper-rose', 'paper-mint', 'paper-blue', 'paper-lavender'];
    const paperColor = text.paperColor || paperClasses[(text.id ? text.id.charCodeAt(text.id.length - 1) : 0) % paperClasses.length];
    text.paperColor = paperColor;
    editor.className = `text-annotation ${paperColor}`;
    editor.contentEditable = String(activeMode === 'text');
    editor.dataset.textId = text.id;
    editor.dataset.editable = String(activeMode === 'text');
    editor.setAttribute('role', 'textbox');
    editor.setAttribute('aria-label', 'Custom text annotation');
    editor.setAttribute('aria-multiline', 'true');
    editor.tabIndex = 0;
    editor.style.left = `${text.x}px`;
    editor.style.top = `${text.y}px`;
    editor.style.fontSize = `${text.fontSize}px`;
    editor.style.fontWeight = text.bold ? '700' : '400';
    editor.style.fontStyle = text.italic ? 'italic' : 'normal';
    editor.style.color = text.color;
    editor.style.pointerEvents = activeMode === 'erase' ? 'none' : 'auto';
    editor.style.userSelect = activeMode === 'text' ? 'text' : 'none';
    editor.dataset.erase = String(activeMode === 'erase');
    editor.tabIndex = activeMode === 'text' ? 0 : -1;
    editor.textContent = text.text;

    function syncText() {
      text.text = typeof editor.innerText === 'string' ? editor.innerText : editor.textContent;
      persistTextNotes();
    }

    function startDrag(event) {
      if (activeMode === 'erase' || event.button !== 0) {
        return;
      }

      const rect = editor.getBoundingClientRect();
      const isHandleOrTopEdge = event.clientY >= rect.top - 20
        && event.clientY <= rect.top + 10
        && event.clientX >= rect.left - 4
        && event.clientX <= rect.right + 4;
      // While writing (text mode), drag via handle/top tape; when closed/idle, drag anywhere on the note
      if (activeMode === 'text' && !isHandleOrTopEdge) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      editor.classList.add('is-dragging');
      const offsetX = event.pageX - text.x;
      const offsetY = event.pageY - text.y;

      function moveNote(moveEvent) {
        editor.style.left = `${moveEvent.pageX - offsetX}px`;
        editor.style.top = `${moveEvent.pageY - offsetY}px`;
      }

      function finishDrag(upEvent) {
        editor.classList.remove('is-dragging');
        moveNote(upEvent);
        text.x = upEvent.pageX - offsetX;
        text.y = upEvent.pageY - offsetY;
        persistTextNotes();
        document.removeEventListener('mousemove', moveNote, true);
        document.removeEventListener('mouseup', finishDrag, true);
      }

      document.addEventListener('mousemove', moveNote, true);
      document.addEventListener('mouseup', finishDrag, true);
    }

    function removeText() {
      deleteTextNote(text.id);
    }

    editor.addEventListener('input', syncText);
    editor.addEventListener('mousedown', startDrag);
    editor.addEventListener('focus', () => selectText(text.id));
    editor.addEventListener('click', () => selectText(text.id));
    editor.addEventListener('blur', () => {
      syncText();
      if (!text.text.trim()) {
        removeText();
      }
    });
    editor.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') {
        return;
      }

      syncText();
      if (!text.text.trim()) {
        removeText();
      } else {
        editor.blur();
      }
    });

    textStore.set(text.id, text);
    textElements.set(text.id, editor);
    textRoot.append(editor);
    if (focusEditor && activeMode === 'text') {
      editor.focus({ preventScroll: true });
    }
    return editor;
  }

  function createText(pageX, pageY) {
    if (!initTextTool() || !Number.isFinite(pageX) || !Number.isFinite(pageY)) {
      return null;
    }

    const text = {
      id: generateTextId(),
      text: '',
      x: pageX,
      y: pageY,
      ...activeTextStyle,
      url: window.location.href,
      createdAt: Date.now(),
    };
    renderTextNote(text, true);
    persistTextNotes();
    return text;
  }

  function restoreTextNote(record) {
    if (!record || typeof record.id !== 'string' || !initTextTool() || textStore.has(record.id)) {
      return false;
    }

    const text = {
      id: record.id,
      text: typeof record.text === 'string' ? record.text : '',
      x: Number.isFinite(record.x) ? record.x : 0,
      y: Number.isFinite(record.y) ? record.y : 0,
      fontSize: Number.isFinite(record.fontSize) ? record.fontSize : 16,
      bold: Boolean(record.bold),
      italic: Boolean(record.italic),
      color: typeof record.color === 'string' ? record.color : '#09090B',
      paperColor: record.paperColor,
      url: typeof record.url === 'string' ? record.url : window.location.href,
      createdAt: Number.isFinite(record.createdAt) ? record.createdAt : Date.now(),
    };
    renderTextNote(text, false);
    persistTextNotes();
    return true;
  }

  function containsTarget(target) {
    return Boolean(overlay && overlay.contains(target));
  }

  function deleteTextNote(id) {
    const text = textStore.get(id);
    const editor = textElements.get(id);
    if (!text || !editor) {
      return false;
    }

    textStore.delete(id);
    textElements.delete(id);
    editor.remove();
    if (selectedTextId === id) {
      selectedTextId = null;
      notifyStyleChange();
    }
    persistTextNotes();
    return true;
  }

  function removeAllTextNotes() {
    const hadSelection = selectedTextId !== null;
    textElements.forEach((editor) => editor.remove());
    textElements.clear();
    textStore.clear();
    selectedTextId = null;
    if (hadSelection) {
      notifyStyleChange();
    }
  }

  function clearAllTextNotes() {
    removeAllTextNotes();
    removeTextNotesFromPage();
  }

  function getAllTextNotes() {
    return Array.from(textStore.values(), ({ id, text, url, createdAt }) => ({
      id,
      text,
      url,
      createdAt,
    }));
  }

  function findTextNoteAtPoint(x, y) {
    for (const [id, editor] of textElements) {
      const rect = editor.getBoundingClientRect();
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
        return id;
      }
    }

    return null;
  }

  globalThis.HighliteTextTool = {
    initTextTool,
    setMode,
    createText,
    restoreTextNote,
    containsTarget,
    deleteTextNote,
    clearAllTextNotes,
    getAllTextNotes,
    findTextNoteAtPoint,
    cycleFontSize,
    toggleBold,
    toggleItalic,
    setTextColor,
    addStyleChangeListener,
    getActiveTextStyle,
    textStore,
    get selectedTextId() {
      return selectedTextId;
    },
  };
})();
