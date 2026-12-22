(() => {
  const imageStore = new Map();
  const imageElements = new Map();
  const changeListeners = new Set();
  const maximumImageWidth = 800;

  function addChangeListener(listener) {
    if (typeof listener !== 'function') return false;
    changeListeners.add(listener);
    return true;
  }

  function notifyImageChange(action) {
    changeListeners.forEach((listener) => {
      try { listener(action); } catch {}
    });
  }
  const opacityLevels = [1, 0.65, 0.35];
  let storageKey = null;
  let restorePromise = Promise.resolve(false);
  let storageWriteQueue = Promise.resolve();
  let restoreSucceeded = false;
  let autoSaveEnabled = true;
  let selectedImageId = null;
  let isMoveUnlocked = true;
  let activeMode = 'off';
  let overlay = null;
  let fileInput = null;
  let snipping = false;
  let activeImageInteractionCleanup = null;
  let uploadCompletionCallback = null;

  function generateImageId() {
    let id;
    do {
      id = `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    } while (imageStore.has(id));
    return id;
  }

  function normalizePageUrl(url) {
    const normalizedUrl = new URL(url);
    normalizedUrl.hash = '';
    return normalizedUrl.href;
  }

  function serializeImages() {
    return Array.from(imageStore.values(), ({
      id,
      name,
      source,
      x,
      y,
      width,
      height,
      cropLeft,
      cropTop,
      imgWidth,
      imgHeight,
      opacity,
      url,
      createdAt,
    }) => ({
      id,
      name: typeof name === 'string' ? name : '',
      dataUrl: source,
      source: source,
      x,
      y,
      width,
      height,
      cropLeft: Number.isFinite(cropLeft) ? cropLeft : 0,
      cropTop: Number.isFinite(cropTop) ? cropTop : 0,
      imgWidth: Number.isFinite(imgWidth) ? imgWidth : width,
      imgHeight: Number.isFinite(imgHeight) ? imgHeight : height,
      opacity,
      url: url || window.location.href,
      createdAt: createdAt || Date.now(),
    }));
  }

  function persistImages() {
    if (!storageKey) {
      try {
        storageKey = `image_notes_${normalizePageUrl(window.location.href)}`;
      } catch (e) {
        console.error('Failed to resolve storageKey for image notes', e);
      }
    }
    if (!globalThis.chrome?.runtime?.id || !storageKey) {
      return;
    }

    storageWriteQueue = storageWriteQueue
      .then(() => restorePromise.catch(() => true))
      .then(() => {
        if (!autoSaveEnabled || !globalThis.chrome?.runtime?.id) {
          return;
        }

        const storageArea = globalThis.chrome.storage?.local;
        if (!storageArea) {
          console.error('chrome.storage.local is unavailable; image notes could not be saved.');
          return;
        }

        return new Promise((resolve, reject) => {
          try {
            storageArea.set({ [storageKey]: serializeImages() }, () => {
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
        console.error('Failed to save image notes for this page. Storage may be full.', error);
      });
  }

  function removeStoredImages() {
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
          console.error('chrome.storage.local is unavailable; image notes could not be cleared.');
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
        console.error('Failed to clear image notes for this page.', error);
      });
  }

  function removeAllImagesFromPage() {
    activeImageInteractionCleanup?.();
    selectedImageId = null;
    imageElements.forEach((image) => (image.closest('[data-image-id]') || image.parentElement)?.remove());
    imageElements.clear();
    imageStore.clear();
    updateImageInteractivity();
  }

  function restoreImages() {
    if (!globalThis.chrome?.runtime?.id) {
      return Promise.resolve(false);
    }

    const storageArea = globalThis.chrome.storage?.local;
    if (!storageArea) {
      console.error('chrome.storage.local is unavailable; image notes could not be restored.');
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
            console.error('Failed to restore image notes for this page.', error.message);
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
            console.error('Stored image notes for this page must be an array.');
            resolve(false);
            return;
          }

          records.forEach((record) => {
            const dataUrl = record?.dataUrl || record?.source;
            if (
              !record ||
              typeof record.id !== 'string' ||
              typeof dataUrl !== 'string' ||
              !Number.isFinite(record.x) ||
              !Number.isFinite(record.y) ||
              !Number.isFinite(record.width) ||
              record.width <= 0 ||
              !Number.isFinite(record.height) ||
              record.height <= 0 ||
              imageStore.has(record.id)
            ) {
              console.error('Skipped an invalid stored image note.', record);
              return;
            }

            renderImage({
              id: record.id,
              name: typeof record.name === 'string' ? record.name : (typeof record.title === 'string' ? record.title : ''),
              source: dataUrl,
              dataUrl: dataUrl,
              x: record.x,
              y: record.y,
              width: record.width,
              height: record.height,
              cropLeft: Number.isFinite(record.cropLeft) ? record.cropLeft : 0,
              cropTop: Number.isFinite(record.cropTop) ? record.cropTop : 0,
              imgWidth: Number.isFinite(record.imgWidth) ? record.imgWidth : record.width,
              imgHeight: Number.isFinite(record.imgHeight) ? record.imgHeight : record.height,
              opacity: Number.isFinite(record.opacity) ? record.opacity : 1,
              url: typeof record.url === 'string' ? record.url : window.location.href,
              createdAt: Number.isFinite(record.createdAt) ? record.createdAt : Date.now(),
            });
          });

          restoreSucceeded = true;
          resolve(true);
        });
      } catch (error) {
        if (globalThis.chrome?.runtime?.id) {
          console.error('Failed to restore image notes for this page.', error);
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
      removeAllImagesFromPage();
    }
  }

  function initializeImageStorage() {
    if (storageKey) {
      return;
    }

    try {
      storageKey = `image_notes_${normalizePageUrl(window.location.href)}`;
    } catch (error) {
      console.error('Failed to normalize the current URL for image-note storage.', error);
      return;
    }

    restorePromise = restoreImages();
    if (!globalThis.chrome?.runtime?.id) {
      return;
    }

    try {
      globalThis.chrome.storage?.onChanged?.addListener(handleStorageChanged);
    } catch (error) {
      if (globalThis.chrome?.runtime?.id) {
        console.error('Failed to listen for image-note storage changes.', error);
      }
    }
  }

  function updateOverlayHeight() {
    if (!overlay) {
      return;
    }

    const bodyHeight = document.body?.scrollHeight || 0;
    overlay.style.minHeight = `${Math.max(document.documentElement.scrollHeight, bodyHeight)}px`;
  }

  function updateImageInteractivity() {
    const pointerEvents = isMoveUnlocked ? 'auto' : (activeMode === 'image' ? 'auto' : 'none');
    if (pointerEvents === 'none') {
      activeImageInteractionCleanup?.();
      selectedImageId = null;
    }

    imageElements.forEach((image, id) => {
      image.style.pointerEvents = pointerEvents;
      image.style.cursor = pointerEvents === 'auto' ? 'grab' : '';
      const frame = image.closest('.qn-image-frame') || image.parentElement?.parentElement || image.parentElement;
      if (!frame) return;
      frame.style.pointerEvents = pointerEvents;
      frame.style.cursor = pointerEvents === 'auto' ? 'grab' : '';
      const resizeHandle = frame.querySelector('[data-image-resize-handle]');
      if (resizeHandle) {
        resizeHandle.style.display = id === selectedImageId ? 'block' : 'none';
        resizeHandle.style.pointerEvents = 'none';
      }
      frame.style.outline = id === selectedImageId ? '2px solid #6366f1' : 'none';
      frame.style.outlineOffset = id === selectedImageId ? '1px' : '0px';
    });
  }

  function initImageTool() {
    if (overlay) {
      if (!overlay.isConnected) {
        document.documentElement.append(overlay);
      }
      updateOverlayHeight();
      initializeImageStorage();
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
    overlay.style.zIndex = '2147483643';
    updateOverlayHeight();

    fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      const cb = uploadCompletionCallback;
      uploadCompletionCallback = null;
      if (file) {
        insertImageFile(file)
          .then((inserted) => {
            try { cb?.(inserted); } catch {}
          })
          .catch(() => {
            try { cb?.(false); } catch {}
          });
      } else {
        try { cb?.(false); } catch {}
      }
    });

    window.addEventListener('focus', () => {
      setTimeout(() => {
        if (!fileInput.files?.length && uploadCompletionCallback) {
          const cb = uploadCompletionCallback;
          uploadCompletionCallback = null;
          try { cb(); } catch {}
        }
      }, 500);
    });

    document.addEventListener('mousedown', (event) => {
      if (selectedImageId && !event.target.closest?.('[data-image-id]') && !event.target.closest?.('[data-image-resize-handle]')) {
        selectedImageId = null;
        updateImageInteractivity();
      }
    });

    document.documentElement.append(overlay, fileInput);
    initializeImageStorage();
    return true;
  }

  function setMode(mode) {
    activeMode = mode === 'image' ? 'image' : 'off';
    updateImageInteractivity();
  }

  function selectImage(id) {
    if (!isMoveUnlocked || !imageStore.has(id)) {
      return;
    }

    selectedImageId = id;
    updateImageInteractivity();
  }

  function placeImage(source, width, height, pageX, pageY, options = {}) {
    if (!initImageTool() || !Number.isFinite(width) || !Number.isFinite(height)) {
      return null;
    }

    const id = generateImageId();
    const x = Number.isFinite(pageX)
      ? pageX
      : window.scrollX + (window.innerWidth - width) / 2;
    const y = Number.isFinite(pageY)
      ? pageY
      : window.scrollY + (window.innerHeight - height) / 2;
    const record = {
      id,
      name: typeof options?.name === 'string' ? options.name.trim() : '',
      source,
      dataUrl: source,
      x,
      y,
      width,
      height,
      cropLeft: 0,
      cropTop: 0,
      imgWidth: width,
      imgHeight: height,
      opacity: 1,
      url: window.location.href,
      createdAt: Date.now(),
    };
    renderImage(record);
    persistImages();
    notifyImageChange({ type: 'add-image', data: { ...record } });
    return record;
  }

  function renderImage(record) {
    const { id, source, x, y, width, height } = record;
    const cropLeft = Number.isFinite(record.cropLeft) ? record.cropLeft : 0;
    const cropTop = Number.isFinite(record.cropTop) ? record.cropTop : 0;
    const imgWidth = Number.isFinite(record.imgWidth) ? record.imgWidth : width;
    const imgHeight = Number.isFinite(record.imgHeight) ? record.imgHeight : height;
    record.cropLeft = cropLeft;
    record.cropTop = cropTop;
    record.imgWidth = imgWidth;
    record.imgHeight = imgHeight;

    const frame = document.createElement('div');
    const imageClip = document.createElement('div');
    const image = document.createElement('img');
    const handlesContainer = document.createElement('div');

    frame.className = 'qn-image-frame';
    frame.style.position = 'absolute';
    frame.style.left = `${x}px`;
    frame.style.top = `${y}px`;
    frame.style.width = `${width}px`;
    frame.style.height = `${height}px`;
    frame.style.boxSizing = 'border-box';
    frame.style.borderRadius = '8px';
    frame.style.boxShadow = '0 4px 18px rgba(0, 0, 0, 0.16)';
    frame.style.border = 'none';
    frame.style.pointerEvents = 'auto';
    frame.style.cursor = 'grab';
    frame.style.outline = 'none';
    frame.dataset.imageId = id;

    imageClip.className = 'qn-image-clip';
    imageClip.style.position = 'absolute';
    imageClip.style.inset = '0';
    imageClip.style.overflow = 'hidden';
    imageClip.style.borderRadius = '8px';
    imageClip.style.pointerEvents = 'none';

    image.alt = 'Image annotation';
    image.src = source;
    image.draggable = false;
    image.style.display = 'block';
    image.style.position = 'absolute';
    image.style.left = `${cropLeft}px`;
    image.style.top = `${cropTop}px`;
    image.style.width = `${imgWidth}px`;
    image.style.height = `${imgHeight}px`;
    image.style.maxWidth = 'none';
    image.style.maxHeight = 'none';
    image.style.borderRadius = '8px';
    image.style.opacity = String(record.opacity);
    image.style.pointerEvents = 'auto';
    image.style.cursor = 'grab';
    image.style.userSelect = 'none';

    imageClip.append(image);

    // 8-directional crop handles container
    handlesContainer.dataset.imageResizeHandle = '';
    handlesContainer.className = 'qn-crop-handles-container';
    handlesContainer.style.position = 'absolute';
    handlesContainer.style.inset = '0';
    handlesContainer.style.pointerEvents = 'none';
    handlesContainer.style.display = 'none';
    handlesContainer.style.zIndex = '20';

    const handleDefs = [
      { dir: 'nw', cursor: 'nwse-resize', style: 'top:-6px;left:-6px;width:12px;height:12px;border-radius:3px;' },
      { dir: 'n',  cursor: 'ns-resize',   style: 'top:-5px;left:50%;transform:translateX(-50%);width:28px;height:8px;border-radius:4px;' },
      { dir: 'ne', cursor: 'nesw-resize', style: 'top:-6px;right:-6px;width:12px;height:12px;border-radius:3px;' },
      { dir: 'e',  cursor: 'ew-resize',   style: 'right:-5px;top:50%;transform:translateY(-50%);width:8px;height:28px;border-radius:4px;' },
      { dir: 'se', cursor: 'nwse-resize', style: 'bottom:-6px;right:-6px;width:12px;height:12px;border-radius:3px;' },
      { dir: 's',  cursor: 'ns-resize',   style: 'bottom:-5px;left:50%;transform:translateX(-50%);width:28px;height:8px;border-radius:4px;' },
      { dir: 'sw', cursor: 'nesw-resize', style: 'bottom:-6px;left:-6px;width:12px;height:12px;border-radius:3px;' },
      { dir: 'w',  cursor: 'ew-resize',   style: 'left:-5px;top:50%;transform:translateY(-50%);width:8px;height:28px;border-radius:4px;' },
    ];

    handleDefs.forEach(({ dir, cursor, style }) => {
      const h = document.createElement('div');
      h.dataset.cropHandle = dir;
      h.className = `qn-crop-handle qn-crop-handle-${dir}`;
      h.title = `Resize (${dir.toUpperCase()})`;
      h.style.cssText = `position:absolute;box-sizing:border-box;background:#ffffff;border:2px solid #6366f1;box-shadow:0 2px 6px rgba(0,0,0,0.3);z-index:25;pointer-events:auto;cursor:${cursor};${style}`;
      h.addEventListener('mouseenter', () => {
        h.style.background = '#e0e7ff';
        h.style.borderColor = '#4338ca';
      });
      h.addEventListener('mouseleave', () => {
        h.style.background = '#ffffff';
        h.style.borderColor = '#6366f1';
      });
      h.addEventListener('mousedown', (e) => {
        startInteraction(e, dir);
      });
      handlesContainer.append(h);
    });

    function startInteraction(event, direction) {
      if (event.button !== 0 || !isMoveUnlocked) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      selectImage(id);

      const startPageX = event.pageX;
      const startPageY = event.pageY;
      const startX = record.x;
      const startY = record.y;
      const startWidth = record.width;
      const startHeight = record.height;
      const startCropLeft = record.cropLeft || 0;
      const startCropTop = record.cropTop || 0;
      const startImgWidth = record.imgWidth || startWidth;
      const startImgHeight = record.imgHeight || startHeight;

      const MIN_SIZE = 32;

      if (direction === 'move') {
        frame.style.cursor = 'grabbing';
        image.style.cursor = 'grabbing';
      }

      function onMouseMove(moveEvent) {
        moveEvent.preventDefault();
        const deltaX = moveEvent.pageX - startPageX;
        const deltaY = moveEvent.pageY - startPageY;

        if (direction === 'move') {
          record.x = startX + deltaX;
          record.y = startY + deltaY;
          frame.style.left = `${record.x}px`;
          frame.style.top = `${record.y}px`;
          return;
        }

        let newWidth = startWidth;
        let newHeight = startHeight;
        let newX = startX;
        let newY = startY;
        let newCropLeft = startCropLeft;
        let newCropTop = startCropTop;
        let newImgWidth = startImgWidth;
        let newImgHeight = startImgHeight;

        // Resize both frame and image uniformly across all 8 handles (no data cropped off)
        if (direction.includes('e')) {
          newWidth = Math.max(MIN_SIZE, startWidth + deltaX);
        } else if (direction.includes('w')) {
          newWidth = Math.max(MIN_SIZE, startWidth - deltaX);
          newX = startX + (startWidth - newWidth);
        }

        if (direction.includes('s')) {
          newHeight = Math.max(MIN_SIZE, startHeight + deltaY);
        } else if (direction.includes('n')) {
          newHeight = Math.max(MIN_SIZE, startHeight - deltaY);
          newY = startY + (startHeight - newHeight);
        }

        newCropLeft = 0;
        newCropTop = 0;
        newImgWidth = newWidth;
        newImgHeight = newHeight;

        record.x = newX;
        record.y = newY;
        record.width = newWidth;
        record.height = newHeight;
        record.cropLeft = newCropLeft;
        record.cropTop = newCropTop;
        record.imgWidth = newImgWidth;
        record.imgHeight = newImgHeight;

        frame.style.left = `${newX}px`;
        frame.style.top = `${newY}px`;
        frame.style.width = `${newWidth}px`;
        frame.style.height = `${newHeight}px`;

        image.style.left = `${newCropLeft}px`;
        image.style.top = `${newCropTop}px`;
        image.style.width = `${newImgWidth}px`;
        image.style.height = `${newImgHeight}px`;
      }

      function finishInteraction() {
        document.removeEventListener('mousemove', onMouseMove, true);
        document.removeEventListener('mouseup', finishInteraction, true);
        frame.style.cursor = 'grab';
        image.style.cursor = 'grab';
        if (activeImageInteractionCleanup === finishInteraction) {
          activeImageInteractionCleanup = null;
        }
        persistImages();
      }

      activeImageInteractionCleanup = finishInteraction;
      document.addEventListener('mousemove', onMouseMove, true);
      document.addEventListener('mouseup', finishInteraction, true);
    }

    frame.addEventListener('mousedown', (event) => {
      if (event.target === closeBtn) return;
      if (event.target.closest?.('[data-crop-handle]')) return;
      startInteraction(event, 'move');
    });

    image.addEventListener('mousedown', (event) => {
      if (event.target.closest?.('[data-crop-handle]')) return;
      startInteraction(event, 'move');
    });

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'qn-img-del-btn';
    closeBtn.title = 'Delete image note';
    closeBtn.textContent = '✕';
    closeBtn.style.position = 'absolute';
    closeBtn.style.top = '4px';
    closeBtn.style.right = '4px';
    closeBtn.style.width = '22px';
    closeBtn.style.height = '22px';
    closeBtn.style.borderRadius = '50%';
    closeBtn.style.background = 'rgba(15, 23, 42, 0.75)';
    closeBtn.style.color = '#ffffff';
    closeBtn.style.border = 'none';
    closeBtn.style.fontSize = '12px';
    closeBtn.style.fontWeight = 'bold';
    closeBtn.style.cursor = 'pointer';
    closeBtn.style.display = 'none';
    closeBtn.style.alignItems = 'center';
    closeBtn.style.justifyContent = 'center';
    closeBtn.style.lineHeight = '1';
    closeBtn.style.zIndex = '30';
    closeBtn.style.pointerEvents = 'auto';
    closeBtn.addEventListener('mouseenter', () => { closeBtn.style.background = '#ef4444'; });
    closeBtn.addEventListener('mouseleave', () => { closeBtn.style.background = 'rgba(15, 23, 42, 0.75)'; });
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      removeImage(id);
      globalThis.postMessage?.({ type: 'QUILLNEST_TOAST', message: 'Removed image note' }, '*');
    });

    frame.addEventListener('mouseenter', () => {
      closeBtn.style.display = 'flex';
    });
    frame.addEventListener('mouseleave', () => {
      closeBtn.style.display = 'none';
    });

    imageStore.set(id, record);
    imageElements.set(id, image);
    frame.append(imageClip, handlesContainer, closeBtn);
    overlay.append(frame);
    if (isMoveUnlocked) {
      selectedImageId = id;
    }
    updateImageInteractivity();
  }

  async function insertImageFile(file) {
    if (!file || typeof file.type !== 'string' || !file.type.startsWith('image/')) {
      console.error('The selected file is not an image.');
      return false;
    }

    let objectUrl = null;
    try {
      objectUrl = URL.createObjectURL(file);
      const sourceImage = document.createElement('img');
      await new Promise((resolve, reject) => {
        sourceImage.onload = resolve;
        sourceImage.onerror = () => reject(new Error('The image could not be decoded.'));
        sourceImage.src = objectUrl;
      });

      if (!sourceImage.naturalWidth || !sourceImage.naturalHeight) {
        throw new Error('The image has invalid dimensions.');
      }

      const scale = Math.min(1, maximumImageWidth / sourceImage.naturalWidth);
      const width = Math.max(1, Math.round(sourceImage.naturalWidth * scale));
      const height = Math.max(1, Math.round(sourceImage.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('A 2D canvas context is unavailable.');
      }

      context.drawImage(sourceImage, 0, 0, width, height);
      const outputType = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
      const source = canvas.toDataURL(outputType, 0.85);
      const defaultName = (file.name || 'Uploaded image').replace(/\.[^.]+$/, '');
      const enteredName = typeof window.prompt === 'function'
        ? window.prompt('Enter a name for this image before saving to Media:', defaultName)
        : defaultName;
      if (enteredName === null) {
        return false;
      }
      const finalName = enteredName.trim() || defaultName;
      const placed = placeImage(source, width, height, undefined, undefined, { name: finalName });
      if (placed && globalThis.chrome?.storage?.local) {
        const now = Date.now();
        const formattedTime = new Date(now).toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
        chrome.storage.local.get(['quillnest_media_library'], (res) => {
          const list = Array.isArray(res.quillnest_media_library) ? res.quillnest_media_library : [];
          list.unshift({
            id: String(now),
            type: 'upload',
            name: finalName,
            title: finalName,
            source: window.location.hostname || 'web page',
            dims: `${Math.round(width)} × ${Math.round(height)}`,
            createdAt: now,
            time: formattedTime,
            url: window.location.href,
            dataUrl: source
          });
          chrome.storage.local.set({ quillnest_media_library: list });
        });
      }
      return Boolean(placed);
    } catch (error) {
      console.error('Failed to insert the image.', error);
      return false;
    } finally {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    }
  }

  function uploadImage(onComplete) {
    if (!initImageTool()) {
      return false;
    }

    uploadCompletionCallback = typeof onComplete === 'function' ? onComplete : null;
    fileInput.click();
    return true;
  }

  async function pasteImage() {
    if (!globalThis.navigator?.clipboard?.read) {
      console.error('Clipboard image access is unavailable.');
      return false;
    }

    try {
      const items = await globalThis.navigator.clipboard.read();
      for (const item of items) {
        const imageType = item.types.find((type) => type.startsWith('image/'));
        if (imageType) {
          return insertImageFile(await item.getType(imageType));
        }
      }
      return false;
    } catch (error) {
      console.error('Failed to read an image from the clipboard.', error);
      return false;
    }
  }

  function captureVisibleTab() {
    if (!globalThis.chrome?.runtime?.id || !globalThis.chrome.runtime.sendMessage) {
      return Promise.reject(new Error('The extension context is unavailable for tab capture.'));
    }

    return new Promise((resolve, reject) => {
      try {
        globalThis.chrome.runtime.sendMessage({ action: 'CAPTURE_VISIBLE_TAB' }, (response) => {
          if (!globalThis.chrome?.runtime?.id) {
            reject(new Error('The extension context was invalidated during tab capture.'));
            return;
          }

          const error = globalThis.chrome.runtime.lastError;
          if (error) {
            reject(new Error(error.message));
            return;
          }
          if (!response?.dataUrl) {
            reject(new Error(response?.error || 'The visible tab capture returned no image.'));
            return;
          }
          resolve(response.dataUrl);
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  function cropCapture(dataUrl, selection) {
    return new Promise((resolve, reject) => {
      const screenshot = document.createElement('img');
      screenshot.onload = () => {
        const devicePixelRatio = window.devicePixelRatio || 1;
        const scaleX = screenshot.naturalWidth / window.innerWidth || devicePixelRatio;
        const scaleY = screenshot.naturalHeight / window.innerHeight || devicePixelRatio;
        const sourceLeft = Math.max(0, Math.floor(selection.left * scaleX));
        const sourceTop = Math.max(0, Math.floor(selection.top * scaleY));
        const sourceRight = Math.min(screenshot.naturalWidth, Math.ceil(selection.right * scaleX));
        const sourceBottom = Math.min(screenshot.naturalHeight, Math.ceil(selection.bottom * scaleY));
        const sourceWidth = sourceRight - sourceLeft;
        const sourceHeight = sourceBottom - sourceTop;
        if (sourceWidth <= 0 || sourceHeight <= 0) {
          reject(new Error('The selected crop is outside the captured viewport.'));
          return;
        }

        const canvas = document.createElement('canvas');
        canvas.width = sourceWidth;
        canvas.height = sourceHeight;
        const context = canvas.getContext('2d');
        if (!context) {
          reject(new Error('A 2D canvas context is unavailable for the image crop.'));
          return;
        }

        context.drawImage(
          screenshot,
          sourceLeft,
          sourceTop,
          sourceWidth,
          sourceHeight,
          0,
          0,
          sourceWidth,
          sourceHeight,
        );
        resolve(canvas.toDataURL('image/png'));
      };
      screenshot.onerror = () => reject(new Error('The captured screenshot could not be decoded.'));
      screenshot.src = dataUrl;
    });
  }

  function startRegionSnip(setUiHidden = () => {}, onFinish = () => {}) {
    if (snipping || !initImageTool()) {
      return false;
    }

    let startX = 0;
    let startY = 0;
    let selectionBox = null;
    const selectionOverlay = document.createElement('div');
    selectionOverlay.style.position = 'fixed';
    selectionOverlay.style.inset = '0';
    selectionOverlay.style.width = '100vw';
    selectionOverlay.style.height = '100vh';
    selectionOverlay.style.cursor = 'crosshair';
    selectionOverlay.style.pointerEvents = 'auto';
    selectionOverlay.style.userSelect = 'none';
    selectionOverlay.style.zIndex = '2147483646';

    selectionOverlay.style.cursor = 'crosshair';

    let dimBadge = null;
    let handleTL = null;
    let handleTR = null;
    let handleBL = null;
    let handleBR = null;
    let actionBar = null;
    let isDragging = false;
    let currentSelection = null;

    function finishSelection() {
      document.removeEventListener('mousemove', onMouseMove, true);
      document.removeEventListener('mouseup', onMouseUp, true);
      document.removeEventListener('keydown', onKeyDown, true);
      selectionOverlay.remove();
      snipping = false;
    }

    function restoreUi() {
      try {
        setUiHidden(false);
      } catch (error) {
        console.error('Failed to restore the radial menu after region snipping.', error);
      }
      try {
        onFinish();
      } catch (error) {
        console.error('Failed to trigger onFinish callback after region snipping.', error);
      }
    }

    function cancelSelection() {
      finishSelection();
      restoreUi();
    }

    function showSnipSavedToast(undoCallback) {
      const toastEl = document.createElement('div');
      toastEl.style.position = 'fixed';
      toastEl.style.right = '32px';
      toastEl.style.bottom = '32px';
      toastEl.style.display = 'flex';
      toastEl.style.gap = '14px';
      toastEl.style.alignItems = 'center';
      toastEl.style.padding = '12px 18px';
      toastEl.style.borderRadius = '16px';
      toastEl.style.background = 'rgba(18, 21, 44, 0.94)';
      toastEl.style.border = '1px solid rgba(255, 255, 255, 0.14)';
      toastEl.style.color = '#eef0ff';
      toastEl.style.fontSize = '14px';
      toastEl.style.fontFamily = 'Inter, system-ui, sans-serif';
      toastEl.style.boxShadow = '0 16px 40px rgba(0, 0, 0, 0.5), 0 0 28px rgba(139, 123, 255, 0.35)';
      toastEl.style.zIndex = '2147483647';
      toastEl.innerHTML = `<span style="width:8px;height:8px;border-radius:99px;background:#7be3a3;box-shadow:0 0 10px #7be3a3"></span>Saved to Media<button id="qn-undo-btn" style="height:32px;padding:0 12px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fff;cursor:pointer;font-weight:600;font-size:12px">Undo</button>`;
      
      const undoBtn = toastEl.querySelector('#qn-undo-btn');
      if (undoBtn) {
        undoBtn.onclick = () => {
          try { undoCallback?.(); } catch (e) {}
          toastEl.remove();
        };
      }
      document.documentElement.append(toastEl);
      setTimeout(() => {
        toastEl.remove();
      }, 5000);
    }

    function onMouseDown(event) {
      if (event.button !== 0) {
        return;
      }
      if (event.target.closest('.snip-action-bar')) {
        return;
      }

      event.preventDefault();
      startX = Math.max(0, Math.min(window.innerWidth, event.clientX));
      startY = Math.max(0, Math.min(window.innerHeight, event.clientY));
      isDragging = true;

      if (actionBar) {
        actionBar.remove();
        actionBar = null;
      }
      if (selectionBox) {
        selectionBox.remove();
        selectionBox = null;
      }

      selectionBox = document.createElement('div');
      selectionBox.style.position = 'fixed';
      selectionBox.style.left = `${startX}px`;
      selectionBox.style.top = `${startY}px`;
      selectionBox.style.width = '0px';
      selectionBox.style.height = '0px';
      selectionBox.style.boxSizing = 'border-box';
      selectionBox.style.border = '2px solid #9b8cff';
      selectionBox.style.borderRadius = '6px';
      selectionBox.style.boxShadow = '0 0 0 9999px rgba(7, 9, 20, 0.62), 0 0 36px rgba(155, 140, 255, 0.7)';
      selectionBox.style.pointerEvents = 'none';

      // 4 smooth corner handles
      const createHandle = () => {
        const h = document.createElement('div');
        h.style.position = 'absolute';
        h.style.width = '12px';
        h.style.height = '12px';
        h.style.borderRadius = '4px';
        h.style.background = '#fff';
        h.style.border = '2px solid #9b8cff';
        h.style.boxSizing = 'border-box';
        return h;
      };

      handleTL = createHandle(); handleTL.style.left = '-6px'; handleTL.style.top = '-6px';
      handleTR = createHandle(); handleTR.style.right = '-6px'; handleTR.style.top = '-6px';
      handleBL = createHandle(); handleBL.style.left = '-6px'; handleBL.style.bottom = '-6px';
      handleBR = createHandle(); handleBR.style.right = '-6px'; handleBR.style.bottom = '-6px';

      // Dimension indicator badge
      dimBadge = document.createElement('div');
      dimBadge.style.position = 'absolute';
      dimBadge.style.left = '0';
      dimBadge.style.top = '-32px';
      dimBadge.style.padding = '4px 10px';
      dimBadge.style.borderRadius = '8px';
      dimBadge.style.background = '#5b4de6';
      dimBadge.style.color = '#fff';
      dimBadge.style.fontSize = '12px';
      dimBadge.style.fontWeight = '600';
      dimBadge.style.fontFamily = 'Inter, system-ui, sans-serif';
      dimBadge.style.whiteSpace = 'nowrap';
      dimBadge.textContent = '0 × 0';

      selectionBox.append(handleTL, handleTR, handleBL, handleBR, dimBadge);
      selectionOverlay.append(selectionBox);
    }

    function onMouseMove(event) {
      if (!isDragging || !selectionBox) {
        return;
      }

      const currentX = Math.max(0, Math.min(window.innerWidth, event.clientX));
      const currentY = Math.max(0, Math.min(window.innerHeight, event.clientY));
      const left = Math.min(startX, currentX);
      const top = Math.min(startY, currentY);
      const width = Math.abs(currentX - startX);
      const height = Math.abs(currentY - startY);

      selectionBox.style.left = `${left}px`;
      selectionBox.style.top = `${top}px`;
      selectionBox.style.width = `${width}px`;
      selectionBox.style.height = `${height}px`;

      if (dimBadge) {
        dimBadge.textContent = `${Math.round(width)} × ${Math.round(height)}`;
      }
    }

    async function executeSave(sel, customName = '') {
      try {
        const cleanName = typeof customName === 'string' ? customName.trim() : '';
        const now = Date.now();
        const formattedTime = new Date(now).toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
        const host = window.location.hostname || 'web page';
        const resolvedName = cleanName || `${document.title || 'Page snip'} (${formattedTime})`;
        selectionOverlay.style.display = 'none';
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const dataUrl = await captureVisibleTab();
        finishSelection();
        restoreUi();
        const croppedImage = await cropCapture(dataUrl, sel);
        const snipId = String(now);

        // Save into Media Library storage (without leaving a floating mark over the snipped region)
        if (globalThis.chrome?.storage?.local) {
          chrome.storage.local.get(['quillnest_media_library'], (res) => {
            const list = Array.isArray(res.quillnest_media_library) ? res.quillnest_media_library : [];
            list.unshift({
              id: snipId,
              type: 'snip',
              name: resolvedName,
              title: resolvedName,
              source: host,
              dims: `${Math.round(sel.width)} × ${Math.round(sel.height)}`,
              createdAt: now,
              time: formattedTime,
              url: window.location.href,
              dataUrl: croppedImage
            });
            chrome.storage.local.set({ quillnest_media_library: list });
          });
        }

        globalThis.postMessage?.({
          type: 'QUILLNEST_TOAST',
          message: `📷 Image snip "${resolvedName}" saved to Media!`
        }, '*');

        showSnipSavedToast(() => {
          if (globalThis.chrome?.storage?.local) {
            chrome.storage.local.get(['quillnest_media_library'], (res) => {
              const list = Array.isArray(res.quillnest_media_library) ? res.quillnest_media_library : [];
              chrome.storage.local.set({
                quillnest_media_library: list.filter((item) => String(item?.id) !== snipId)
              });
            });
          }
        });
      } catch (error) {
        finishSelection();
        restoreUi();
        console.error('Failed to capture the selected page region.', error);
        globalThis.postMessage?.({ type: 'QUILLNEST_TOAST', message: error.message || 'Image capture failed' }, '*');
      }
    }

    async function executeCopy(sel) {
      try {
        selectionOverlay.style.display = 'none';
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const dataUrl = await captureVisibleTab();
        const croppedImage = await cropCapture(dataUrl, sel);
        finishSelection();
        restoreUi();
        try {
          const res = await fetch(croppedImage);
          const blob = await res.blob();
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob })
          ]);
          globalThis.postMessage?.({ type: 'QUILLNEST_TOAST', message: '📋 Image copied to clipboard!' }, '*');
        } catch (e) {
          navigator.clipboard.writeText(croppedImage);
          globalThis.postMessage?.({ type: 'QUILLNEST_TOAST', message: '📋 Image link copied to clipboard!' }, '*');
        }
      } catch (error) {
        finishSelection();
        restoreUi();
        console.error('Failed to copy cropped image.', error);
      }
    }

    function onMouseUp(event) {
      if (!isDragging || !selectionBox) {
        return;
      }
      isDragging = false;
      onMouseMove(event);

      const endX = Math.max(0, Math.min(window.innerWidth, event.clientX));
      const endY = Math.max(0, Math.min(window.innerHeight, event.clientY));
      const selection = {
        left: Math.min(startX, endX),
        top: Math.min(startY, endY),
        right: Math.max(startX, endX),
        bottom: Math.max(startY, endY),
      };
      selection.width = selection.right - selection.left;
      selection.height = selection.bottom - selection.top;
      currentSelection = selection;

      if (selection.width <= 10 || selection.height <= 10) {
        if (selectionBox) {
          selectionBox.remove();
          selectionBox = null;
        }
        return;
      }

      // Attach Floating Action Toolbar beneath selection
      if (actionBar) actionBar.remove();
      actionBar = document.createElement('div');
      actionBar.className = 'snip-action-bar';
      actionBar.style.position = 'fixed';
      actionBar.style.left = '12px';
      actionBar.style.top = '12px';
      actionBar.style.boxSizing = 'border-box';
      actionBar.style.display = 'flex';
      actionBar.style.flexWrap = 'nowrap';
      actionBar.style.alignItems = 'center';
      actionBar.style.whiteSpace = 'nowrap';
      actionBar.style.width = 'max-content';
      actionBar.style.maxWidth = 'calc(100vw - 24px)';
      actionBar.style.gap = '8px';
      actionBar.style.padding = '8px';
      actionBar.style.borderRadius = '16px';
      actionBar.style.background = 'rgba(18, 21, 44, 0.94)';
      actionBar.style.border = '1px solid rgba(255, 255, 255, 0.14)';
      actionBar.style.boxShadow = '0 16px 40px rgba(0, 0, 0, 0.5)';
      actionBar.style.pointerEvents = 'auto';
      actionBar.style.zIndex = '2147483647';
      actionBar.style.fontFamily = 'Inter, system-ui, sans-serif';
      actionBar.innerHTML = `
        <input id="qn-snip-name" type="text" placeholder="Name this image..." aria-label="Image name" style="box-sizing:border-box;display:inline-block !important;visibility:visible !important;opacity:1 !important;margin:0;height:38px;width:165px;min-width:140px;padding:0 12px;border-radius:12px;border:1px solid rgba(255,255,255,.32);background:rgba(255,255,255,.12);color:#ffffff !important;-webkit-text-fill-color:#ffffff;font-family:inherit;font-size:13px;line-height:38px;outline:none;flex-shrink:0;pointer-events:auto !important;user-select:text !important;-webkit-user-select:text !important" />
        <button id="qn-snip-save" type="button" style="box-sizing:border-box;margin:0;height:38px;padding:0 14px;border-radius:12px;border:none;background:linear-gradient(180deg,#6f60ee,#5b4de6);color:#fff;font-family:inherit;font-weight:600;font-size:13px;line-height:1;white-space:nowrap;flex-shrink:0;cursor:pointer;display:inline-flex;align-items:center;gap:6px">Save <span style="padding:2px 6px;border-radius:5px;border:1px solid rgba(255,255,255,.3);font-size:11px;line-height:1;white-space:nowrap">Enter</span></button>
        <button id="qn-snip-copy" type="button" style="box-sizing:border-box;margin:0;height:38px;padding:0 14px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#fff;font-family:inherit;font-weight:600;font-size:13px;line-height:1;white-space:nowrap;flex-shrink:0;cursor:pointer;display:inline-flex;align-items:center;gap:6px">Copy <span style="padding:2px 6px;border-radius:5px;border:1px solid rgba(255,255,255,.3);font-size:11px;line-height:1;white-space:nowrap">C</span></button>
        <button id="qn-snip-retake" type="button" style="box-sizing:border-box;margin:0;height:38px;padding:0 14px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#fff;font-family:inherit;font-weight:600;font-size:13px;line-height:1;white-space:nowrap;flex-shrink:0;cursor:pointer;display:inline-flex;align-items:center;gap:6px">Retake <span style="padding:2px 6px;border-radius:5px;border:1px solid rgba(255,255,255,.3);font-size:11px;line-height:1;white-space:nowrap">R</span></button>
        <button id="qn-snip-cancel" type="button" style="box-sizing:border-box;margin:0;height:38px;padding:0 14px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#fff;font-family:inherit;font-weight:600;font-size:13px;line-height:1;white-space:nowrap;flex-shrink:0;cursor:pointer;display:inline-flex;align-items:center;gap:6px">Cancel <span style="padding:2px 6px;border-radius:5px;border:1px solid rgba(255,255,255,.3);font-size:11px;line-height:1;white-space:nowrap">Esc</span></button>
      `;

      const nameInput = actionBar.querySelector('#qn-snip-name');
      const requireSnipNameAndSave = (sel) => {
        const val = (nameInput?.value || '').trim();
        if (!val) {
          if (nameInput) {
            nameInput.style.borderColor = '#f43f5e';
            nameInput.placeholder = 'Enter a name first...';
            nameInput.focus();
          }
          globalThis.postMessage?.({
            type: 'QUILLNEST_TOAST',
            message: 'Please enter a name for this image before saving to Media.'
          }, '*');
          return;
        }
        executeSave(sel, val);
      };
      nameInput?.addEventListener('input', () => {
        nameInput.style.borderColor = 'rgba(255,255,255,.22)';
      });
      nameInput?.addEventListener('mousedown', (e) => e.stopPropagation());
      nameInput?.addEventListener('click', (e) => e.stopPropagation());
      nameInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          requireSnipNameAndSave(selection);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          cancelSelection();
        } else {
          e.stopPropagation();
        }
      });

      actionBar.querySelector('#qn-snip-save')?.addEventListener('click', (e) => {
        e.stopPropagation();
        requireSnipNameAndSave(selection);
      });
      actionBar.querySelector('#qn-snip-copy')?.addEventListener('click', (e) => {
        e.stopPropagation();
        executeCopy(selection);
      });
      actionBar.querySelector('#qn-snip-retake')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (selectionBox) { selectionBox.remove(); selectionBox = null; }
        if (actionBar) { actionBar.remove(); actionBar = null; }
        currentSelection = null;
      });
      actionBar.querySelector('#qn-snip-cancel')?.addEventListener('click', (e) => {
        e.stopPropagation();
        cancelSelection();
      });

      selectionOverlay.append(actionBar);
      const barRect = actionBar.getBoundingClientRect();
      const clampedLeft = Math.max(12, Math.min(selection.left, window.innerWidth - barRect.width - 12));
      const belowTop = selection.bottom + 12;
      const aboveTop = selection.top - barRect.height - 12;
      const rawTop = (belowTop + barRect.height <= window.innerHeight - 12) ? belowTop : Math.max(12, aboveTop);
      const clampedTop = Math.max(12, Math.min(rawTop, window.innerHeight - barRect.height - 12));
      actionBar.style.left = `${clampedLeft}px`;
      actionBar.style.top = `${clampedTop}px`;
      setTimeout(() => nameInput?.focus(), 0);
    }

    function onKeyDown(event) {
      if (document.activeElement?.id === 'qn-snip-name') {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopImmediatePropagation();
          cancelSelection();
        } else if (event.key === 'Enter' && currentSelection && currentSelection.width > 10) {
          event.preventDefault();
          const val = document.activeElement.value.trim();
          if (val) executeSave(currentSelection, val);
        }
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        cancelSelection();
      } else if (event.key === 'Enter') {
        if (currentSelection && currentSelection.width > 10) {
          event.preventDefault();
          const inp = actionBar?.querySelector('#qn-snip-name');
          const val = (inp?.value || '').trim();
          if (!val) {
            if (inp) {
              inp.style.borderColor = '#f43f5e';
              inp.placeholder = 'Enter a name first...';
              inp.focus();
            }
            return;
          }
          executeSave(currentSelection, val);
        }
      } else if (event.key === 'c' || event.key === 'C') {
        if (currentSelection && currentSelection.width > 10) {
          event.preventDefault();
          executeCopy(currentSelection);
        }
      } else if (event.key === 'r' || event.key === 'R') {
        if (actionBar) {
          actionBar.remove();
          actionBar = null;
        }
        if (selectionBox) {
          selectionBox.remove();
          selectionBox = null;
          currentSelection = null;
        }
      }
    }

    setUiHidden(true);
    snipping = true;
    selectionOverlay.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mousemove', onMouseMove, true);
    document.addEventListener('mouseup', onMouseUp, true);
    document.addEventListener('keydown', onKeyDown, true);
    document.documentElement.append(selectionOverlay);
    return true;
  }

  function cycleImageOpacity() {
    const targetId = imageStore.has(selectedImageId)
      ? selectedImageId
      : Array.from(imageStore.keys()).pop();
    const image = imageStore.get(targetId);
    const element = imageElements.get(targetId);
    if (!image || !element) {
      return null;
    }

    const currentIndex = opacityLevels.indexOf(image.opacity);
    image.opacity = opacityLevels[(currentIndex < 0 ? 0 : currentIndex + 1) % opacityLevels.length];
    element.style.opacity = String(image.opacity);
    persistImages();
    return image.opacity;
  }

  function toggleMoveUnlock() {
    isMoveUnlocked = !isMoveUnlocked;
    updateImageInteractivity();
    return isMoveUnlocked;
  }

  function removeImage(id, options = {}) {
    const image = imageElements.get(id);
    const record = imageStore.get(id);
    if (!image || !record) {
      return false;
    }

    const snapshot = { ...record };
    if (id === selectedImageId) {
      activeImageInteractionCleanup?.();
      selectedImageId = null;
    }

    const frame = image.closest('.qn-image-frame') || image.closest('[data-image-id]');
    frame?.remove();
    imageElements.delete(id);
    imageStore.delete(id);
    updateImageInteractivity();
    persistImages();
    if (!options.silent) {
      notifyImageChange({ type: 'erase-image', data: snapshot });
    }
    return true;
  }

  function clearAllImages() {
    if (!initImageTool()) {
      return false;
    }

    removeAllImagesFromPage();
    removeStoredImages();
    return true;
  }

  function deleteImageAtPoint(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return false;
    }

    const images = Array.from(imageElements.entries()).reverse();
    for (const [id, image] of images) {
      const frame = image.closest('.qn-image-frame') || image.closest('[data-image-id]') || image;
      const bounds = frame.getBoundingClientRect();
      if (
        x >= bounds.left &&
        x <= bounds.right &&
        y >= bounds.top &&
        y <= bounds.bottom
      ) {
        return removeImage(id);
      }
    }

    return false;
  }

  function deleteSelectedImage() {
    return isMoveUnlocked && selectedImageId !== null
      ? removeImage(selectedImageId)
      : false;
  }

  function insertImageFromPasteEvent(event) {
    const items = Array.from(event.clipboardData?.items || []);
    const item = items.find((clipboardItem) => clipboardItem.type.startsWith('image/'));
    const file = item?.getAsFile();
    if (!file) {
      return false;
    }

    event.preventDefault();
    insertImageFile(file);
    return true;
  }

  globalThis.HighliteImageTool = {
    initImageTool,
    setMode,
    uploadImage,
    pasteImage,
    insertImageFile,
    insertImageFromPasteEvent,
    startRegionSnip,
    cycleImageOpacity,
    toggleMoveUnlock,
    deleteImageAtPoint,
    deleteSelectedImage,
    removeImage,
    clearAllImages,
    renderImage,
    placeImage,
    persistImages,
    addChangeListener,
    imageStore,
    get selectedImageId() {
      return selectedImageId;
    },
    get isMoveUnlocked() {
      return isMoveUnlocked;
    },
    get isSnipping() {
      return snipping;
    },
  };
})();
