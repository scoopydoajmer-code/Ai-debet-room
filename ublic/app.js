const $=id=>document.getElementById(id);
const messages=$("messages"), statusEl=$("status"), start=$("start");
function addMessage(turn){
  if(messages.querySelector(".empty")) messages.innerHTML="";
  const card=document.createElement("article");card.className=`message ${turn.speaker}`;
  const meta=document.createElement("div");meta.className="meta";
  const name=turn.speaker==="chatgpt"?"CHATGPT":"GEMINI";
  meta.innerHTML=`<span>${name}</span><span>TURN ${turn.round}</span>`;
  const body=document.createElement("div");body.className="body";body.textContent=turn.text;
  card.append(meta,body);messages.append(card);
  $("count").textContent=`${messages.querySelectorAll(".message").length} turns`;
}
async function checkStatus(){
  try{
    const r=await fetch("/api/status");const s=await r.json();
    const missing=[];if(!s.openaiConfigured)missing.push("OpenAI");if(!s.geminiConfigured)missing.push("Gemini");
    statusEl.textContent=missing.length?`Missing API key: ${missing.join(" and ")}. Add it to your .env file, then restart.`:`Connected configuration · ${s.openaiModel} ↔ ${s.geminiModel}`;
    if(missing.length)statusEl.classList.add("error");
  }catch{statusEl.textContent="Server connection unavailable.";statusEl.classList.add("error")}
}
start.addEventListener("click",async()=>{
  const topic=$("topic").value.trim();if(!topic){statusEl.textContent="Please enter a topic.";statusEl.classList.add("error");return}
  start.disabled=true;start.textContent="Debate running…";messages.innerHTML='<div class="empty">The AIs are exchanging arguments. Please wait…</div>';$("count").textContent="0 turns";
  statusEl.classList.remove("error");statusEl.textContent="Calling the models in sequence…";
  try{
    const r=await fetch("/api/debate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({topic,rounds:Number($("rounds").value),first:$("first").value})});
    const data=await r.json();if(!r.ok)throw new Error(data.error||"Debate failed.");
    messages.innerHTML="";for(const turn of data.turns)addMessage(turn);
    statusEl.textContent="Debate complete.";
  }catch(e){messages.innerHTML='<div class="empty">Debate stopped. Check the error below.</div>';statusEl.textContent=e.message;statusEl.classList.add("error")}
  finally{start.disabled=false;start.innerHTML='Start debate <span>→</span>'}
});
checkStatus();
