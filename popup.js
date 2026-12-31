const $=id=>document.getElementById(id);
let activeTabId=null,pageAllowed=false,autoEnabled=false;
async function activeTab(){const [tab]=await chrome.tabs.query({active:true,currentWindow:true});return tab;}
function status(text,kind='neutral'){$('statusText').textContent=text;$('statusDot').className='dot '+kind;}
async function refresh(){
 try{
  const tab=await activeTab();activeTabId=tab?.id??null;
  const url=new URL(tab?.url||'https://invalid.local');
  const botRoute=url.hostname==='www.chess.com'&&/^\/play\/(computer|bots)(\/|$)/i.test(url.pathname);
  pageAllowed=botRoute;$('toggleButton').disabled=!botRoute;
  if(!botRoute){$('toggleButton').textContent='Auto-play unavailable on this page';status('Universal coach ready','good');$('detailText').textContent='Paste a FEN from this chess site to get a Stockfish recommendation.';return;}
  const info=await chrome.tabs.sendMessage(activeTabId,{type:'GET_STATUS'});
  autoEnabled=!!info.enabled;$('toggleButton').textContent=autoEnabled?'Pause auto-play':'Start auto-play';
  $('toggleButton').classList.toggle('running',autoEnabled);
  status('Chess.com bot page detected',autoEnabled?'good':'neutral');$('detailText').textContent='Coach mode and bot-only auto-play are available.';
 }catch(e){pageAllowed=false;$('toggleButton').disabled=true;status('Page script not ready','warn');$('detailText').textContent='Refresh the page after installing or updating the extension.';}
}
async function saveSettings(){
 const settings={depth:Number($('depthSelect').value),delay:Number($('delaySelect').value)};
 await chrome.storage.local.set({settings});
 if(activeTabId!==null)chrome.tabs.sendMessage(activeTabId,{type:'UPDATE_SETTINGS',settings}).catch(()=>{});
}
$('depthSelect').addEventListener('change',saveSettings);$('delaySelect').addEventListener('change',saveSettings);
chrome.storage.local.get(['settings'],({settings})=>{if(!settings)return;if($('depthSelect').querySelector('option[value="'+settings.depth+'"]'))$('depthSelect').value=settings.depth;if($('delaySelect').querySelector('option[value="'+settings.delay+'"]'))$('delaySelect').value=settings.delay;});
$('analyzeButton').addEventListener('click',async()=>{
 const fen=$('fenInput').value.trim();
 if(!fen){status('Paste a FEN first','warn');return;}
 if(!activeTabId){status('No active tab','bad');return;}
 try{await chrome.tabs.sendMessage(activeTabId,{type:'COACH_ANALYZE_FEN',fen});status('Analysis started','good');$('detailText').textContent='The result will appear in a small panel on the webpage.';}
 catch(e){status('Could not start analysis','bad');$('detailText').textContent='Refresh this page and try again. '+e.message;}
});
$('toggleButton').addEventListener('click',async()=>{
 if(!pageAllowed||activeTabId===null)return;
 try{const result=await chrome.tabs.sendMessage(activeTabId,{type:'SET_AUTOPLAY',enabled:!autoEnabled});autoEnabled=!!result.enabled;await refresh();}
 catch(e){status('Could not toggle auto-play','bad');$('detailText').textContent=e.message;}
});
refresh();