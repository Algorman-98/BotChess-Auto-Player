'use strict';
let engine,readyPromise,activeJob=null,busy=false,lastScoreText='';
function ensureEngine(){
 if(engine)return readyPromise;
 readyPromise=new Promise((resolve,reject)=>{
  try{
   engine=new Worker(chrome.runtime.getURL('engine/stockfish-19-lite-single.js'));
   engine.addEventListener('message',event=>{
    const line=typeof event.data==='string'?event.data:String(event.data??'');
    if(line.includes('uciok')){engine.postMessage('setoption name Threads value 1');engine.postMessage('setoption name Hash value 32');engine.postMessage('isready');}
    else if(line.includes('readyok'))resolve();
    else if(line.startsWith('info ')&&line.includes(' score ')){
     const match=line.match(/score (cp|mate) (-?\d+)/);
     if(match)lastScoreText=match[1]==='mate'?'Mate in '+match[2]:(Number(match[2])/100).toFixed(2)+' pawns';
    }else if(line.startsWith('bestmove')){
     const move=line.split(/\s+/)[1]||'';
     if(activeJob){const job=activeJob;activeJob=null;busy=false;chrome.runtime.sendMessage({type:'ENGINE_RESULT',tabId:job.tabId,requestId:job.requestId,move,scoreText:lastScoreText,error:move==='(none)'||move==='0000'?'No legal move was returned.':undefined}).catch(()=>{});}
    }
   });
   engine.addEventListener('error',event=>{const error=event?.message||'Stockfish worker failed to load.';if(activeJob){const job=activeJob;activeJob=null;busy=false;chrome.runtime.sendMessage({type:'ENGINE_RESULT',tabId:job.tabId,requestId:job.requestId,error}).catch(()=>{});}reject(new Error(error));});
   engine.postMessage('uci');
  }catch(error){reject(error);}
 });
 return readyPromise;
}
chrome.runtime.onMessage.addListener((message,_sender,sendResponse)=>{
 if(message?.type!=='OFFSCREEN_ANALYZE')return false;
 (async()=>{try{if(busy)throw new Error('The engine is already thinking.');busy=true;await ensureEngine();activeJob={tabId:message.tabId,requestId:message.requestId};lastScoreText='';const depth=Math.max(6,Math.min(18,Number(message.depth)||12));engine.postMessage('position fen '+message.fen);engine.postMessage('go depth '+depth);sendResponse({started:true});}catch(error){busy=false;activeJob=null;chrome.runtime.sendMessage({type:'ENGINE_RESULT',tabId:message.tabId,requestId:message.requestId,error:String(error?.message||error)}).catch(()=>{});sendResponse({started:false,error:String(error?.message||error)});}})();return true;
});