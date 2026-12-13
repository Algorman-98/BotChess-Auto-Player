const $ = id => document.getElementById(id);
let activeTabId = null;
let pageAllowed = false;

async function getTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}
async function sendToTab(message) {
  if (activeTabId == null) throw new Error('No active tab.');
  return chrome.tabs.sendMessage(activeTabId, message);
}
function setStatus(text, kind = 'neutral') {
  $('statusText').textContent = text;
  $('statusDot').className = `dot ${kind}`;
}
function setAvailable(allowed, hasBoard, enabled) {
  pageAllowed = allowed;
  $('toggleButton').disabled = !allowed;
  $('toggleButton').textContent = enabled ? 'Pause auto-play' : 'Start auto-play';
  $('toggleButton').classList.toggle('running', !!enabled);
  if (!allowed) {
    setStatus('Not a supported bot page', 'bad');
    $('detailText').textContent = 'Open Chess.com → Play → Computer or Bots. Human/live games are not supported.';
  } else if (!hasBoard) {
    setStatus('Waiting for board', 'warn');
    $('detailText').textContent = 'Open a computer/bot game and wait for the board to appear.';
  }
}

async function refresh() {
  try {
    const tab = await getTab();
    activeTabId = tab?.id ?? null;
    const url = new URL(tab?.url || 'https://invalid.local');
    const allowed = url.hostname === 'www.chess.com' && /^\/play\/(computer|bots)(\/|$)/i.test(url.pathname);
    if (!allowed) {
      setAvailable(false, false, false);
      return;
    }
    const result = await sendToTab({ type: 'GET_STATUS' });
    setAvailable(true, result.boardFound, result.enabled);
    if (result.boardFound) {
      setStatus(result.enabled ? 'Auto-play is running' : 'Board ready', result.enabled ? 'good' : 'neutral');
      $('detailText').textContent = result.status;
    }
  } catch (_) {
    setAvailable(false, false, false);
    setStatus('Refresh the Chess.com bot tab', 'warn');
    $('detailText').textContent = 'The extension content script is not ready yet. Refresh the bot game tab and reopen this popup.';
  }
}

$('toggleButton').addEventListener('click', async () => {
  if (!pageAllowed) return;
  $('toggleButton').disabled = true;
  try {
    const current = await sendToTab({ type: 'GET_STATUS' });
    const result = await sendToTab({ type: 'SET_AUTOPLAY', enabled: !current.enabled });
    await refresh();
    $('detailText').textContent = result.status;
  } catch (error) {
    setStatus('Could not contact the game tab', 'bad');
    $('detailText').textContent = error.message;
  } finally {
    $('toggleButton').disabled = !pageAllowed;
  }
});

async function saveSettings() {
  const settings = { depth: Number($('depthSelect').value), delay: Number($('delaySelect').value) };
  await chrome.storage.local.set({ settings });
  if (activeTabId != null) chrome.tabs.sendMessage(activeTabId, { type: 'UPDATE_SETTINGS', settings }).catch(() => {});
}
$('depthSelect').addEventListener('change', saveSettings);
$('delaySelect').addEventListener('change', saveSettings);
chrome.storage.local.get(['settings'], ({ settings }) => {
  if (!settings) return;
  if ($('depthSelect').querySelector(`option[value="${settings.depth}"]`)) $('depthSelect').value = settings.depth;
  if ($('delaySelect').querySelector(`option[value="${settings.delay}"]`)) $('delaySelect').value = settings.delay;
});
refresh();