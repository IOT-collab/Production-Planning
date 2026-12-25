// Enquiry countdowns use the saved server deadline.
let clockBase=Date.now(),clockMono=performance.now()
async function syncEnquiryClock(){
 if(window.demoMode)return
 try{
  const start=performance.now(),res=await fetch('/api/time')
  if(!res.ok)return
  const data=await res.json(),end=performance.now(),stamp=Date.parse(data.now)
  if(Number.isFinite(stamp)){clockBase=stamp+(end-start)/2;clockMono=end;tickEnquiries()}
 }catch{}
}
function tickEnquiries(){
 const current=clockBase+performance.now()-clockMono
 document.querySelectorAll('[data-enquiry-deadline]').forEach(el=>{
  const deadline=Date.parse(el.dataset.enquiryDeadline)
  if(!Number.isFinite(deadline)){el.textContent='No timer';return}
  const diff=deadline-current,seconds=Math.ceil(Math.abs(diff)/1000)
  const days=Math.floor(seconds/86400),hours=Math.floor(seconds%86400/3600)
  const minutes=Math.floor(seconds%3600/60),secs=seconds%60
  const pad=n=>String(n).padStart(2,'0')
  el.textContent=(diff>0?'Time left · ':'Overdue · ')+(days?days+'d ':'')+pad(hours)+'h '+pad(minutes)+'m '+pad(secs)+'s'
  el.style.color=diff>0?'':'#b45309'
 })
}
function timerSpan(o){
 return o.enquiryDeadline?'<strong data-enquiry-deadline="'+esc(o.enquiryDeadline)+'">Loading timer…</strong>':'<span>Not set</span>'
}
function orderClassField(){
 return '<label>Order classification<select required id=orderClass name=orderClass><option value="">Select</option><option>Standard</option><option>Non-standard</option></select></label>'
}
function enquiryTiming(o){
 if(o.orderClass&&o.enquiryDeadline)return '<div class="box pad"><h2>Enquiry timer</h2><p>'+esc(o.orderClass)+' · '+timerSpan(o)+'</p><small>Deadline: '+esc(new Date(o.enquiryDeadline).toLocaleString())+'</small></div>'
 return '<div class="box pad"><h2>Enquiry timer</h2><p>No classification set for this enquiry.</p><form id=classifyForm><div class=grid>'+orderClassField()+processDateField()+'</div><p id=classifyError role=alert></p><button class=primary>Start timer</button></form></div>'
}
function enquiryList(){
 page=0
 clearLinks()
 $('view').innerHTML='<div class=row><button onclick="go(0)">+ New enquiry</button><button onclick="go(1)">Incoming Orders</button></div><h1>Enquiries</h1>'+
 '<div style="overflow:auto"><table><thead><tr><th>Client</th><th>Classification</th><th>Time left</th><th>Status</th><th></th></tr></thead><tbody>'+
 projects.map((o,i)=>'<tr><td>'+esc(o.customer)+'</td><td>'+esc(o.orderClass||'Not set')+'</td><td>'+timerSpan(o)+'</td><td>'+esc(stages[o.step]||'—')+'</td><td><button onclick="openProject('+i+')">Open</button></td></tr>').join('')+
 '</tbody></table></div>'+(projects.length?'':'<p>No enquiries yet.</p>')
 tickEnquiries()
}
function bindEnquiryTimer(){
 tickEnquiries()
 if($('orderClass')&&!p.step){
  $('orderClass').onchange=e=>{
   $('timerPreview').textContent=e.target.value==='Standard'?'Timer starts on creation · 1 hour':e.target.value==='Non-standard'?'Timer starts on creation · 3 days':''
  }
 }
 if($('classifyForm'))$('classifyForm').onsubmit=async e=>{
  e.preventDefault()
  const fd=new FormData(e.target);fd.set('id',p.id)
  e.submitter.disabled=true
  try{
   if(window.demoMode){
    p.orderClass=fd.get('orderClass')
    p.enquiryDeadline=new Date(Date.now()+(p.orderClass==='Standard'?1:72)*3600000).toISOString()
    render()
   }else{
    const res=await fetch('/api/enquiry-classification',{method:'POST',headers:{'X-Vertex':'1'},body:fd})
    const data=await res.json()
    if(!res.ok)throw Error(data.error||'Cannot start timer')
    await refresh(data.id)
   }
  }catch(err){if($('classifyError'))$('classifyError').textContent=err.message}
  finally{e.submitter.disabled=false}
 }
}
setInterval(tickEnquiries,1000)
setInterval(syncEnquiryClock,60000)
syncEnquiryClock()
