function todayLocal(){
 const d=new Date(),pad=n=>String(n).padStart(2,'0')
 return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())
}
function processDateField(value=''){
 return '<label>Process date<input type=date name=processDate required value="'+esc(value||todayLocal())+'"></label>'
}
function stepDateMarkup(o,step){
 const event=(o?.events||[]).slice().reverse().find(e=>e.fromStep===step&&e.decision!=='Order classification set')
 return event?.processDate?'<small>Updated · '+esc(event.processDate)+'</small>':''
}
function incomingDateMarkup(o){
 return o?.incoming?.processDate?'<small>Updated · '+esc(o.incoming.processDate)+'</small>':''
}
