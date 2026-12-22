function createSettingsTab(done) {
  if (!chrome.tabs?.create) {
    const error = 'The browser tab API is unavailable.';
    console.error('Failed to open Highlighter Settings.', error);
    done?.({ error });
    return;
  }

  chrome.tabs.create({ url: chrome.runtime.getURL('settings.html') }, () => {
    const error = chrome.runtime.lastError;
    if (error) {
      console.error('Failed to open Highlighter Settings in a new tab.', error.message);
      done?.({ error: error.message });
      return;
    }
    done?.({ ok: true });
  });
}

function openSettingsPage(done) {
  if (typeof chrome.runtime.openOptionsPage !== 'function') {
    createSettingsTab(done);
    return;
  }

  try {
    chrome.runtime.openOptionsPage(() => {
      const error = chrome.runtime.lastError;
      if (error) {
        console.error('Failed to open the options page; opening Settings directly.', error.message);
        createSettingsTab(done);
        return;
      }
      done?.({ ok: true });
    });
  } catch (error) {
    console.error('Failed to open the options page; opening Settings directly.', error);
    createSettingsTab(done);
  }
}

chrome.action.onClicked.addListener(() => openSettingsPage());

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.action === 'OPEN_SETTINGS') {
    openSettingsPage(sendResponse);
    return true;
  }

  if (message?.action === 'RELOAD_EXTENSION') {
    chrome.runtime.reload();
    return true;
  }

  if (message?.action === 'CAPTURE_VISIBLE_TAB') {
    const tab = sender.tab;
    const pageUrl = tab?.url || '';

    // 1. Guard against internal Chrome pages where capture is strictly forbidden by the browser
    if (pageUrl.startsWith('chrome://') || pageUrl.startsWith('edge://') || pageUrl.startsWith('about:') || pageUrl.startsWith('chrome-extension://')) {
      sendResponse({
        error: 'Screenshots are blocked by Chrome on internal pages (' + (pageUrl.split('/')[2] || 'browser') + '). Please test on a standard website (e.g. https://wikipedia.org).'
      });
      return true;
    }

    const windowId = typeof tab?.windowId === 'number' ? tab.windowId : null;
    const captureOptions = { format: 'png' };

    const captureCallback = (dataUrl) => {
      const error = chrome.runtime.lastError;
      if (error) {
        let msg = error.message;
        if (msg.includes("'<all_urls>'") || msg.includes("'activeTab'")) {
          msg = 'Permissions updated! Please click the ↻ (Reload) icon on Quillnest in chrome://extensions, then refresh this webpage.';
        } else if (pageUrl.startsWith('file://')) {
          msg = 'To capture local files, open chrome://extensions > Quillnest "Details" > turn ON "Allow access to file URLs".';
        }
        console.warn('Capture visible tab notice:', msg);
        sendResponse({ error: msg });
        return;
      }
      if (typeof dataUrl !== 'string') {
        sendResponse({ error: 'The visible tab capture returned no image.' });
        return;
      }
      sendResponse({ dataUrl });
    };

    const doCapture = () => {
      try {
        if (typeof windowId === 'number') {
          chrome.tabs.captureVisibleTab(windowId, captureOptions, captureCallback);
        } else {
          chrome.tabs.captureVisibleTab(captureOptions, captureCallback);
        }
      } catch (err) {
        console.warn('Failed to invoke captureVisibleTab:', err);
        sendResponse({ error: err.message || 'Capture failed' });
      }
    };

    if (pageUrl.startsWith('file://') && chrome.extension?.isAllowedFileSchemeAccess) {
      chrome.extension.isAllowedFileSchemeAccess((isAllowed) => {
        if (!isAllowed) {
          sendResponse({
            error: 'To capture local files, open chrome://extensions > Quillnest "Details" > turn ON "Allow access to file URLs".'
          });
          return;
        }
        doCapture();
      });
    } else {
      doCapture();
    }

    return true;
  }

  return false;
});
