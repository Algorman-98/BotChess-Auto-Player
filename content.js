(() => {
  'use strict';
  const ALLOWED = /^\/play\/(computer|bots)(\/|$)/i;
  if (!ALLOWED.test(location.pathname)) return;

  let enabled = false;
  let latest = null;
  let settings = { depth: 12, delay: 1200 };
  let pending = false;
  let requestCounter = 0;
  let activeRequest = null;
  let lastTriedFen = '';
  let status = 'Ready on a Chess.com computer/bot game.';
  let timer = null;

  const sendStatus = () => {
    window.postMessage({ source: 'botchess-content', type: 'STATUS', enabled, status }, '*');
  };
  const validFen = fen => typeof fen === 'string' && fen.trim().split(/\s+/).length >= 4;
  const isOurTurn = state => {
    if (!state) return false;
    const turn = state.fen.split(/\s+/)[1];
    return (state.orientation === 'black' && turn === 'b') || (state.orientation !== 'black' && turn === 'w');
  };
  const setStatus = text => { status = text; sendStatus(); };

  window.addEventListener('message', event => {
    if (event.source !== window || event.data?.source !== 'botchess-page-bridge' || event.data.type !== 'POSITION') return;
    if (!validFen(event.data.fen)) return;
    const next = { fen: event.data.fen.trim(), orientation: event.data.orientation || 'white', timestamp: event.data.timestamp };
    const changed = latest?.fen !== next.fen;
    latest = next;
    if (changed) {
      pending = false;
      activeRequest = null;
      if (timer) clearTimeout(timer);
      if (enabled) scheduleMove();
    }
    if (!enabled) setStatus('Board detected. Press Start auto-play.');
  });

  function scheduleMove() {
    if (!enabled || !latest || pending || !isOurTurn(latest) || latest.fen === lastTriedFen) return;
    if (!document.querySelector('wc-chess-board, chess-board')) return;
    const requestId = `bc-${Date.now()}-${++requestCounter}`;
    const snapshot = { ...latest };
    activeRequest = requestId;
    pending = true;
    lastTriedFen = snapshot.fen;
    setStatus('Stockfish is thinking…');
    chrome.runtime.sendMessage({
      type: 'ENGINE_ANALYZE', requestId, fen: snapshot.fen, depth: settings.depth
    }).then(result => {
      if (!result?.accepted && activeRequest === requestId) {
        pending = false;
        activeRequest = null;
        setStatus(result?.error || 'Could not start Stockfish. Run setup.bat first.');
      }
    }).catch(error => {
      pending = false;
      activeRequest = null;
      setStatus(`Engine error: ${error.message || error}`);
    });
  }

  function squareCenter(square, orientation, board) {
    const rect = board.getBoundingClientRect();
    const file = square.charCodeAt(0) - 97;
    const rank = Number(square[1]);
    const col = orientation === 'black' ? 7 - file : file;
    const row = orientation === 'black' ? rank - 1 : 8 - rank;
    return {
      x: rect.left + (col + 0.5) * rect.width / 8,
      y: rect.top + (row + 0.5) * rect.height / 8
    };
  }

  async function playUci(move, expectedFen) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)) throw new Error(`Invalid engine move: ${move}`);
    if (!latest || latest.fen !== expectedFen) throw new Error('The board changed before the move could be played.');
    const board = document.querySelector('wc-chess-board, chess-board');
    if (!board) throw new Error('Chess board not found.');
    const from = squareCenter(move.slice(0, 2), latest.orientation, board);
    const to = squareCenter(move.slice(2, 4), latest.orientation, board);
    const elementAt = (x, y) => document.elementFromPoint(x, y) || board;
    const fromEl = elementAt(from.x, from.y);
    const toEl = elementAt(to.x, to.y);
    const down = { bubbles: true, cancelable: true, composed: true, view: window,
      clientX: from.x, clientY: from.y, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1 };
    fromEl.dispatchEvent(new PointerEvent('pointerover', down));
    fromEl.dispatchEvent(new PointerEvent('pointerdown', down));
    fromEl.dispatchEvent(new MouseEvent('mousedown', down));
    await new Promise(resolve => setTimeout(resolve, 70));
    const moveOptions = { ...down, clientX: to.x, clientY: to.y };
    toEl.dispatchEvent(new PointerEvent('pointermove', moveOptions));
    toEl.dispatchEvent(new MouseEvent('mousemove', moveOptions));
    await new Promise(resolve => setTimeout(resolve, 70));
    const up = { ...moveOptions, buttons: 0 };
    toEl.dispatchEvent(new PointerEvent('pointerup', up));
    toEl.dispatchEvent(new MouseEvent('mouseup', up));
    toEl.dispatchEvent(new MouseEvent('click', { ...up, button: 0 }));
    if (move.length === 5) {
      await new Promise(resolve => setTimeout(resolve, 180));
      const names = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' };
      const promotion = document.querySelector(`.promotion-piece.${names[move[4]]}`);
      if (promotion) promotion.click();
    }
  }

  chrome.runtime.onMessage.addListener(message => {
    if (message?.type === 'ENGINE_RESULT' && message.requestId === activeRequest) {
      const expectedFen = latest?.fen;
      activeRequest = null;
      if (message.error || !message.move) {
        pending = false;
        setStatus(message.error || 'Stockfish did not return a move.');
        return;
      }
      setStatus(`Best move: ${message.move}. Playing…`);
      timer = setTimeout(async () => {
        try {
          if (!enabled || !latest || latest.fen !== expectedFen || !isOurTurn(latest)) throw new Error('Position changed; waiting for the next turn.');
          await playUci(message.move, expectedFen);
          setStatus(`Played ${message.move}. Waiting for the bot…`);
        } catch (error) {
          setStatus(error.message || 'Could not play the move.');
          if (latest?.fen === expectedFen) lastTriedFen = '';
        } finally {
          pending = false;
        }
      }, settings.delay);
    }
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'GET_STATUS') {
      sendResponse({ allowed: true, enabled, status, boardFound: !!latest, settings });
      return false;
    }
    if (message?.type === 'SET_AUTOPLAY') {
      enabled = !!message.enabled;
      pending = false;
      activeRequest = null;
      if (timer) clearTimeout(timer);
      if (!enabled) {
        setStatus('Auto-play paused.');
      } else if (!latest) {
        setStatus('Waiting for the chess board…');
      } else {
        lastTriedFen = '';
        setStatus('Auto-play enabled.');
        scheduleMove();
      }
      sendResponse({ enabled, status });
      return false;
    }
    if (message?.type === 'UPDATE_SETTINGS') {
      settings = {
        depth: Math.max(6, Math.min(18, Number(message.settings?.depth) || 12)),
        delay: Math.max(0, Math.min(5000, Number(message.settings?.delay) || 0))
      };
      sendResponse({ ok: true });
      return false;
    }
    return false;
  });

  chrome.storage.local.get(['settings'], data => {
    if (data.settings) settings = { ...settings, ...data.settings };
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.settings?.newValue) {
      settings = { ...settings, ...changes.settings.newValue };
    }
  });
  setStatus('Looking for a Chess.com computer/bot board…');
})();