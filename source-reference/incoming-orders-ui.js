// Inserted into the embedded project workflow in index.html.
const incomingOptions={
 orderStatus:['Pending','In progress','On hold','Completed','Cancelled'],
 orderType:['New order','Repeat order','Service order','Other'],
 priority:['Low','Medium','High','Urgent']
}
let incomingRows=[],demoIncoming=[]
async function incomingOrders(){
 $('view').innerHTML='<div class=row><button onclick="go(0)">← Enquiry</button><button class=primary onclick="editIncoming()">+ Add incoming order</button></div><h1>Incoming Orders</h1><div id=incomingEdit></div><div id=incomingList>Loading…</div>'
 try{
  if(window.demoMode)incomingRows=demoIncoming
  else{
   const res=await fetch('/api/incoming-orders')
   if(!res.ok)throw Error('Cannot load incoming orders.')
   incomingRows=await res.json()
  }
  if($('incomingList'))drawIncoming()
 }catch(err){if($('incomingList'))$('incomingList').textContent=err.message}
}
function drawIncoming(){
 $('incomingList').innerHTML='<div style="overflow:auto"><table><thead><tr><th>Serial no.</th><th>Costing person name</th><th>Order status</th><th>Order type</th><th>Priority</th></tr></thead><tbody>'+
 incomingRows.map(r=>'<tr><td><button type=button title="Edit incoming order" onclick="editIncoming('+Number(r.serialNo)+')">'+esc(r.serialNo)+'</button>'+(r.processDate?'<small>Updated · '+esc(r.processDate)+'</small>':'')+'</td>'+
 [r.costingPerson,r.orderStatus,r.orderType,r.priority].map(v=>'<td>'+esc(v||'—')+'</td>').join('')+'</tr>').join('')+
 '</tbody></table></div>'+(incomingRows.length?'':'<p>No incoming orders yet.</p>')
}
function openLinkedIncoming(i){
 p=projects[i];page=1
 $('view').innerHTML='<div class=row><button onclick="enquiryList()">← Enquiries</button></div><h1>Incoming Orders · '+esc(p.customer)+'</h1>'+
 (p.enquiryDeadline?'<p>'+timerSpan(p)+'</p>':'')+'<div id=incomingEdit></div>'
 tickEnquiries()
 if(!p.incoming){
  $('incomingEdit').textContent='Incoming order unavailable. Refresh the page.'
  return
 }
 editIncoming(p.incoming.serialNo,true)
}
function editIncoming(serial,linked=false){
 const row=linked?p.incoming:incomingRows.find(r=>r.serialNo===serial)||{}
 const select=(key,label)=>'<label>'+label+'<select required name="'+key+'"><option value="">Select</option>'+
 incomingOptions[key].map(v=>'<option '+(v===row[key]?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>'
 $('incomingEdit').innerHTML='<div class="box pad"><h2>'+(serial?'Edit incoming order · '+serial:'Add incoming order')+'</h2>'+
 '<form id=incomingForm><div class=grid><label>Costing person name<input required maxlength=150 name=costingPerson value="'+esc(row.costingPerson||'')+'"></label>'+
 select('orderStatus','Order status')+select('orderType','Order type')+select('priority','Priority')+processDateField(row.processDate)+'</div>'+
 '<p id=incomingError role=alert></p><div class=row><button class=primary>'+(linked?'Save &amp; continue to Proposal':'Save')+'</button>'+
 (linked?'':'<button type=button onclick="$(\'incomingEdit\').innerHTML=\'\'">Cancel</button>')+'</div></form></div>'
 $('incomingForm').onsubmit=async e=>{
  e.preventDefault()
  const fd=new FormData(e.target)
  if(serial)fd.set('serialNo',String(serial))
  e.submitter.disabled=true
  try{
   if(window.demoMode){
    const record=Object.fromEntries(fd)
    record.serialNo=serial||demoIncoming.length+1
    record.readyForProposal=1
    if(linked)p.incoming=record
    demoIncoming=demoIncoming.filter(r=>r.serialNo!==record.serialNo).concat(record).sort((a,b)=>a.serialNo-b.serialNo)
   }else{
    const res=await fetch('/api/incoming-orders',{method:'POST',headers:{'X-Vertex':'1'},body:fd})
    const data=await res.json()
    if(!res.ok)throw Error(data.error||'Cannot save incoming order.')
   }
   if(linked){
    page=0
    if(window.demoMode){
     const i=projects.indexOf(p);openProject(i)
    }else await refresh(p.id)
    return
   }
   if($('incomingList'))await incomingOrders()
  }catch(err){if($('incomingError'))$('incomingError').textContent=err.message}
  finally{e.submitter.disabled=false}
 }
}
