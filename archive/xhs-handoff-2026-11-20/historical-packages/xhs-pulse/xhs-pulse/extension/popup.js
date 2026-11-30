const el=id=>document.getElementById(id);
el('capture').addEventListener('click',async()=>{
 el('capture').disabled=true;
 try{
  if(!el('permitted').checked)throw Error('Confirm that capture is permitted for your use');
  const query=el('query').value.trim(),operator=el('operator').value.trim(),account_label=el('account').value.trim(),sort=el('sort').value.trim()||'unknown';
  if(!query||!operator||!account_label)throw Error('Fill in query, operator label, and account label');
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  await chrome.scripting.executeScript({target:{tabId:tab.id},files:['capture.js']});
  const results=await chrome.scripting.executeScript({target:{tabId:tab.id},func:mode=>pulseCapture(mode),args:[el('mode').value]});
  const batch=results[0]?.result;if(!batch?.records?.length)throw Error('Capture returned no usable records');
  for(const r of batch.records)r.query=query;
  batch.coverage={at:batch.captured_at,query,operator,account_label,sort,status:'partial',visible_results:batch.records.length,notes:'Visible text export only; user must log full sweep completion separately. '+(batch.truncated?'100 record export cap reached.':'')};
  const blob=new Blob([JSON.stringify(batch,null,2)],{type:'application/json'});const u=URL.createObjectURL(blob);
  try{const id=await chrome.downloads.download({url:u,filename:'xhs-pulse-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json',saveAs:true});el('result').textContent='Export requested for '+batch.records.length+' notes. Check browser download completion. Move the completed JSON to the PULSE inbox; no backend ingestion or alert sending has occurred.';}finally{setTimeout(()=>URL.revokeObjectURL(u),60000);}
 }catch(e){el('result').textContent='STOPPED: '+e.message;}finally{el('capture').disabled=false;}
});
