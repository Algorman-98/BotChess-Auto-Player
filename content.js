(() => {
  'use strict';
  if (window.__botChessUniversalInstalled) return;
  window.__botChessUniversalInstalled = true;

  const isChessCom = location.hostname === 'www.chess.com';
  const isBotRoute = isChessCom && /^\/play\/(computer|bots)(\/|$)/i.test(location.pathname);
  const state = { enabled:false, latest:null, settings:{depth:12,delay:1200}, pending:false, active:null, lastFen:'', timer:null };

  const validFen = fen => typeof fen === 'string' && fen.trim().split(/\s+/).length >= 4;
  const setStatus = message => {
    let panel = document.getElementById('botchess-universal-panel');
    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'botchess-universal-panel';
      panel.style.cssText = 'position:fixed;z-index:2147483647;right:16px;bottom:16px;width:280px;padding:12px;border:1px solid #344054;border-radius:12px;background:#101820;color:#eef5f2;font:13px/1.45 system-ui;box-shadow:0 8px 30px #0008';
      panel.innerHTML = '<b style="display:block;margin-bottom:5px">♞ BotChess Universal</b><div id="botchess-universal-status">Coach ready</div><small style="color:#9fb0aa">Local Stockfish · coach mode</small>';
      document.documentElement.appendChild(panel);
    }
    const node = panel.querySelector('#botchess-universal-status');
    if (node) node.textContent = message;
  };
  const requestEngine = (fen, purpose) => {
    if (!validFen(fen)) { setStatus('Invalid FEN. Paste a complete chess position.'); return; }
    if (state.pending) { setStatus('Engine is already analysing.'); return; }
    const requestId = 'bcu-' + Date.now() + '-' + Math.random().toString(36).slice(2,7);
    state.pending = true;
    state.active = { requestId, purpose, fen:fen.trim() };
    setStatus('Stockfish is analysing this position…');
    chrome.runtime.sendMessage({type:'ENGINE_ANALYZE',requestId,fen:fen.trim(),depth:state.settings.depth})
      .then(result => { if (!result?.accepted && state.active?.requestId===requestId) {state.pending=false;state.active=null;setStatus(result?.error||'Engine unavailable. Run setup.bat.');} })
      .catch(error => {state.pending=false;state.active=null;setStatus('Engine error: '+error.message);});
  };

  window.addEventListener('message', event => {
    if (event.source!==window || event.data?.source!=='botchess-page-bridge' || event.data.type!=='POSITION') return;
    const fen=event.data.fen;
    if (!validFen(fen)) return;
    const changed=state.latest?.fen!==fen;
    state.latest={fen,orientation:event.data.orientation||'white'};
    if (changed && state.enabled && isBotRoute) scheduleBotMove();
    if (!state.enabled) setStatus(isBotRoute?'Chess.com bot board detected. Coach or auto-play is ready.':'Chess.com board detected. Coach mode is ready.');
  });

  function scheduleBotMove() {
    if (!state.enabled || !isBotRoute || !state.latest || state.pending || state.latest.fen===state.lastFen) return;
    const turn=state.latest.fen.split(/\s+/)[1];
    const ourTurn=(state.latest.orientation==='black'&&turn==='b')||(state.latest.orientation!=='black'&&turn==='w');
    if (!ourTurn) return;
    state.lastFen=state.latest.fen;
    requestEngine(state.latest.fen,'autoplay');
  }

  function squareCenter(square, orientation, board) {
    const rect=board.getBoundingClientRect(), file=square.charCodeAt(0)-97, rank=Number(square[1]);
    const col=orientation==='black'?7-file:file, row=orientation==='black'?rank-1:8-rank;
    return {x:rect.left+(col+.5)*rect.width/8,y:rect.top+(row+.5)*rect.height/8};
  }
  async function playUci(move, expectedFen) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)) throw new Error('Invalid engine move.');
    if (!state.latest || state.latest.fen!==expectedFen) throw new Error('Position changed; move cancelled.');
    const board=document.querySelector('wc-chess-board,chess-board');
    if (!board) throw new Error('Chess.com board not found.');
    const a=squareCenter(move.slice(0,2),state.latest.orientation,board), b=squareCenter(move.slice(2,4),state.latest.orientation,board);
    const from=document.elementFromPoint(a.x,a.y)||board, to=document.elementFromPoint(b.x,b.y)||board;
    const base={bubbles:true,cancelable:true,composed:true,view:window,pointerId:1,pointerType:'mouse',isPrimary:true,button:0,buttons:1};
    from.dispatchEvent(new PointerEvent('pointerdown',{...base,clientX:a.x,clientY:a.y}));
    from.dispatchEvent(new MouseEvent('mousedown',{...base,clientX:a.x,clientY:a.y}));
    await new Promise(r=>setTimeout(r,70));
    to.dispatchEvent(new PointerEvent('pointerup',{...base,clientX:b.x,clientY:b.y,buttons:0}));
    to.dispatchEvent(new MouseEvent('mouseup',{...base,clientX:b.x,clientY:b.y,buttons:0}));
    to.dispatchEvent(new MouseEvent('click',{...base,clientX:b.x,clientY:b.y,buttons:0}));
  }

  chrome.runtime.onMessage.addListener((message,_sender,sendResponse)=>{
    if (message?.type==='GET_STATUS') {
      sendResponse({allowed:true,isBotRoute,enabled:state.enabled,status:'Universal coach available. Auto-play is restricted to Chess.com computer/bot pages.',boardFound:!!document.querySelector('wc-chess-board,chess-board, cg-board, [data-board]')});
      return false;
    }
    if (message?.type==='SET_AUTOPLAY') {
      state.enabled=!!message.enabled && isBotRoute;
      state.lastFen='';
      if (!state.enabled) {if(state.timer)clearTimeout(state.timer);setStatus('Auto-play paused. Coach mode remains available.');}
      else {setStatus('Auto-play enabled for this Chess.com bot game.');scheduleBotMove();}
      sendResponse({enabled:state.enabled,status:state.enabled?'Auto-play enabled.':'Auto-play paused.'});
      return false;
    }
    if (message?.type==='UPDATE_SETTINGS') {
      state.settings={depth:Math.max(6,Math.min(18,Number(message.settings?.depth)||12)),delay:Math.max(0,Math.min(5000,Number(message.settings?.delay)||0))};
      sendResponse({ok:true});return false;
    }
    if (message?.type==='COACH_ANALYZE_FEN') {
      requestEngine(message.fen,'coach');
      sendResponse({ok:true});return false;
    }
    if (message?.type==='ENGINE_RESULT' && state.active?.requestId===message.requestId) {
      const job=state.active;state.active=null;state.pending=false;
      if(message.error||!message.move){setStatus(message.error||'No legal move found.');return false;}
      const score=message.scoreText?(' · '+message.scoreText):'';
      if(job.purpose==='coach') setStatus('Best move: '+message.move+score+'. FEN analysed locally.');
      else {
        setStatus('Best move: '+message.move+'. Playing against the bot…');
        state.timer=setTimeout(async()=>{try{if(state.enabled&&state.latest?.fen===job.fen)await playUci(message.move,job.fen);else throw new Error('Position changed; move cancelled.');}catch(e){setStatus(e.message);} },state.settings.delay);
      }
      return false;
    }
    return false;
  });

  chrome.storage.local.get(['settings'],data=>{if(data.settings)state.settings={...state.settings,...data.settings};});
  if(isBotRoute) setStatus('Chess.com bot page ready. Auto-play can be enabled here.');
  else setStatus('Universal coach ready. Paste a FEN in the extension popup to analyse any chess position.');
})();