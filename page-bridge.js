(() => {
  'use strict';
  if (window.__botChessBridgeInstalled) return;
  window.__botChessBridgeInstalled = true;

  const getBoard = () => document.querySelector('wc-chess-board, chess-board');
  const getFen = () => {
    try {
      const board = getBoard();
      const game = board?.game;
      if (game && typeof game.getFEN === 'function') {
        const fen = game.getFEN();
        if (typeof fen === 'string' && fen.trim().split(/\s+/).length >= 4) return fen.trim();
      }
      if (board?.controller && typeof board.controller.getFEN === 'function') {
        const fen = board.controller.getFEN();
        if (typeof fen === 'string' && fen.trim().split(/\s+/).length >= 4) return fen.trim();
      }
    } catch (_) {}
    return null;
  };
  const getOrientation = board => {
    if (!board) return null;
    const nodes = [board, board.parentElement, board.parentElement?.parentElement];
    for (const node of nodes) {
      if (!node) continue;
      if (node.classList?.contains('flipped') || node.getAttribute?.('orientation') === 'black') return 'black';
      if (node.getAttribute?.('orientation') === 'white') return 'white';
    }
    try {
      const game = board.game;
      if (typeof game?.getOrientation === 'function') {
        const value = game.getOrientation();
        if (value === 'black' || value === 'white') return value;
      }
    } catch (_) {}
    return 'white';
  };

  let last = '';
  const publish = () => {
    const board = getBoard();
    const fen = getFen();
    if (!board || !fen) return;
    const orientation = getOrientation(board);
    const key = `${fen}|${orientation}`;
    if (key === last) return;
    last = key;
    window.postMessage({
      source: 'botchess-page-bridge',
      type: 'POSITION',
      fen,
      orientation,
      boardFound: true,
      timestamp: Date.now()
    }, '*');
  };

  publish();
  window.setInterval(publish, 350);
  const observer = new MutationObserver(() => publish());
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
})();