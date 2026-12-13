'use strict';

let creatingOffscreen;
async function ensureOffscreen() {
  const url = chrome.runtime.getURL('offscreen.html');
  const contexts = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [url] });
  if (contexts.length) return;
  if (creatingOffscreen) return creatingOffscreen;
  creatingOffscreen = chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['WORKERS'],
    justification: 'Run a local Stockfish Web Worker for chess engine analysis.'
  }).finally(() => { creatingOffscreen = null; });
  return creatingOffscreen;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'ENGINE_ANALYZE' && sender.tab?.id != null) {
    (async () => {
      try {
        await ensureOffscreen();
        await chrome.runtime.sendMessage({
          type: 'OFFSCREEN_ANALYZE',
          tabId: sender.tab.id,
          requestId: message.requestId,
          fen: message.fen,
          depth: message.depth
        });
        sendResponse({ accepted: true });
      } catch (error) {
        sendResponse({ accepted: false, error: String(error?.message || error) });
      }
    })();
    return true;
  }

  if (message?.type === 'ENGINE_RESULT' && Number.isInteger(message.tabId)) {
    chrome.tabs.sendMessage(message.tabId, message).catch(() => {});
    return false;
  }
  return false;
});