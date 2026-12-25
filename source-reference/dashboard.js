const sample={preview:true,name:'Vertex',role:'ERP',today:new Date().toISOString().slice(0,10),orders:[],reviews:[],packets:[],pending:[],users:[]};sample.until=Date.now()+86400000;
let s,tab=location.hash==='#inventory'?'Inventory':location.hash==='#teams'?'Team inbox':location.hash==='#review'?'Design & BOM':location.hash==='#neworders'?'New orders':location.hash==='#enquiries'?'Enquiries':location.hash==='#orders'?'Sales orders':'Dashboard',filter='',timer,token=''
const $=id=>document.getElementById(id),esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const tag=(x,c='')=>'<em class="'+c+'">'+esc(x)+'</em>',btn=(label,fn,c='')=>'<button type=button class="'+c+'" onclick="'+fn+'">'+esc(label)+'</button>',options=(list,v)=>list.map(x=>'<option '+(x===v?'selected':'')+'>'+esc(x)+'</option>').join('')
const field=(title,name,v='',type='text',required=true)=>'<label>'+title+'<input name="'+name+'" value="'+esc(v)+'" type='+type+' maxlength=160 '+(required?'required':'')+(type==='number'?' min=0':'')+'></label>'
const stage=o=>o.step===12?'Dispatched':s.roles[o.step+2],admin=()=>s.admin,stores=()=>s.role==='Inventory',worker=()=>!admin()&&!stores()&&!['View only','MD approval'].includes(s.role)
function greet(){let h=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',hourCycle:'h23'}).format(new Date()));document.querySelectorAll('.hello').forEach(el=>el.textContent=(h<12?'Good Morning':h<17?'Good Afternoon':'Good Evening')+' from Vertex!')}
setInterval(greet,15000)
function show(title,body){$('pop').innerHTML='<div class=row><h2>'+esc(title)+'</h2>'+btn('✕',"$('pop').close()")+'</div>'+body;if(!$('pop').open)$('pop').showModal();$('pop').scrollTop=0}
function form(id,body,label){return '<form id="'+id+'">'+body+'<button class=primary>'+esc(label)+'</button></form>'}
function bind(id,fn){$(id).onsubmit=async e=>{e.preventDefault();let a=Object.fromEntries(new FormData(e.target));if(a.qty!=null)a.qty=Number(a.qty);try{await fn(a)}catch(err){alert(err.message)}}}
async function api(a){return sample;
const r=await fetch('/api',{headers:{authorization:token,'Content-Type':'application/json'},method:a?'POST':'GET',body:a?JSON.stringify({version:s?.version,...a}):undefined})
const d=await r.json()
if(d.login){login(d.setup);return}
if(d.error)throw Error(d.error)
return d}
async function load(a,cb){try{const d=await api(a);if(!d)return;s=d;$('pop').close();render();if(cb)cb()}catch(e){alert(e.message)}}
function login(setup){
clearTimeout(timer);token='';sessionStorage.removeItem('vpSession');s=null;tab='';filter='';$('pop').close();$('pop').innerHTML=''
$('app').innerHTML='<div id=login><div class=brand></div><div class=hello></div><h1>'+(setup?'Set up administrator':'Sign in')+'</h1>'+form('entry',field('Username','name',setup?'admin':'')+field('Password (8–128 characters)','password','','password')+(setup?field('Confirm password','confirm','','password'):''),setup?'Create administrator':'Sign in')+'</div>'
greet();$('entry').elements.namedItem('name').readOnly=setup
bind('entry',async a=>{if(setup&&a.password!==a.confirm)throw Error('Passwords do not match');const d=await api({...a,action:'Login',setup});token=sessionStorage.vpSession=d.token;await load()})}
async function logout(){return;try{await api({action:'Logout'})}finally{login(false)}}
function go(t,f=''){window.selectedOrder='';tab=t;filter=f;render()}
const row=(cells,fn='')=>'<tr '+(fn?'onclick="'+fn+'"':'')+'>'+cells.map(x=>'<td>'+x+'</td>').join('')+'</tr>'
function table(headers,rows){return '<div style="overflow:auto"><table><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr>'+rows.filter(Boolean).join('')+'</table>'+(!rows.some(Boolean)?'<div class=pad>No matching records</div>':'')+'</div>'}
function inventoryList(){
 let items=[],offset=0
 const size=100, search=$('search'),grid=$('grid')
 $('title').textContent='Inventory stock list'
 function paint(){
 const key=search.value.trim().toLowerCase()
 const rows=key?items.filter(o=>Object.values(o).some(v=>String(v??'').toLowerCase().includes(key))):items
 const end=Math.min(offset+size,rows.length)
 const labels=['S No','Name','Code','HSN Code','Unit Name','Stock Qty']
 const body=rows.slice(offset,end).map(o=>{
 const values=[o.serialNo,o.itemName,o.itemCode,o.hsnCode??'',o.unitName,o.quantity??'\u2014']
 return '<tr>'+values.map((v,i)=>'<td data-label="'+labels[i]+'">'+esc(v)+'</td>').join('')+'</tr>'
 }).join('')
 const list='<div class="inventory-stock-list"><table class="inventory-stock-table"><colgroup>'+labels.map(()=>'<col>').join('')+'</colgroup><thead><tr>'+labels.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table>'+(!body?'<div class="pad">No matching records</div>':'')+'</div>'
 grid.innerHTML='<div class="row pad"><b>'+ (rows.length?offset+1:0)+'–'+end+' of '+rows.length+'</b><button id=earlier>←</button><button id=later>→</button></div>'+
 list
 $('earlier').disabled=!offset
 $('later').disabled=end>=rows.length
 $('earlier').onclick=()=>{offset-=size;paint()}
 $('later').onclick=()=>{offset+=size;paint()}
 }
 search.oninput=()=>{offset=0;paint()}
 fetch('/api/inventory').then(async r=>{
 if(!r.ok)throw Error()
 items=await r.json()
 if(grid.isConnected)paint()
 }).catch(()=>grid.textContent='Unable to load inventory')
}

const demoBoard=false;const localBoard=false
const boardPages=['Dashboard','Enquiries','Orders','Proposal','Design & BOM','Review & approval','Finance','Team inbox','Schedule','Capacity','Materials & POs','Production','Inventory','Dispatch','Activity']
const phases=['Enquiry','Proposal','Plant Head review','MD Sir review',null,'Client remarks','Design creation','Finance','Client diagram review','Design revision','Electrical design','Mechanical design',...['Fabrication','Powder coating','Busbar','Assembly','Wiring','Testing / FAT','Packing & dispatch'],'Dispatched']
const boardDate=n=>new Date(Date.now()+19800000+n*86400000).toISOString().slice(0,10)
const money=v=>Number(v).toLocaleString('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0})
const daysLeft=d=>d?Math.round((Date.parse(d)-Date.parse(boardDate(0)))/86400000):Infinity
const stamp=d=>new Date(d).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'})
const boardCSS=`
#board{font-size:14px;color:#192e3c;padding-top:20px}
#board *{box-sizing:border-box}
#board h2,#board h3{margin:0;font-family:var(--display);letter-spacing:.01em}
#board h2{font-size:29px} #board h3{font-size:19px}
#board .flex{display:flex;gap:9px;align-items:center;flex-wrap:wrap}
#board .between{justify-content:space-between}
#board button,#board input,#board select{font:inherit;font-size:13px;border:1px solid #d4dee5;border-radius:4px;background:white;color:inherit;padding:8px 11px;cursor:pointer}
#board button:hover,#board button.selected{border-color:#b8692e;background:#fff4e9}
#board button.primary{background:#a9531b;color:white;border:1px solid #a9531b}
#board .tiles{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;margin:15px 0}
#board .tiles button{text-align:left;padding:13px 15px;border-top:3px solid var(--ink)}
#board .tiles b{display:block;font:700 32px var(--display);color:var(--ink);line-height:1.2}
#board small{font-size:12px;display:block;color:#637484;margin:3px 0}
#board .charts{display:grid;grid-template-columns:1.08fr 1.25fr 1fr;gap:12px}
#board article{background:white;border:1px solid #d5dfe5;border-radius:6px;min-width:0;padding:16px;overflow:auto}
#board .bars{display:grid;grid-template-columns:1fr;gap:5px;margin-top:10px}
#board .meterBtn{display:grid;align-items:center;grid-template-columns:115px 1fr 28px;width:100%;text-align:left;padding:3px;border:0;gap:6px;font-size:12px}
#board .rail{height:9px;background:#edf1f4;border-radius:3px;overflow:hidden}
#board .rail i{display:block;height:100%;border-radius:3px}
#board .ring{width:116px;height:116px;border-radius:50%;display:grid;place-items:center;flex-shrink:0}
#board .ring span{display:grid;place-items:center;background:white;border-radius:50%;width:82%;height:82%;font-size:26px;font-weight:700;align-content:center}
#board .legend{flex:1;min-width:117px}
#board .legend button{width:100%;border:0;display:flex;align-items:center;gap:7px;padding:6px 2px;font-size:12px}
#board .legend b{margin-left:auto}
#board .dot{width:9px;height:9px;border-radius:50%;display:inline-block}
#board .timeline{display:flex;gap:5px;align-items:end;margin:12px 0 6px;height:154px}
#board .timeline button{flex:1;min-width:22px;padding:2px;border:0;font-size:11px}
#board .timeline i{display:block;margin:5px auto;background:#287a80;width:75%;border-radius:3px 3px 0 0}
#board .timeline small{font-size:11px}
#board .sheet{margin-top:14px;padding:0}
#board .sheet>div:first-child{padding:14px 16px}
#board table{font-size:13px;white-space:nowrap}
#board th{color:#4b6073;background:#f2f6f8}
#board td,#board th{padding:10px 12px;border-bottom:1px solid #e7ecef}
#board tbody tr:hover{background:#f9f4ee}
#board .pill{background:#e5edf7;color:#285a89;border-radius:4px;padding:4px 7px;font-weight:600;font-size:12px}
#board .red{background:#fbe6e2;color:#ab3630}
#board .green{background:#def3ea;color:#167057}
#board .orange{background:#fff0d7;color:#945f18}
#board .strip{margin-top:12px}
#board .strip button{font-size:12px;padding:6px 9px}
#board a{color:#206281} #board a:hover{text-decoration:underline}
#board .demo{background:#fff0d7;color:#924e12;padding:4px 9px;border-radius:4px;font-size:12px}
#board .entry{display:grid;grid-template-columns:110px 1fr auto;gap:15px;align-items:center;border-top:1px solid #e6ecef;padding:10px 0}
#board .hint{font-size:12px;color:#617283;margin:8px 0}
#board input,#board select{width:auto}#board #findOrder{width:185px}
#board button{scroll-margin-top:160px}#board article{scroll-margin-top:160px}
#board .entry{margin:0 14px}
#board .alerts{margin-top:12px;display:grid;grid-template-columns:1.2fr 1fr;gap:12px}
#board .alerts article{padding:12px 15px}
@media(max-width:980px){#board .tiles{grid-template-columns:repeat(3,1fr)}#board .charts{grid-template-columns:1fr 1fr}#board .charts article:last-child{grid-column:1/-1}}
@media(max-width:700px){#board .alerts{grid-template-columns:1fr}#board .tiles{grid-template-columns:repeat(2,1fr)}#board .charts{grid-template-columns:1fr}#board .entry{grid-template-columns:1fr}}
`
async function board(view,prior={}){
 const main=document.querySelector('main.plannerWrap')
 main.innerHTML='<style>'+boardCSS+'</style><div id=board>Loading orders…</div>'
 const root=$('board')
 const get=async url=>{const r=await fetch(url);if(!r.ok)throw Error('Unable to load '+url);return r.json()}
 try{
 let [list,stock,supplyOrders]=await Promise.all([get('/api/projects'),get('/api/inventory'),get('/api/supply')])
 if(!root.isConnected)return
 const inventory=new Map(stock.flatMap(v=>[v.itemCode,v.itemName.trim().toLowerCase()].map(k=>[k,v])))
 const match=item=>inventory.get(item.trim().toLowerCase())
 const stage=o=>o.step===12?12+(o.plan.station||0):o.step
 const done=o=>stage(o)===19,late=o=>!done(o)&&daysLeft(o.plan.due)<0
 const dueSoon=o=>!done(o)&&daysLeft(o.plan.due)>=0&&daysLeft(o.plan.due)<=7
 const name=o=>o.plan.po||o.job||o.id.slice(0,11)
 const dateStr=d=>d?new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'2-digit',timeZone:'UTC'}):'—'
 const work=list.map((o,i)=>({...o,i}))
 const pick=(o,key='open',label=name(o))=>'<button data-'+key+'="'+o.i+'">'+esc(label)+'</button>'
 const filters={'Proposal':o=>o.step===1,'Design & BOM':o=>[1,6,9,10,11].includes(o.step),'Review & approval':o=>[2,3,5,8].includes(o.step),'Finance':o=>o.step===7,'Production':o=>o.step===12&&!done(o),'Dispatch':o=>stage(o)>=18,'Schedule':o=>!done(o),'Capacity':o=>!done(o),'Materials & POs':()=>true}
 let {current='All',period='any',sort='due',query=''}=prior
 const choices={'All':()=>true,'Open':o=>!done(o),'Overdue':late,'Due in 7 days':dueSoon,'Review':filters['Review & approval'],'In production':filters.Production,'Closed':done,'Awaiting PO':o=>!o.plan.po,'BOM':o=>!!o.files[5],'Orders with PO':o=>!!o.plan.po}
 phases.forEach((p,i)=>{if(p)choices[p]=o=>stage(o)===i})
 const gaps=new Map(),balances=new Map(),shortages=new Set(),unknown=new Set()
 for(const o of work.filter(o=>!done(o)).sort((a,b)=>daysLeft(a.plan.due)-daysLeft(b.plan.due))){
 for(const m of o.bom){
 const v=match(m.item)
 if(v?.quantity==null){unknown.add(o.id);continue}
 const left=(balances.get(v.itemCode)??v.quantity)-m.qty
 balances.set(v.itemCode,left)
 if(left<0){shortages.add(o.id);gaps.set(m,Math.min(m.qty,-left))}
 }}
 choices['Material shortage']=o=>shortages.has(o.id)
 choices['Check stock']=o=>unknown.has(o.id)
 const heading=view==='Dashboard'?'Order overview':view
 root.innerHTML='<div class="flex between"><div><div class=flex><h2>'+heading+'</h2>'+(demoBoard?'<span class=demo>Sample workspace</span>':'')+'</div><small id=clock></small></div><div class=flex>'+(localBoard?'<a href="http://127.0.0.1:'+(demoBoard?'8920':'8921')+'/">'+(demoBoard?'Live workspace':'Sample workspace')+'</a>':'')+'<input id=findOrder placeholder="Search PO, client, job, item…" aria-label="Search orders"><select id=period aria-label="Time period"><option value=any>All dates</option><option value=week>Due this week</option><option value=month>Due this month</option><option value=po>PO in last 30 days</option><option value=updated>Updated today</option></select><button id=sync>Refresh</button><button class=primary data-page="Enquiries">+ Enquiry</button></div></div><div id=results></div>'
 const clock=()=>{$('clock').textContent=stamp(Date.now())+' IST · '+work.length+' projects · '+stock.length.toLocaleString('en-IN')+' inventory items'}
 clock()
 const ticker=setInterval(async()=>{
 if(!root.isConnected)return clearInterval(ticker)
 clock()
 if(document.hidden||$('pop').open||document.activeElement?.matches('input,select,textarea'))return
 try{
 const next=await get('/api/projects')
 if(root.isConnected&&next.map(o=>o.id+o.versionNo).join()!==work.map(o=>o.id+o.versionNo).join()){
 clearInterval(ticker);board(view,{period,query,current,sort})
 }
 }catch{if(root.isConnected)$('clock').textContent='Update unavailable · Refresh to retry'}
 },30000)
 $('period').value=period;$('findOrder').value=query
 $('sync').onclick=()=>go(view)
 $('period').onchange=e=>{period=e.target.value;current='All';paint()}
 $('findOrder').oninput=e=>{query=e.target.value.toLowerCase().trim();paint()}
 const type=(k,c)=>'<span class="pill '+c+'">'+esc(k)+'</span>'
 function deadline(o){
 const d=daysLeft(o.plan.due)
 return done(o)?type('Dispatched','green'):!isFinite(d)?type('Set date',''):type(d===0?'Today':d<0?-d+'d late':d+'d left',d<0?'red':d<=3?'orange':'green')
 }
 const rail=(pc,color)=>'<div class=rail><i style="width:'+Math.min(pc,100)+'%;background:'+color+'"></i></div>'
 const button=(key,html,cls='')=>'<button class="'+cls+(current===key?' selected':'')+'" data-filter="'+esc(key)+'">'+html+'</button>'
 const chartColors=['#3576ad','#ac7346','#238679','#806aa3','#d59a37','#57788f','#345061']
 function paint(){
 const today=boardDate(0),weekday=(new Date(today).getUTCDay()+6)%7
 const base=work.filter(filters[view]||choices.All).filter(o=>{
 const p=o.plan,d=daysLeft(p.due)
 return (!query||[o.customer,o.panel,o.id,o.job,o.source,p.team,p.po,phases[stage(o)],...o.bom.map(m=>m.item)].join(' ').toLowerCase().includes(query))&&
 (period==='any'||period==='week'&&d>=-weekday&&d<7-weekday||period==='month'&&p.due?.slice(0,7)===today.slice(0,7)||period==='po'&&daysLeft(p.poDate)<=0&&daysLeft(p.poDate)>-30||period==='updated'&&new Date(Date.parse(o.updated)+19800000).toISOString().slice(0,10)===today)
 })
 const count=k=>base.filter(choices[k]).length
 const rows=base.filter(choices[current]||choices.All).sort((a,b)=>sort==='due'?(daysLeft(a.plan.due)-daysLeft(b.plan.due)||b.updated.localeCompare(a.updated)):sort==='po'?(b.plan.poDate||'').localeCompare(a.plan.poDate||''):b.updated.localeCompare(a.updated))
 let html=''
 if(view==='Dashboard'){
 const groups=[['Proposal',[1]],['Approvals',[2,3,4,5,8]],['Design & BOM',[6,9,10,11]],['Finance',[7]],['Production',[12,13,14,15,16,17,18]],['Dispatched',[19]]]
 let pc=0,segments=[],legend=''
 groups.forEach(([label,ids],i)=>{
 const key='group '+label;choices[key]=o=>ids.includes(stage(o))
 const n=count(key),end=pc+n*100/(base.length||1)
 segments.push(chartColors[i]+' '+pc+'% '+end+'%');pc=end
 legend+=button(key,'<span class=dot style="background:'+chartColors[i]+'"></span>'+label+'<b>'+n+'</b>')
 })
 html+='<div class=tiles>'+[['Open','#275a87'],['Overdue','#b14336'],['Due in 7 days','#ae6c1c'],['Review','#7660a3'],['In production','#177565'],['Closed','#465d70']].map(([k,c])=>'<button style="--ink:'+c+'" data-filter="'+k+'" class="'+(current===k?'selected':'')+'">'+k+'<b>'+count(k)+'</b></button>').join('')+'</div>'
 html+='<div class=charts><article><h3>Order mix</h3><div class=hint>By current stage</div><div class=flex><div class=ring style="background:'+(base.length?'conic-gradient('+segments.join(',')+')':'#edf1f4')+'"><span>'+base.length+'<small>Projects</small></span></div><div class=legend>'+legend+'</div></div></article>'
 const next=Array.from({length:8},(_,i)=>{const d=boardDate(i);choices[d]=o=>!done(o)&&o.plan.due===d;return count(d)})
 html+='<article><h3>Delivery calendar</h3><div class=hint>Open orders due today through '+shortDate(boardDate(7))+'</div><div class=timeline>'+next.map((n,i)=>button(boardDate(i),'<b>'+n+'</b><i style="height:'+(n?96*n/Math.max(...next):2)+'px;background:'+(i<2?'#c0783e':'#2b8290')+'"></i><small>'+(i?boardDate(i).slice(-2):'Today')+'</small>')).join('')+'</div></article>'
 html+='<article><h3>Production by station</h3><div class=bars>'+stations.map((label,i)=>button(label,'<span>'+label.replace('Packing & dispatch','Packing')+'</span>'+rail(100*count(label)/Math.max(1,...stations.map(count)),chartColors[i])+'<b>'+count(label)+'</b>','meterBtn')).join('')+'</div></article></div>'
 html+='<div class="flex strip">'+button('All','All · '+base.length)+button('Awaiting PO','Awaiting PO · '+count('Awaiting PO'))+button('BOM','BOM · '+count('BOM'))+phases.slice(1,12).filter(Boolean).map(p=>button(p,p+' · '+count(p))).join('')+'<button data-page="Team inbox">Team inbox ↗</button><button data-page="Inventory">Inventory ↗</button></div>'
 }
 if(view==='Dashboard'){
 const plan=calculateLoad(base)
 const loads=plan.loads.map((v,i)=>Math.round(100*v.slice(0,24).reduce((a,b)=>a+b,0)/(24*plan.caps[i])))
 const high=loads.indexOf(Math.max(...loads))
 const delayed=new Set(plan.jobs.filter(j=>j.late).map(j=>j.o.id))
 choices['Forecast late']=o=>delayed.has(o.id)
 html+='<div class=alerts><article><h3>Needs attention</h3><div class="flex strip">'+['Overdue','Forecast late','Material shortage','Check stock'].map(k=>button(k,k+' · '+count(k))).join('')+'<button data-page="Materials & POs">Pending supplier POs · '+supplyOrders.filter(v=>v.remaining>0).length+' ↗</button></div></article><article><div class="flex between"><h3>Load · 4 weeks</h3><button data-page="Capacity">Capacity ↗</button></div><small>'+(loads[high]?stations[high]+' · highest load '+loads[high]+'%':'No scheduled work')+'</small><div class=flex>'+loads.map((v,i)=>'<div title="'+stations[i]+'" style="flex:1">'+rail(v,colors[i])+'<small>'+codes[i]+' '+v+'%</small></div>').join('')+'</div></article></div>'
 }
 const total=rows.reduce((sum,o)=>sum+(o.plan.po?o.plan.value||0:0),0)
 const title=current==='All'?(view==='Activity'?'Project history':view==='Materials & POs'?'Customer orders':'Order register'):current.replace('group ','')
 html+='<article class=sheet><div class="flex between"><div><h3>'+esc(title)+' · '+rows.length+'</h3><small>PO value '+money(total)+'</small></div><div class=flex>'+(current!=='All'?button('All','Clear filter'):'')+'<select id=sortOrder aria-label="Sort orders"><option value=due>Due date ↑</option><option value=po>PO date ↓</option><option value=recent>Last update ↓</option></select></div></div>'
 const tableView=(headers,data)=>'<table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+data.join('')+'</tbody></table>'
 const tr=cells=>'<tr>'+cells.map(c=>'<td>'+c+'</td>').join('')+'</tr>'
 if(view==='Activity'){
 html+=rows.flatMap(o=>o.events.map(e=>({...e,o}))).sort((a,b)=>b.created.localeCompare(a.created)).map(e=>'<div class=entry><small>'+stamp(e.created)+'</small><div>'+esc(e.o.customer)+' · <b>'+esc(e.decision)+'</b><small>'+esc(e.notes)+'</small></div>'+pick(e.o)+'</div>').join('')
 }else if(view==='Materials & POs'){
 html+=supplyTable(supplyOrders,stock,query)+tableView(['PO / Job','Client','Material','BOM qty','On hand','Unit','Requirement','Due'],rows.flatMap(o=>o.bom.map(m=>{
 const v=match(m.item),qty=v?.quantity
 return tr([pick(o),esc(o.customer),esc(m.item),m.qty,qty??'—',esc(v?.unitName),qty==null?type('Unverified','orange'):done(o)?type('Closed','green'):gaps.has(m)?type('Short '+gaps.get(m),'red'):type('Available','green'),dateStr(o.plan.due)])
 })))
 }else if(view==='Schedule'||view==='Capacity'){
 html+=scheduleBoard(rows,view,tr,tableView,pick)
 }else{
 html+=tableView(['Customer / panel','PO / PO date','Team / job','Stage','Due date','Time left','PO value','Updated · IST','Actions'],rows.map(o=>{
 const p=o.plan
 return tr(['<b>'+esc(o.customer)+'</b><small>'+esc(o.panel)+' × '+(p.qty||1)+' · '+esc(o.id.slice(0,11))+'</small>',esc(p.po||'Pending')+'<small>'+dateStr(p.poDate)+'</small>',esc(p.team||'Unassigned')+'<small>'+esc(o.job||'—')+'</small>',type(phases[stage(o)]+(o.step===12&&!done(o)?' · '+(p.percent||0)+'%':''),done(o)?'green':'')+rail(done(o)?100:(stage(o)+(p.percent||0)/100)*100/19,'#408d89'),dateStr(p.due),deadline(o),p.value?money(p.value):'—',stamp(o.updated),pick(o,'open','Open')+' '+pick(o,'plan','PO')+(o.step===12&&!done(o)?' '+pick(o,'move','Update'):'')])
 }))
 }
 if(!rows.length)html+='<p class=pad>No matching orders. Use + Enquiry to start a project.</p>'
 html+='</article>'
 if(view==='Dashboard'){
 html+='<article class=sheet><div class="flex between"><h3>Recent activity</h3><button data-page="Activity">View history →</button></div>'+[...rows].sort((a,b)=>b.updated.localeCompare(a.updated)).slice(0,5).map(o=>'<div class=entry><small>'+stamp(o.updated)+'</small><span>'+esc(o.customer)+' · '+esc(o.events.at(-1)?.decision)+'</span>'+pick(o)+'</div>').join('')+'</article>'
 }
 $('results').innerHTML=html
 $('sortOrder').value=sort;$('sortOrder').onchange=e=>{sort=e.target.value;paint()}
 }
 paint()
 root.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const d=b.dataset
 if(d.buy||d.receive)return supplyForm(supplyOrders.find(v=>v.po===d.receive),stock)
 if(d.page)return go(d.page)
 if(d.filter){current=current===d.filter?'All':d.filter;paint();root.querySelector('.sheet').scrollIntoView({behavior:'smooth',block:'start'});return}
 if(d.open!=null){window.selectedOrder=work[d.open].id;renderWorkspace(boardPages);embedWorkflow(false,view);window.selectedOrder='';return}
 if(d.plan!=null||d.move!=null)editBoard(work[d.plan??d.move],d.move!=null,view)
 }
 }catch(e){root.textContent=e.message}
}

function calculateLoad(rows){
 const old=s
 let plan
 try{
 const active=rows.filter(o=>o.step===12)
 s={...s,today:boardDate(0),stock:{},orders:active.map(o=>{
 const step=[3,4,5,6,7,8,11][o.plan.station||0]
 return {...o,step,due:o.plan.due||'9999-12-31',estimate:{qty:o.plan.qty||1,step,percent:o.plan.percent||0}}
 })}
 plan=forecast()
 }finally{s=old}
 return plan
}
function scheduleBoard(rows,view,tr,tableView,pick){
 const plan=calculateLoad(rows)
 const days=plan.days.slice(0,24)
 const note='<div class=pad>Released orders · Production forecast from today, assuming materials are available. Sundays excluded. '+(rows.length-plan.jobs.length)+' awaiting release.</div>'
 if(view==='Capacity')return note+tableView(['Station','Crew','Hours/day',...Array.from({length:4},(_,i)=>shortDate(days[i*6])+' – '+shortDate(days[i*6+5]))],stations.map((v,i)=>tr([v,settings().lines[i].crew,plan.caps[i].toFixed(1),...Array.from({length:4},(_,w)=>{
 const hrs=plan.loads[i].slice(w*6,w*6+6).reduce((a,b)=>a+b,0),pct=Math.round(100*hrs/(plan.caps[i]*6))
 return hrs.toFixed(1)+' h · '+pct+'%'+bar(pct,colors[i])
 })])))
 return note+'<div class="flex pad">'+stations.map((v,i)=>'<span><i class=dot style="background:'+colors[i]+'"></i> '+v+'</span>').join('')+'</div>'+tableView(['Order','Forecast','Due',...days.map(shortDate)],plan.jobs.map(j=>tr([pick(j.o),forecastTag(j),shortDate(j.o.plan.due),...days.map((day,d)=>j.bars.filter(b=>b.d===d).map(b=>'<div title="'+stations[b.k]+'" style="background:'+colors[b.k]+';color:white;text-align:center;padding:5px">'+b.h.toFixed(1)+'h</div>').join(''))])))
}
function editBoard(o,move,view){
 const p=o.plan
 const fieldBox=(label,key,type='text',value=p[key])=>'<label>'+label+'<input type="'+type+'" name="'+key+'" value="'+esc(value??'')+'" '+(type==='number'?'min=0 step='+(key==='value'?'0.01':'1'):'')+'></label>'
 show(o.customer+' · '+(move?stations[p.station||0]:'Order details'),'<form id=planEdit>'+(move?
 '<label>Action<select name=action><option value=progress>Save progress</option><option value=complete>Complete '+stations[p.station||0]+'</option></select></label>'+fieldBox('Current stage progress (%)','percent','number',p.percent||0).replace('min=0','min=0 max=99'):
 '<input type=hidden name=action value=order><div class=ordergrid>'+fieldBox('PO number','po')+fieldBox('PO date','poDate','date')+fieldBox('Due date','due','date')+fieldBox('Team','team')+fieldBox('Panels','qtyPlan','number',p.qty||1)+fieldBox('Order value (₹)','value','number')+'</div>')+'<label>Notes<textarea name=notes></textarea></label><button class=primary>Save</button></form>')
 $('planEdit').onsubmit=async e=>{
 e.preventDefault()
 const d=new FormData(e.target);d.set('id',o.id);d.set('versionNo',o.versionNo)
 e.submitter.disabled=true
 try{
 const r=await fetch('/api/plan',{method:'POST',headers:{'X-Vertex':'1'},body:d})
 if(!r.ok)throw Error((await r.json()).error)
 $('pop').close();go(view)
 }catch(err){alert(err.message)}finally{e.submitter.disabled=false}
 }
}


function supplyTable(orders,stock,query){
 const names=new Map(stock.map(o=>[o.itemCode,o.itemName]))
 return '<div class="flex between pad"><h3>Supplier POs</h3><button data-buy="1">+ Supplier PO</button></div>'+table(['PO','Vendor','Item','Qty','Pending','ETA','Receipt'],orders.filter(v=>[v.vendor,v.po,v.itemCode,names.get(v.itemCode)].join(' ').toLowerCase().includes(query)).map(v=>row([esc(v.po),esc(v.vendor),esc(names.get(v.itemCode)),v.qty,v.remaining,shortDate(v.eta),v.remaining?'<button data-receive="'+esc(v.po)+'">Receive</button>':'Received'])))+'<h3 class=pad>Customer order requirements</h3><div class=pad>Stock is allocated in due-date order for this estimate. No physical stock is deducted.</div>'
}
function supplyForm(order,stock){
 show(order?'Receive · '+order.po:'New supplier PO','<form id=stockForm><label>PO number<input required name=po maxlength=64 '+(order?'readonly value="'+esc(order.po)+'"':'')+'></label>'+(order?'':'<label>Vendor<input required name=vendor maxlength=150></label><label>Item code<input required name=itemCode list=catalog></label><datalist id=catalog>'+stock.map(v=>'<option value="'+esc(v.itemCode)+'">'+esc(v.itemName)+'</option>').join('')+'</datalist><label>Expected delivery<input required name=eta type=date></label>')+'<label>Quantity<input name=qty type=number min=1 required max='+(order?.remaining||10000000)+'></label><button class=primary>Save</button></form>')
 $('stockForm').onsubmit=async e=>{
 e.preventDefault();e.submitter.disabled=true
 const d=new FormData(e.target);d.set('action',order?'receive':'buy')
 try{
 const r=await fetch('/api/supply',{method:'POST',headers:{'X-Vertex':'1'},body:d})
 if(!r.ok)throw Error((await r.json()).error)
 $('pop').close();go('Materials & POs')
 }catch(err){alert(err.message)}finally{e.submitter.disabled=false}
 }
}

async function classicDashboard(){
 const main=document.querySelector('main.plannerWrap')
 main.innerHTML=''
 try{
 const read=async url=>{const r=await fetch(url);if(!r.ok)throw Error('Dashboard unavailable');return r.json()}
 const projects=await read('/api/projects')
 if(!main.isConnected)return
 const sample=!projects.length
 const rows=projects.filter(o=>o.plan.station!==7)
 const page=classicLayout(rows,sample,sample?[]:await read('/api/inventory'),sample?[]:await read('/api/supply'))
 if(!main.isConnected)return
 document.querySelector('.shopBrand .tag').textContent=page.caption
 main.innerHTML=page.html
 main.querySelectorAll('[data-open]').forEach(el=>{
 el.onclick=()=>{
 const key=el.dataset.open
 if(sample){
 const o=page.orders.find(v=>v.id===key)
 show(esc(o.id)+' · Sample',esc(o.customer)+' · '+esc(o.ref)+'<p>Due '+shortDate(o.due)+'</p>')
 }else{
 window.selectedOrder=key
 renderWorkspace(boardPages)
 embedWorkflow(false,'Orders')
 window.selectedOrder=''
 }
 }
 })
 const interval=setInterval(async()=>{
 if(!main.isConnected)return clearInterval(interval)
 if(document.hidden||$('pop').open)return
 try{
 const next=await read('/api/projects')
 if(main.isConnected&&JSON.stringify(next)!==JSON.stringify(projects)){clearInterval(interval);go('Dashboard')}
 }catch{}
 },30000)
 }catch(e){main.textContent=e.message}
}
function classicLayout(rows,sample,inventory,supply){
 const STAGES=[
  {id:'SMF',name:'Sheet metal',hpv:10,pre:[]},
  {id:'PC', name:'Powder coating',hpv:3,pre:['SMF']},
  {id:'BB', name:'Busbar',hpv:5,pre:[]},
  {id:'ASM',name:'Assembly',hpv:10,pre:['PC','BB']},
  {id:'WIR',name:'Wiring',hpv:16,pre:['ASM']},
  {id:'TST',name:'Testing / FAT',hpv:4,pre:['WIR']},
  {id:'DSP',name:'Packing & dispatch',hpv:2,pre:['TST']}
];
const TYPES={
  MCC:{label:'MCC',mult:{WIR:1.3},bom:{'CRCA-2.0':120,'CU-50x10':3,'CU-25x5':4,'MCCB-250':0.25,'MPCB-25':3,'CON-40':3,'MFM':0.25,'CBL-2.5':120,'CBL-1.5':150,'TB-4':40}},
  PCC:{label:'PCC',mult:{BB:2.2,WIR:0.6,ASM:1.3},bom:{'CRCA-2.0':150,'CU-50x10':8,'ACB-1600':0.34,'MCCB-250':1.5,'MFM':1,'CBL-2.5':60,'CBL-1.5':80,'TB-4':20}},
  APFC:{label:'APFC',mult:{WIR:0.8},bom:{'CRCA-2.0':110,'CU-50x10':3,'CU-25x5':3,'APFC-REL':0.5,'CAP-25':4,'CON-95':4,'MFM':0.5,'CBL-2.5':60,'TB-4':20}},
  PLC:{label:'PLC',mult:{WIR:1.8,BB:0.2,TST:1.5},bom:{'CRCA-1.6':90,'PLC-CPU':0.34,'MCCB-100':1,'CBL-1.5':300,'CBL-2.5':40,'TB-4':120}},
  VFD:{label:'VFD',mult:{WIR:1.1,TST:1.2},bom:{'CRCA-2.0':120,'CU-25x5':3,'VFD-30':1,'MCCB-100':1,'CON-40':1,'CBL-2.5':80,'CBL-1.5':100,'TB-4':30}},
  LTDB:{label:'LT distribution',mult:{WIR:0.7},bom:{'CRCA-1.6':100,'CU-50x10':4,'MCCB-250':0.4,'MCCB-100':4,'MFM':0.2,'CBL-2.5':50,'TB-4':20}}
};

function addDays(iso,n){const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function dow(iso){return new Date(iso+'T00:00:00Z').getUTCDay()}
function calDiff(a,b){return Math.round((new Date(a+'T00:00:00Z')-new Date(b+'T00:00:00Z'))/864e5)}
function workdays(start,n,holidays){const out=[];let d=start;const hs=new Set(holidays||[]);while(out.length<n){if(dow(d)!==0&&!hs.has(d))out.push(d);d=addDays(d,1)}return out}

function stageHours(order,stId){
  const st=STAGES.find(s=>s.id===stId), t=TYPES[order.type]||{mult:{}};
  return st.hpv*(t.mult[stId]||1)*order.verticals*order.qty;
}
function orderBom(order){
  const t=TYPES[order.type]; if(!t) return [];
  return Object.entries(t.bom).map(([code,q])=>({code,qty:Math.ceil(q*order.verticals*order.qty)}));
}
function isDone(order){return STAGES.every(s=>(order.progress[s.id]||0)>=100)}

/* Materials: allocate stock then open POs to orders in due-date order.
   An item is already issued once its consuming stage has started. */
function computeMaterials(state){
  const items=Object.fromEntries(state.items.map(i=>[i.code,i]));
  const stock=Object.fromEntries(state.items.map(i=>[i.code,i.onHand]));
  const pos=state.pos.map(p=>({...p,left:p.qty})).sort((a,b)=>a.eta.localeCompare(b.eta));
  const orders=state.orders.filter(o=>!isDone(o)).sort((a,b)=>a.due.localeCompare(b.due)||a.priority-b.priority);
  const res={}; const itemSum={};
  for(const o of orders){
    const lines=[]; const ready={};
    for(const b of orderBom(o)){
      const it=items[b.code]; if(!it) continue;
      const stg=it.stage||'ASM';
      const s=itemSum[b.code]||(itemSum[b.code]={code:b.code,required:0,fromStock:0,fromPO:0,short:0});
      if((o.progress[stg]||0)>0){lines.push({...b,stage:stg,status:'issued',fromStock:0,fromPO:0,short:0,eta:null});continue}
      s.required+=b.qty;
      let need=b.qty; const fs=Math.min(stock[b.code],need); stock[b.code]-=fs; need-=fs; s.fromStock+=fs;
      let fp=0, eta=null;
      for(const p of pos){if(need<=0)break; if(p.item!==b.code||p.left<=0)continue; const t=Math.min(p.left,need); p.left-=t; need-=t; fp+=t; eta=p.eta}
      s.fromPO+=fp; s.short+=need;
      let status='in stock', readyDate=state.startDate;
      if(fp>0){status='on PO';readyDate=eta}
      if(need>0){status='short';readyDate=addDays(state.startDate,it.leadDays)}
      lines.push({...b,stage:stg,status,fromStock:fs,fromPO:fp,short:need,eta:status==='short'?readyDate:eta});
      if(!ready[stg]||readyDate>ready[stg]) ready[stg]=readyDate;
    }
    res[o.id]={lines,ready,short:lines.some(l=>l.status==='short'),onPO:lines.some(l=>l.status==='on PO')};
  }
  return {byOrder:res,items:Object.values(itemSum).map(s=>({...s,...items[s.code]}))};
}

/* Finite-capacity forward scheduler.
   Orders are loaded by priority then due date. Each stage starts after its predecessors
   finish and its material is ready; a job may use at most `maxPerJob` people per day. */
function schedule(state){
  const H=260;
  const days=workdays(state.startDate,H,state.holidays);
  const idxOf=iso=>{let i=days.findIndex(d=>d>=iso);return i<0?H-1:i};
  const cap={}, perJob={};
  for(const s of STAGES){const r=state.res[s.id];const daily=r.crew*state.shiftHours*state.efficiency;
    cap[s.id]=Array(H).fill(daily); perJob[s.id]=r.maxPerJob*state.shiftHours*state.efficiency}
  const capTotal=Object.fromEntries(STAGES.map(s=>[s.id,cap[s.id][0]]));
  const mats=computeMaterials(state);
  const open=state.orders.filter(o=>!isDone(o)).sort((a,b)=>a.priority-b.priority||a.due.localeCompare(b.due));
  const jobs=[], result={};
  const load=Object.fromEntries(STAGES.map(s=>[s.id,Array(H).fill(0)]));
  for(const o of open){
    const end={}; const m=mats.byOrder[o.id]||{ready:{}};
    for(const s of STAGES){
      const rem0=stageHours(o,s.id)*(1-(o.progress[s.id]||0)/100);
      let earliest=0;
      for(const p of s.pre) if(end[p]!=null) earliest=Math.max(earliest,end[p]+1);
      if(m.ready[s.id]) earliest=Math.max(earliest,idxOf(m.ready[s.id]));
      if(rem0<=0.01){end[s.id]=s.pre.length?Math.max(-1,...s.pre.map(p=>end[p]??-1)):-1;continue}
      let rem=rem0, d=earliest, start=null; const daily={};
      while(rem>0.01&&d<H){
        const take=Math.min(rem,cap[s.id][d],perJob[s.id]);
        if(take>0.01){cap[s.id][d]-=take;load[s.id][d]+=take;rem-=take;daily[d]=take;if(start==null)start=d}
        if(rem>0.01)d++;
      }
      end[s.id]=Math.min(d,H-1);
      jobs.push({order:o.id,stage:s.id,start:start??end[s.id],end:end[s.id],hours:rem0,daily,waitMat:m.ready[s.id]&&idxOf(m.ready[s.id])>(s.pre.length?Math.max(...s.pre.map(p=>(end[p]??-1)+1)):0)});
    }
    const fin=days[Math.max(0,end.DSP)];
    const late=calDiff(fin,o.due);
    const cur=STAGES.find(s=>(o.progress[s.id]||0)<100);
    result[o.id]={finish:fin,late,current:cur?cur.id:null,matShort:!!(m.short),matPO:!!m.onPO};
  }
  for(const o of state.orders) if(isDone(o)) result[o.id]={finish:null,late:0,current:null,done:true};
  return {days,jobs,orders:result,load,capTotal,mats};
}

function utilByWeek(sch,weeks){
  const out={};
  for(const s of STAGES){
    const arr=[];
    for(let w=0;w<weeks;w++){
      const a=w*6,b=a+6; let l=0;
      for(let d=a;d<b;d++) l+=sch.load[s.id][d]||0;
      arr.push({load:l,cap:sch.capTotal[s.id]*6,label:sch.days[a]});
    }
    out[s.id]=arr;
  }
  return out;
}
const TODAY='2026-10-08';
const SAMPLE={
  startDate:TODAY, shiftHours:8, efficiency:0.85, holidays:['2026-10-20','2026-11-09','2026-11-10'],
  res:{SMF:{crew:6,maxPerJob:3},PC:{crew:3,maxPerJob:2},BB:{crew:3,maxPerJob:2},ASM:{crew:7,maxPerJob:3},WIR:{crew:7,maxPerJob:3},TST:{crew:3,maxPerJob:2},DSP:{crew:3,maxPerJob:2}},
  items:[
    {code:'CRCA-2.0',desc:'CRCA sheet 2.0 mm',uom:'kg',onHand:2400,leadDays:7,stage:'SMF'},
    {code:'CRCA-1.6',desc:'CRCA sheet 1.6 mm',uom:'kg',onHand:900,leadDays:7,stage:'SMF'},
    {code:'CU-50x10',desc:'Copper busbar 50×10',uom:'m',onHand:60,leadDays:14,stage:'BB'},
    {code:'CU-25x5',desc:'Copper busbar 25×5',uom:'m',onHand:80,leadDays:14,stage:'BB'},
    {code:'ACB-1600',desc:'ACB 1600 A 4P EDO 50 kA',uom:'nos',onHand:1,leadDays:28,stage:'ASM'},
    {code:'MCCB-250',desc:'MCCB 250 A 3P 36 kA',uom:'nos',onHand:16,leadDays:14,stage:'ASM'},
    {code:'MCCB-100',desc:'MCCB 100 A 3P 25 kA',uom:'nos',onHand:35,leadDays:10,stage:'ASM'},
    {code:'MPCB-25',desc:'MPCB 17–25 A',uom:'nos',onHand:60,leadDays:10,stage:'ASM'},
    {code:'CON-40',desc:'Contactor 40 A AC-3',uom:'nos',onHand:70,leadDays:10,stage:'ASM'},
    {code:'CON-95',desc:'Contactor 95 A AC-3',uom:'nos',onHand:6,leadDays:12,stage:'ASM'},
    {code:'VFD-30',desc:'VFD 30 kW 415 V',uom:'nos',onHand:2,leadDays:21,stage:'ASM'},
    {code:'PLC-CPU',desc:'PLC CPU + I/O rack',uom:'set',onHand:1,leadDays:30,stage:'ASM'},
    {code:'APFC-REL',desc:'APFC relay 8-stage',uom:'nos',onHand:1,leadDays:14,stage:'ASM'},
    {code:'CAP-25',desc:'Capacitor 25 kVAr 440 V',uom:'nos',onHand:10,leadDays:21,stage:'ASM'},
    {code:'MFM',desc:'Multifunction meter',uom:'nos',onHand:14,leadDays:10,stage:'ASM'},
    {code:'CBL-2.5',desc:'FRLS wire 2.5 sq mm',uom:'m',onHand:8000,leadDays:5,stage:'WIR'},
    {code:'CBL-1.5',desc:'FRLS wire 1.5 sq mm',uom:'m',onHand:10000,leadDays:5,stage:'WIR'},
    {code:'TB-4',desc:'Terminal block 4 sq mm',uom:'nos',onHand:2000,leadDays:7,stage:'WIR'}
  ],
  pos:[
    {item:'ACB-1600',qty:2,eta:'2026-10-21'},{item:'VFD-30',qty:4,eta:'2026-10-28'},
    {item:'PLC-CPU',qty:2,eta:'2026-10-22'},{item:'CU-50x10',qty:80,eta:'2026-10-15'},
    {item:'CAP-25',qty:8,eta:'2026-10-14'}
  ],
  orders:[
    {id:'VPP-2611',customer:'Deccan Cement Works',ref:'Kiln MCC',type:'MCC',verticals:8,qty:1,due:'2026-11-05',priority:1,progress:{SMF:100,PC:100,BB:60}},
    {id:'VPP-2614',customer:'Metro Rail Depot',ref:'Main PCC 2000 A',type:'PCC',verticals:6,qty:1,due:'2026-10-30',priority:2,progress:{SMF:100,PC:50}},
    {id:'VPP-2618',customer:'Sahyadri Hospital',ref:'APFC 300 kVAr',type:'APFC',verticals:2,qty:2,due:'2026-10-24',priority:2,progress:{SMF:100,PC:100,BB:100,ASM:70}},
    {id:'VPP-2620',customer:'Kaveri Pumps',ref:'Pump house PLC',type:'PLC',verticals:3,qty:1,due:'2026-11-20',priority:2,progress:{}},
    {id:'VPP-2622',customer:'Chakan Auto Components',ref:'Conveyor VFD',type:'VFD',verticals:4,qty:1,due:'2026-11-12',priority:2,progress:{SMF:40}},
    {id:'VPP-2625',customer:'Palava Residency',ref:'Tower B LTDB',type:'LTDB',verticals:5,qty:1,due:'2026-11-28',priority:3,progress:{}},
    {id:'VPP-2627',customer:'Konkan Thermal Utilities',ref:'Boiler aux MCC',type:'MCC',verticals:10,qty:1,due:'2026-12-10',priority:3,progress:{}},
    {id:'VPP-2629',customer:'Pune Forgings',ref:'Press line PLC',type:'PLC',verticals:2,qty:2,due:'2026-11-03',priority:1,progress:{SMF:100,PC:20}}
  ]
};

/* ===== State ===== */

 const S=sample?SAMPLE:{orders:rows.map(o=>({id:o.id,customer:o.customer,type:esc(o.panel),verticals:1,qty:o.plan.qty||1,due:o.plan.due,progress:{}}))}
 let SCH
 if(sample)SCH=schedule(S)
 else{
 const plan=calculateLoad(rows)
 const jobs=new Map(plan.jobs.map(j=>[j.o.id,j]))
 const balances=new Map(inventory.map(v=>[v.itemCode,Number(v.quantity||0)]))
 const lookup=new Map(inventory.flatMap(v=>[v.itemName.trim().toLowerCase(),v.itemCode].map(k=>[k,v])))
 for(const po of supply)balances.set(po.itemCode,(balances.get(po.itemCode)||0)+po.remaining)
 SCH={days:plan.days,load:{},capTotal:{},orders:{},mats:{byOrder:{}}}
 STAGES.forEach(({id},i)=>{SCH.load[id]=plan.loads[i];SCH.capTotal[id]=plan.caps[i]})
 for(const o of [...rows].sort((a,b)=>daysLeft(a.plan.due)-daysLeft(b.plan.due))){
 const finish=jobs.get(o.id)?.finish
 const lines=[]
 for(const m of o.bom){
 const v=lookup.get(m.item.trim().toLowerCase())
 if(!v||v.quantity==null)continue
 const left=balances.get(v.itemCode)-m.qty
 balances.set(v.itemCode,left)
 if(left<0)lines.push({status:'short',code:v.itemCode})
 }
 const due=daysLeft(o.plan.due)
 const delay=Number.isFinite(due)?(finish?daysLeft(finish)-due:-due):-Infinity
 SCH.orders[o.id]={finish,late:delay,matShort:!!lines.length,current:o.step===12?STAGES[o.plan.station||0]?.id:null}
 SCH.mats.byOrder[o.id]={lines}
 }
 }
 const fmtD=iso=>{if(!iso)return '—';const d=new Date(iso+'T00:00:00Z');return d.toLocaleDateString('en-IN',{day:'2-digit',month:'short',timeZone:'UTC'})};
const SC=Object.fromEntries(STAGES.map((s,i)=>[s.id,`var(--s${i+1})`]));
function vDash(){
  const open=S.orders.filter(o=>!isDone(o));
  const late=open.filter(o=>SCH.orders[o.id].late>0);
  const short=open.filter(o=>SCH.orders[o.id].matShort);
  const util=utilByWeek(SCH,4);
  const u4=STAGES.map(s=>{const a=util[s.id];const l=a.reduce((x,y)=>x+y.load,0),c=a.reduce((x,y)=>x+y.cap,0);return {s,pct:c?l/c*100:0}});
  const bott=u4.reduce((a,b)=>b.pct>a.pct?b:a);
  const verts=open.reduce((a,o)=>a+o.verticals*o.qty,0);
  const wip={};STAGES.forEach(s=>wip[s.id]=[]);
  open.forEach(o=>{const c=SCH.orders[o.id].current;if(c)wip[c].push(o)});
  const attn=open.map(o=>({o,r:SCH.orders[o.id]})).filter(x=>x.r.late>-4||x.r.matShort).sort((a,b)=>b.r.late-a.r.late);
  return `
  <div class="kpis">
    <div class="kpi"><div class="l">Open orders</div><div class="v">${open.length}</div><div class="s">${verts} verticals in the shop</div></div>
    <div class="kpi"><div class="l">Projected on time</div><div class="v">${open.length-late.length}<span class="muted" style="font-size:20px"> / ${open.length}</span></div><div class="s">by finite-capacity schedule</div></div>
    <div class="kpi"><div class="l">Late orders</div><div class="v" style="color:${late.length?'var(--bad)':'inherit'}">${late.length}</div><div class="s">${late.length?'worst '+Math.max(...late.map(o=>SCH.orders[o.id].late))+' days':'none projected'}</div></div>
    <div class="kpi"><div class="l">Material shortages</div><div class="v" style="color:${short.length?'var(--warn)':'inherit'}">${short.length}</div><div class="s">orders blocked, not on PO</div></div>
    <div class="kpi"><div class="l">Bottleneck · 4 wks</div><div class="v">${Math.round(bott.pct)}%</div><div class="s">${bott.s.name} load</div></div>
  </div>
  <div class="grid2" style="margin-top:20px">
    <div class="panel"><h3>Needs attention</h3>
      <div class="attn">${attn.length?attn.map(({o,r})=>{
        const why=[]; if(!r.finish)why.push(o.due?'Due '+fmtD(o.due)+' · awaiting production schedule':'Schedule pending');else if(r.late>0)why.push(`finishes ${fmtD(r.finish)}, ${r.late} days after due ${fmtD(o.due)}`); else if(r.late>-4) why.push(`finishes ${fmtD(r.finish)}, only ${-r.late} days before due`);
        if(r.matShort){const ls=SCH.mats.byOrder[o.id].lines.filter(l=>l.status==='short').map(l=>l.code);why.push('short: '+ls.join(', '))}
        return `<div class="click" data-open="${o.id}" style="cursor:pointer"><span class="stripe" style="background:${r.late>0?'var(--bad)':'var(--warn)'}"></span><div style="min-width:0"><div><b class="mono">${sample?o.id:esc(rows.find(v=>v.id===o.id)?.plan.po||o.id)}</b> · ${esc(o.customer)} <span class="muted">${o.type} × ${o.verticals}V</span></div><div class="note">${esc(why.join('; '))}</div></div></div>`}).join(''):'<p class="muted">Every open order is projected on time with material available.</p>'}</div>
    </div>
    <div class="panel"><h3>Load next 4 weeks</h3>
      ${u4.map(({s,pct})=>`<div style="margin-bottom:10px"><div class="row" style="font-size:13px"><span class="chip"><span class="sw" style="background:${SC[s.id]}"></span>${s.name}</span><span class="spacer"></span><span class="num">${Math.round(pct)}%</span></div><div class="ubar"><i style="width:${Math.min(100,pct)}%;background:${pct>90?'var(--bad)':pct>75?'var(--warn)':'var(--ok)'}"></i></div></div>`).join('')}
    </div>
  </div>
  <h2>Work in progress by stage</h2>
  <div class="tbl-wrap"><table><thead><tr><th>Stage</th><th class="r">Orders</th><th>Panels at this stage</th></tr></thead><tbody>
  ${STAGES.map(s=>`<tr><td><span class="chip"><span class="sw" style="background:${SC[s.id]}"></span>${s.name}</span></td><td class="r num">${wip[s.id].length}</td><td>${wip[s.id].map(o=>`<span class="mono" style="margin-right:10px">${o.id}</span>`).join('')||'<span class="muted">—</span>'}</td></tr>`).join('')}
  </tbody></table></div>`;
}


 const open=S.orders.filter(o=>!isDone(o))
 let html=vDash()
 if(!sample){
 const known=open.filter(o=>SCH.orders[o.id].finish&&o.due)
 const onTime=known.filter(o=>SCH.orders[o.id].late<=0).length
 html=html.replace(/(Projected on time<\/div><div class="v">)\d+/,(_,prefix)=>prefix+onTime).replace('verticals in the shop','panels in progress').replace('by finite-capacity schedule',known.length+' scheduled with due dates')
 .replace('Every open order is projected on time with material available.','No current alerts.')
 }
 return {orders:S.orders,html,caption:'Planning from '+fmtD(sample?TODAY:boardDate(0))+' · '+open.length+' open orders'+(sample?' · Sample data':'')}
}

function render(){
clearTimeout(timer);timer=setTimeout(()=>location.reload(),Math.max(1,s.until-Date.now()+500))
const pages=boardPages
if(!pages.includes(tab))tab='Dashboard'
renderWorkspace(pages)
if(tab==='Dashboard'&&localBoard&&!demoBoard&&location.port==='8920')return classicDashboard()
if(tab==='Inventory')return inventoryList()
if(tab==='Team inbox'){
 if(demoRelease){demoRelease=false;list();return}
 workflowPackets=[];list()
 fetch('/api/packets').then(async res=>{
 if(!res.ok)throw Error('Inbox unavailable')
 const rows=await res.json()
 if(tab!=='Team inbox')return
 workflowPackets=rows
 list()
 }).catch(err=>{if(tab==='Team inbox')$('grid').textContent=err.message})
 return}
if(tab==="Enquiries")embedWorkflow(false,tab);else board(tab)
}
const reserved=k=>s.orders.flatMap(x=>x.bom).reduce((n,b)=>n+(b.item===k&&b.state==='Reserved'?b.qty:0),0),free=k=>s.stock[k]-reserved(k)
function cards(items){return '<div class=cards>'+items.map(([label,n,fn],i)=>'<button class=card style="--color:'+['#3976d6','#e69b29','#d25966','#1caa85'][i]+'" onclick="'+fn+'">'+label+'<b>'+n+'</b></button>').join('')+'</div>'}
function list(){
const hit=x=>String(x).toLowerCase().includes($('search').value.toLowerCase()),title=$('title'),grid=$('grid')
title.textContent=tab
if(tab==='Team inbox')return packetList(hit)
if(tab==='Design & BOM')return reviewList(hit)
if(tab==="Design inbox")return inboxList(hit)
if(['Dashboard','Schedule','Capacity','Materials & POs'].includes(tab))return plannerView(hit)
if(tab==='Design')return drawingList(hit)
if(tab==='Daily updates')return dailyList(hit)
if(tab==='Activity')return activity(hit)
if(tab==='Inventory'){
title.innerHTML='Stock in hand '+((admin()||stores())?btn('＋ Add item','stock()'):'')+' '+btn('Project BOM','choose()')
grid.innerHTML=table(['Material','On hand','Reserved','Free','Demand','Buy',''],Object.keys(s.stock).map((k,i)=>{const need=s.orders.flatMap(o=>o.bom).reduce((n,b)=>n+(b.item===k&&b.state==='Required'?b.qty:0),0);return hit(k)?row([esc(k),s.stock[k],reserved(k),free(k),tag(need),tag(Math.max(0,need-free(k)),need>free(k)?'bad':'good'),admin()||stores()?btn('Set stock','stock('+i+')'):'']):''}))
if(stores())$('more').innerHTML=btn('Submit end-of-day update',"go('Daily updates')",'primary')
return}
const tests={'Active orders':o=>o.step<12,'Material pending':o=>o.bom.some(b=>b.state==='Required'),'Inspection & FAT':o=>[9,10].includes(o.step),Dispatched:o=>o.step===12}
$('summary').innerHTML=cards(Object.entries(tests).map(([k,f])=>[k,s.orders.filter(f).length,"go('Sales orders','"+k+"')"]))
if(filter)title.innerHTML=filter+' '+btn('Clear',"go('Sales orders')")
const prod=tab==='Production',ship=tab==='Dispatch'
grid.innerHTML=table(prod?['Order',...s.roles.slice(2,14)]:ship?['Order','Deadline','Status','Shipment']:['PR / Customer','Team','Deadline','Design date','Stock','Stage','Owner','Progress'],s.orders.map((o,i)=>{
if(!hit([o.id,o.customer,o.panel,o.team,stage(o),o.owner].join(' '))||filter&&!tests[filter](o)||ship&&o.step<11)return ''
let id='<b>'+esc(o.id)+' · '+esc(o.panel)+'</b><small>'+esc(o.customer)+'</small>',due=tag(o.due,o.step<12&&o.due<s.today?'bad':''),state=tag(o.note?'On hold':stage(o),o.note?'bad':o.step===12?'good':'blue')
return row(prod?[id,...s.roles.slice(2,14).map((_,j)=>tag(j<o.step?'✓':j===o.step?'●':'–',j<o.step?'good':j===o.step?'blue':''))]:ship?[id,due,state,esc(o.dispatch)]:[id,esc(o.team),due,esc(o.design)||'Pending',!o.bom.length?tag('No BOM'):o.bom.some(b=>b.state==='Required'&&b.qty>free(b.item))?tag('Shortage','bad'):tag(tests['Material pending'](o)?'Available':o.bom.every(b=>b.state==='Issued')?'Issued':'Reserved','good'),state,esc(o.owner)||(o.step<12?'Unassigned':'–'),o.step+'/12'],'detail('+i+')')}))}

function accounts(){
const roles=r=>'<select name=role>'+options(s.roles,r)+'</select>'
show('Manage users','Full access covers all operations. Only admin manages accounts.'+form('adduser',field('Username','name')+field('Password (8–128 characters)','password','','password')+roles(),'Create user')+s.users.map((u,i)=>'<section class=row>'+esc(u.name)+'<span id=r'+i+'>'+roles(u.role)+'</span>'+btn('Save role','roleChange('+i+')')+'</section>').join(''))
bind('adduser',async a=>{await api({...a,action:'CreateUser'});await load(null,accounts)})}
async function roleChange(i){let name=s.users[i].name,role=$('r'+i).firstChild.value;if(confirm('Set '+name+' to '+role+'? This signs them out and removes incompatible assignments.'))try{await api({action:'Role',name,role});await load(null,accounts)}catch(e){alert(e.message)}}
function stock(i){const k=Object.keys(s.stock)[i];show('Update physical stock',form('sf',field('Item','item',k)+field('On hand','qty',s.stock[k],'number'),'Save stock'));$('sf').elements.namedItem('item').readOnly=!!k;bind('sf',a=>load({...a,action:'Stock'}))}
function choose(){show('Select a project',s.orders.map((o,i)=>o.step===12?'':'<section>'+btn(o.id+' / '+o.customer,'project('+i+')')+' '+tag(o.bom.length+' materials')+'</section>').join(''))}
function detail(i){
const o=s.orders[i],edit=admin()&&o.step<12
if(stores())return project(i)
if(worker())return work(i)
const names=s.users.filter(u=>u.role===stage(o)).map(u=>u.name)
show(o.id+' / '+o.customer,((admin()||s.preview||s.role==='MD approval')?btn('Planning & approval · '+(o.quote?.status||'Ongoing'),'openQuote('+i+')','primary'):'')+((admin()||s.preview)?btn('Order details & documents','orderInfo('+i+')'):'')+tag(stage(o),'blue')+' '+esc(o.note)+' '+esc(o.dispatch)+
(edit?form('info',field('Team','team',o.team)+field('Customer deadline','due',o.due,'date')+field('Design completion','design',o.design,'date',!!o.step)+'<label>Current stage owner<select name=owner><option value="">Unassigned</option>'+options(names,o.owner)+'</select></label><small>Assign a matching employee after each stage change. Create roles under Manage users.</small>'+field('Hold reason (clear to resume)','note',o.note,'text',false),'Save details & owner'):'<p>'+esc(o.team)+' · '+esc(o.due)+' · '+esc(o.owner)+'</p>')+
(designAccess()?btn('Design','design('+i+')')+' ':'')+(edit?btn('Planning inputs','editPlan('+i+')'):'')+btn('Project BOM / Purchase report','project('+i+')')+
(edit?form('advance',o.step===11?field('Dispatch date, transporter and receipt','dispatch'):'','Complete '+stage(o)):'')+
s.roles.slice(2,14).map((x,j)=>'<section class=row>'+x+tag(j<o.step?'Complete':j===o.step?'Current':'Pending',j<o.step?'good':j===o.step?'blue':'')+'</section>').join(''))
if(edit){bind('info',a=>load({...a,action:'Details',id:o.id}));bind('advance',a=>load({...a,action:'Advance',id:o.id},()=>detail(i)))}}
function change(i,j,action){let o=s.orders[i];load({id:o.id,item:o.bom[j].item,action},()=>project(i))}
function project(i,preview){
const o=s.orders[i],edit=(admin()||worker())&&o.step<12,move=(admin()||stores())&&o.step<12
let rows=(preview||o.bom).map((b,j)=>{
let k=Object.keys(s.stock).find(x=>x.trim().replace(/\s+/g,' ').toLowerCase()===b.item.toLowerCase()),avail=k?free(k):0,buy=b.state&&b.state!=='Required'?0:Math.max(0,b.qty-avail)
let actions=preview||b.state==='Issued'?[]:b.state==='Reserved'?(move?['Release','Issue']:[]):[...(move?['Reserve']:[]),...(edit?['Remove']:[])]
return row([esc(k||b.item)+'<small>'+(!k?'New item':b.state||'Preview')+'</small>',b.qty,k?s.stock[k]:0,avail,tag(buy,buy?'bad':'good'),actions.map(x=>btn(x,'change('+i+','+j+',this.textContent)')).join(' ')])})
show(o.id+' / Bill of materials',btn('Back',stores()?'choose()':'detail('+i+')')+'<p>Free excludes reserved quantities. Buy excludes issued and reserved lines.</p>'+table(['Material','Required','On hand','Free','Buy',''],rows)+
(preview?'<p>Replace this unreserved BOM? New materials start at zero stock.</p>'+btn('Save project BOM','', 'primary')+btn('Cancel','project('+i+')'):edit?form('add','<select name=item>'+options(Object.keys(s.stock))+'</select>'+field('Quantity','qty',1,'number'),'Add item')+'<section>Upload Excel or CSV (Item, Qty). <a download="BOM.csv" href="data:text/csv,Item%2CQty%0ANut%20%26%20bolt%20set%2C2">Template</a><p><input id=file type=file accept=".xlsx,.csv"></p></section>':''))
if(preview){$('pop').querySelector('.primary').onclick=()=>load({action:'Import',id:o.id,rows:preview},()=>project(i));return}
if(edit){bind('add',a=>load({...a,id:o.id,action:'Add'},()=>project(i)));$('file').onchange=e=>{
const f=e.target.files[0];if(!f)return;if(f.size>2000000)return alert('Maximum 2 MB')
const reader=new FileReader();reader.onload=async()=>{try{const rows=await api({action:'Preview',file:reader.result.split(',')[1],id:o.id});if(rows)project(i,rows)}catch(e){alert(e.message)}};reader.readAsDataURL(f)}}}
function work(i){
const o=s.orders[i],inv=stores()
show(inv?'Inventory update':o.id+' / '+stage(o),'<small>'+esc(s.today)+' IST · '+esc(s.name)+'</small>'+(inv?'':esc(o.customer)+' · Due '+esc(o.due)+' '+esc(o.note))+
(!inv&&o.info?btn('Buyer brief & documents','orderInfo('+i+')'):'')+(!inv&&designAccess()?btn('Design','design('+i+')'):'')+(!inv&&o.step===2?btn('Manage BOM','project('+i+')'):'')+
form('report','<label>Daily status<select name=status id=status>'+options(['On track','Behind','Completed'])+'</select></label><label>Work done or pending<textarea name=work required maxlength=500 rows=3></textarea></label><div id=delay hidden class=hold><label>Why is work behind?<select name=reason><option value="">Select reason</option>'+options(s.reasons)+'</select></label><label>What is needed next and by when?<textarea name=next maxlength=300 rows=3></textarea></label></div>'+(!inv&&o.step===11?field('Dispatch date, transporter and receipt if completed','dispatch','','text',false):'')+'<small>'+(inv?'This records your daily report only.':'Completed moves this order to the next stage. Only confirm finished work.')+'</small>','Submit daily update'))
$('status').onchange=()=>{const behind=$('status').value==='Behind';$('delay').hidden=!behind;$('delay').querySelectorAll('select,textarea').forEach(x=>x.required=behind)}
bind('report',a=>{if(!inv&&a.status==='Completed'&&!confirm('Complete this stage and hand over?'))return;return load({...a,id:o?.id,action:'Daily'})})}
function dailyList(hit){
const items=[],history=s.daily||[]
if(!stores())s.orders.forEach((o,i)=>{if(o.step<12)items.push({id:o.id,name:o.owner,stage:stage(o),i})})
for(const u of stores()?[s]:s.users.filter(x=>x.role==='Inventory'))items.push({name:u.name,id:'Stores',stage:'Inventory',i:-1})
for(const x of items){
x.last=history.find(h=>h.name===x.name&&h.stage===x.stage&&h.id===x.id&&h.date===s.today)
x.status=x.name?x.last?.status||'No update':'Unassigned'}
$('summary').innerHTML=cards(['No update','Behind','On track','Unassigned'].map(k=>[k,items.filter(x=>x.status===k).length,"go('Daily updates','"+k+"')"]))
$('title').innerHTML='End of day · '+esc(s.today)+' '+(filter?btn(filter+' ×',"go('Daily updates')"):'')+'<small>Current assignments · Submit before midnight IST</small>'
const badge=v=>tag(v,v==='Behind'?'bad':v==='No update'?'hold':v==='Unassigned'?'':'good')
const wrap=v=>'<div class=wrap>'+esc(v)+'</div>'
$('grid').innerHTML=table(['Order','Stage','Owner','Today','Reason','Next action',''],items.map(x=>(filter&&filter!==x.status)||!hit([x.id,x.stage,x.name,x.status,x.last?.reason].join(' '))?'':row([esc(x.id),x.stage,esc(x.name)||'–',badge(x.status),esc(x.last?.reason),wrap(x.last?.next),admin()?(x.i>=0?btn('Manage','detail('+x.i+')'):''):btn('Update','work('+x.i+')','primary')])))
$('more').innerHTML='<div class=box><h2 class=pad>Submission history</h2>'+table(['Time (IST)','Employee','Order','Stage','Status','Work','Reason','Next action'],history.filter(x=>hit(Object.values(x).join(' '))).map(x=>row([new Date(x.time).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}),esc(x.name),esc(x.id),esc(x.stage),badge(x.status),wrap(x.work),esc(x.reason),wrap(x.next)])))+'</div>'}
const drawingTypes={reference:'Customer reference drawing',electrical:'Electrical design',panel:'Full panel design'}
const designAccess=()=>admin()||['Electrical design','Design approval','Approved drawings','Fabrication'].includes(s.role)
function drawingList(hit){
$('title').textContent=s.role==='Approved drawings'?'Approved drawings':'Project designs'
$('summary').innerHTML='<p>Review customer requirements, the Vertex electrical engineer and the full panel design.</p>'
$('grid').innerHTML=table(['PR / Customer','Panel','Deadline','Customer requirements','Vertex engineer','Electrical design','Full panel design','Release',''],s.orders.map((o,i)=>{
const r=o.revisions?.[0]
if(!hit([o.id,o.panel,o.customer,r?.buyer,r?.engineer].join(' ')))return ''
return row(['<b>'+esc(o.id)+'</b><small>'+esc(o.customer)+'</small>',esc(o.panel),esc(o.due),r?.buyer?tag('Received','good'):'Pending',esc(r?.engineer)||'Unassigned',r?.files.electrical?tag('Uploaded','good'):'Pending',r?.files.panel?tag('Uploaded','good'):'Pending',r?tag('R'+r.number+(r.approved?' · Approved':' · Draft'),r.approved?'good':'hold'):tag('Not released'),btn('Open','design('+i+')','primary')])
}))
}
function design(i,n=0){
const o=s.orders[i],r=o.revisions?.[n],edit=!n&&o.step<12&&(admin()||s.role==='Electrical design')
const reviewer=!n&&o.step<12&&(admin()||s.role==='Design approval')
const stamp=x=>esc(x.name)+' · '+new Date(x.time).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})
const summary=r?'<p>'+tag('R'+r.number,r.approved?'good':'hold')+' '+(r.approved?'Approved by '+stamp(r.approved):'Draft · Awaiting approval')+'</p><small>Saved by '+stamp(r)+'</small>':'<p>No drawing package available.</p>'
const headings=['1. Customer requirements','2. Vertex electrical design','3. Full panel design']
const upload=k=>'<label>'+drawingTypes[k]+'<input type=file name='+k+' accept=".pdf,.png,.jpg,.jpeg,.dwg,.dxf"></label>'
const buttons=Object.keys(drawingTypes).map((k,j)=>'<section><h2>'+headings[j]+'</h2>'+(j===0?'<p style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(r?.buyer)+'</p>':j===1?'<p>Vertex engineer · '+esc(r?.engineer||'Unassigned')+'</p>':'')+(r?.files[k]?btn('↓ '+r.files[k].name,"downloadDrawing("+i+","+n+",'"+k+"')"):tag('No file uploaded'))+'</section>').join('')
const text=(k,t)=>'<h2>'+t+'</h2><div style="white-space:pre-wrap;overflow-wrap:anywhere;background:#f2f6fb;padding:14px;border-radius:8px">'+esc(r?.[k]||'Pending')+'</div>'
const area=(k,t)=>'<label>'+t+'<textarea rows=4 name='+k+' maxlength=4000 '+(k==='buyer'?'required':'')+'>'+esc(r?.[k])+'</textarea></label>'
show(o.id+' / '+o.customer,'<small>'+esc(o.panel)+' · Due '+esc(o.due)+'</small>'+summary+
(r?buttons+(r.instructions?text('instructions','Previous notes'):''):'')+
(reviewer&&r&&!r.approved?btn('Approve designs','releaseDrawing('+i+')','primary'):'')+
(edit?'<details '+(!r?'open':'')+'><summary style="cursor:pointer;padding:16px 0;font-weight:600">'+(r?'Create new revision':'Add requirements & drawings')+'</summary>'+
form('designForm','<h2>'+headings[0]+'</h2>'+area('buyer','What did '+esc(o.customer)+' request?')+upload('reference')+
'<h2>'+headings[1]+'</h2>'+field('Vertex electrical engineer','engineer',r?.engineer||(!admin()?s.name:o.step===0?o.owner||'':''),'text',false)+upload('electrical')+
'<h2>'+headings[2]+'</h2>'+upload('panel')+
'<small>PDF, PNG, JPG, DWG or DXF. Maximum 10 MB each. Blank slots retain earlier files. Saving a draft withdraws the previous release until approval.</small>','Save draft R'+(o.revisions?.length||0))+'</details>':'')+
((o.revisions?.length||0)>1?'<section>Revision history '+o.revisions.map((v,j)=>btn('R'+v.number,'design('+i+','+j+')',j===n?'primary':'')).join(' ')+'</section>':''))
if(edit)bind('designForm',async a=>{
const files={}
for(const k of Object.keys(drawingTypes)){
const f=a[k];if(!f.name)continue
if(!f.size||f.size>10000000)throw Error('Choose a non-empty file up to 10 MB')
files[k]={name:f.name,data:await new Promise((resolve,reject)=>{let reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('File read failed'));reader.readAsDataURL(f)})}
}
if(await api({action:'SaveDrawing',id:o.id,buyer:a.buyer,engineer:a.engineer,files}))await load(null,()=>design(i))
})
}
async function releaseDrawing(i){
if(!confirm('Confirm customer requirements and both designs have been checked for this revision?'))return
try{if(await api({action:'ReleaseDrawing',id:s.orders[i].id}))await load(null,()=>design(i))}catch(e){alert(e.message)}
}
async function downloadDrawing(i,n,k){
const f=s.orders[i].revisions[n].files[k]
const response=await fetch('/drawing/'+f.ref,{headers:{authorization:token}})
if(!response.ok)return alert('File unavailable. Refresh to check release status.')
const a=document.createElement('a')
a.href=URL.createObjectURL(await response.blob());a.download=s.orders[i].id+'-R'+s.orders[i].revisions[n].number+'-'+f.name;a.click()
setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function paintInbox(){
 if(!s?.inbox||!$('inboxButton'))return
 const unread=s.inbox.filter(o=>o.unread)
 $('inboxButton').innerHTML='Design inbox '+tag(unread.length,'bad')
 $('inboxButton').className=tab==='Design inbox'?'on':''
 $('inboxAlert').innerHTML=unread.length?'<div class="box pad row" style="border-left:4px solid #bb6729"><div><b>'+unread.length+' unread design notification'+(unread.length===1?'':'s')+'</b><small>'+esc(unread[0].id+' · '+unread[0].customer)+' · '+esc(unread[0].owner||'Awaiting assignment')+'</small></div>'+btn('View notifications','openInbox()','primary')+'</div>':''
}
function openInbox(){go('Design inbox')}
function inboxList(hit){
 $('title').textContent='Projects ready for design'
 $('grid').innerHTML=table(['Project','Panel','Owner','Design due','Customer due','Received (IST)',''],s.inbox.map((o,i)=>{
 if(!hit([o.id,o.customer,o.panel,o.owner].join(' ')))return ''
 return row(['<b>'+esc(o.id)+'</b> '+(o.unread?tag('New','bad'):'')+'<small>'+esc(o.customer)+'</small>',esc(o.panel)+' × '+o.qty,tag(o.owner||'Unassigned',o.owner===s.name?'good':'hold'),esc(o.designDue)||'—',esc(o.due),new Date(o.time).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}),btn('View','readDesign('+i+')','primary')],'readDesign('+i+')')
 }))
 $('more').innerHTML='<small>Shared with the design team. Only the assigned engineer can update their stage.</small>'
}
async function readDesign(i){
 const item=s.inbox[i]
 if(s.preview){item.unread=false;paintInbox();list();return show(item.id,esc(item.customer)+' · '+esc(item.panel)+'<p>Design due: '+esc(item.designDue||'Pending')+'</p>')}
 try{
 if(!await api({action:'ReadDesign',notice:item.notice}))return
 await load(null,()=>{
 const idx=s.orders.findIndex(o=>o.id===item.id)
 if(idx>=0)return design(idx)
 show(item.id+' / '+item.customer,tag(item.panel)+'<p>Assigned to '+esc(item.owner||'Nobody yet')+'</p><p>Customer deadline: '+esc(item.due)+'</p>Read-only team notification.')
 })
 }catch(e){alert(e.message)}
}
function demoInbox(){
 $('pop').close()
 s.inbox=s.orders.filter(o=>o.notice).map(o=>({...o,qty:o.estimate.qty,time:o.releasedAt,designDue:o.info.designDue,unread:true}))
 go('Design inbox')
}
let checkingInbox=false
async function pollInbox(){
 if(!s?.inbox||s.preview||checkingInbox||document.hidden)return
 checkingInbox=true
 const current=s
 try{
 const next=await api({action:'DesignInbox'})
 if(!next||s!==current)return
 if(JSON.stringify(next.inbox)===JSON.stringify(s.inbox)){if($('inboxAlert')?.textContent.includes('offline'))paintInbox();return}
 s.inbox=next.inbox;paintInbox()
 if(tab==='Design inbox')list()
 }catch(e){if($('inboxAlert'))$('inboxAlert').textContent='Design inbox offline. Refresh to reconnect.'}
 finally{checkingInbox=false}
}
if(typeof document.addEventListener==='function'){
 setInterval(pollInbox,5000)
 document.addEventListener('visibilitychange',pollInbox)
}

const shiftDay=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
const duration=m=>m?[(m>=60?Math.floor(m/60)+'h':''),m%60?m%60+'m':''].filter(Boolean).join(' '):'0h'
const processes=()=>['General',...s.roles.slice(1,-1)]
const taskDate=()=>shiftDay(s.today,1)
const processFor=name=>{let r=admin()?s.users.find(x=>x.name===name)?.role:s.role;return processes().includes(r)?r:'General'}
function activity(hit){
const Monday=shiftDay(s.today,-((new Date(s.today).getUTCDay()+6)%7))
const ranges={'Today':[s.today,s.today],'Tomorrow':[taskDate(),taskDate()],'This week':[Monday,shiftDay(Monday,6)],'Next week':[shiftDay(Monday,7),shiftDay(Monday,13)],'All tasks':['','9999-12-31']}
const mode=filter||'This week'
const list=(s.tasks||[]).filter(t=>hit([t.process,t.owner,t.title,t.project,t.status,t.date,t.reason].join(' ')))
const inRange=k=>list.filter(t=>t.date>=ranges[k][0]&&t.date<=ranges[k][1])
const total=ts=>duration(ts.reduce((n,t)=>n+t.minutes,0))
const overdue=list.filter(t=>t.date<s.today&&t.status!=='Done')
$('summary').innerHTML=cards(['Today','Tomorrow','This week','Next week'].map(k=>[k+' · '+inRange(k).length+' tasks',total(inRange(k)),"go('Activity','"+k+"')"]))+
'<div class="row pad"><div>'+Object.keys(ranges).concat('Overdue').map(k=>btn(k==='Overdue'?k+' ('+overdue.length+')':k,"go('Activity','"+k+"')",mode===k?'primary':'')).join(' ')+'</div><div>'+btn('Upload list','importTasks()')+' '+btn('＋ Plan task','taskForm()','primary')+'</div></div>'
let tasks=(mode==='Overdue'?overdue:inRange(mode)).sort((a,b)=>a.date.localeCompare(b.date)||a.owner.localeCompare(b.owner))
$('title').innerHTML=mode+' · '+total(tasks)+' planned<small>'+(mode.includes('week')?ranges[mode].join(' to ')+' · ':'')+total(tasks.filter(t=>t.status!=='Done'))+' estimated for open tasks</small>'
const summary=new Map()
$('grid').innerHTML=table(['Date','Process','Employee','Project / Task','Estimate','Actual','Status','Actions'],tasks.map(t=>{
const key=t.date+' / '+t.owner
if(!summary.has(key))summary.set(key,[])
summary.get(key).push(t)
const id=s.tasks.indexOf(t)
return row([tag(t.date,t.date<s.today&&t.status!=='Done'?'bad':''),esc(t.process),esc(t.owner),'<div class=wrap><small>'+esc(t.project||'General')+'</small>'+esc(t.title)+'</div>',duration(t.minutes),t.actual==null?"—":duration(t.actual),tag(t.status,({'Done':'good','Behind':'bad','In progress':'blue'})[t.status])+(t.reason?'<small class=wrap>'+esc(t.reason)+'</small>':''),btn('Update','taskStatus('+id+')')+' '+(admin()||t.creator===s.name?btn('Edit','taskForm('+id+')'):'')])
}))
$('more').innerHTML='<div class=box><h2 class=pad>Daily workload by employee</h2>'+table(['Date / Employee','Tasks','Completed','Estimated hours'],Array.from(summary,([key,ts])=>row([esc(key),ts.length,ts.filter(t=>t.status==='Done').length,total(ts)])))+'</div><small>Task completion does not change production stage. Submit the daily production report separately.</small>'+(admin()?'<details class="box pad"><summary>Change history</summary>'+table(['Latest first'],s.log.filter(hit).map(x=>row([esc(x)])))+'</details>':'')
}
async function saveTasks(action,data,date){
if(!await api({action,...data}))return
if(date)filter=date===taskDate()?'Tomorrow':date===s.today?'Today':'All tasks'
await load()
}
function taskForm(i){
const t=s.tasks?.[i],name=t?.owner||s.name
const date=t?.date||(filter==='Today'?s.today:filter==='Next week'?shiftDay(s.today,7-(new Date(s.today).getUTCDay()+6)%7):taskDate())
show(t?'Edit plan':'Plan a task',form('plan',
(admin()?'<label>Employee<select name=owner id=person>'+options(['admin',...s.users.map(x=>x.name)],name)+'</select></label><label>Process<select name=process id=processName>'+options(processes(),t?.process||processFor(name))+'</select></label>':tag(s.name+' / '+processFor(s.name)))+
field('Project / PR number (optional)','project',t?.project,'text',false)+field('Task to complete','title',t?.title)+field('Planned date','date',date,'date')+
'<label>Estimated hours (1.5 = 1 hour 30 minutes)<input type=number name=hours step=any min=0.02 max=24 required value="'+(t?t.minutes/60:1)+'"></label>',t?'Save changes':'Add to plan'))
if(admin())$('person').onchange=()=>$('processName').value=processFor($('person').value)
bind('plan',a=>t?saveTasks('EditTask',{...a,ref:t.ref},a.date):saveTasks('PlanTasks',{rows:[a]},a.date))
}
function taskStatus(i){
const t=s.tasks[i]
show(t.title,form('progress',tag(t.process)+' '+tag(t.date)+' '+tag(duration(t.minutes))+'<label>Actual hours to date<input type=number step=any min=0 max=10000 name=actual value="'+(t.actual==null?'':t.actual/60)+'"></label><label>Status<select id=progressStatus name=status>'+options(['To do','In progress','Behind','Done'],t.status)+'</select></label><label id=why>Reason for delay and next action<textarea name=reason maxlength=400 rows=3>'+esc(t.reason)+'</textarea></label>','Save update'))
$('progressStatus').onchange=()=>$('why').hidden=$('progressStatus').value!=='Behind'
$('progressStatus').onchange()
bind('progress',a=>saveTasks('TaskStatus',{...a,ref:t.ref}))
}
function importTasks(){
const sample='Task,Hours,Project,Date,Owner,Process\r\nReview project requirements,1.5,PR-2615,'+taskDate()+',,\r\n'
show('Upload your work plan','<p>Use the first Excel sheet or a UTF-8 CSV. Task and Hours are required. Blank dates default to '+taskDate()+' (tomorrow). Use YYYY-MM-DD for other days.</p><p>'+(admin()?'Enter employee usernames in Owner. Blank Owner means your account. Blank Process uses the employee role.':'Leave Owner and Process blank to use your login and assigned process.')+'</p><a download="Vertex-Tasks.csv" href="data:text/csv;charset=utf-8,'+encodeURIComponent(sample)+'">Download CSV template</a><p><input type=file id=planFile accept=".xlsx,.csv"></p><small>Up to 200 tasks, 2 MB. Save appends tasks to the plan.</small><div id=planPreview></div>')
$('planFile').onchange=async e=>{
const f=e.target.files[0],box=$('planPreview')
box.replaceChildren()
if(!f)return
if(f.size>2000000)return alert('Maximum 2 MB')
try{
const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=()=>reject(Error('Cannot read file'));r.readAsDataURL(f)})
const parsed=await api({action:'TaskPreview',file:data})
if(!parsed||!box.isConnected||e.target.files[0]!==f)return
const rows=parsed.map(t=>{const owner=t.owner.toLowerCase()||s.name;return {...t,owner,process:t.process||processFor(owner),date:t.date||taskDate()}})
box.innerHTML=table(['Date','Employee','Process','Project','Task','Hours'],rows.map(t=>row([t.date,t.owner,t.process,t.project,t.title,t.hours].map(esc))))+'<button id=savePlan class=primary>Save '+rows.length+' tasks</button>'
$('savePlan').onclick=()=>saveTasks('PlanTasks',{rows},rows.every(t=>t.date===rows[0].date)?rows[0].date:'all').catch(err=>alert(err.message))
}catch(err){alert(err.message)}
}
}

function nextRef(rows,prefix){
 let n=rows.length+1
 while(rows.some(o=>o.id.toLowerCase()===prefix.toLowerCase()+String(n).padStart(4,'0')))n++
 return prefix+String(n).padStart(4,'0')
}
function registerEnquiry(state,a,extras,documents){
 const list=state.enquiries??=[]
 const id=a.id||nextRef(list,'ENQ-')
 if(![id,a.customer,a.panel].every(x=>typeof x==='string'&&x.trim()&&x.length<=160))throw Error('Enter customer and panel type')
 if(list.some(x=>x.id.toLowerCase()===id.toLowerCase()))throw Error('Duplicate enquiry number')
 const e={id,customer:a.customer,panel:a.panel,team:String(a.team||'Unassigned').slice(0,160),due:a.due||'',...extras,documents}
 list.unshift(e)
 return e
}
function confirmEnquiry(state,e,a){
 if(e.orderId||e.quote.status!=='Approved'||![true,'on'].includes(a.costAccepted)||![true,'on'].includes(a.timeAccepted))throw Error('Confirm both cost and duration')
 const id=nextRef([...state.orders,...(state.pending||[])],'PR-')
 const start=e.estimate.start>state.today?e.estimate.start:state.today
 const due=new Date(Date.parse(start)+Number(e.quote.days)*86400000).toISOString().slice(0,10)
 const order={...e,id,enquiryId:e.id,step:0,bom:[],design:'',note:'',dispatch:'',due,estimate:{...e.estimate,start},info:{...e.info,requestedDate:e.due,value:e.quote.cost,received:state.today}}
 e.orderId=id
 order.finance={status:'Pending'}
 ;(state.pending??=[]).unshift(order)
 return id
}
if(typeof module!=='undefined')module.exports={registerEnquiry,confirmEnquiry}
function enquiryBadge(){
 const count=(s.enquiries||[]).filter(e=>!e.orderId&&!['Approved','Customer declined'].includes(e.quote?.status)).length
 return '<span title="'+count+' open enquiries" aria-label="'+count+' open enquiries" style="display:inline-block;pointer-events:none;min-width:20px;text-align:center;padding:2px 5px;margin-left:5px;border-radius:14px;background:#b42318;color:white;box-shadow:0 0 0 1px white;font:600 12px/16px Arial">'+count+'</span>'
}
let selectedSource=''
function enquiriesView(){
const rows=s.enquiries||[]
const sourceBar='<h3 style="margin-top:18px">Order sources · open enquiries</h3><div class="row">'+['All',...orderSources].map((x,k)=>{
const count=rows.filter(e=>(!k||e.info.source===x)&&!e.orderId&&!['Customer declined','Approved'].includes(e.quote.status)).length
return '<button class="btn '+((selectedSource||'All')===x?'primary':'')+'" data-source="'+k+'">'+x+' ('+count+')</button>'}).join('')+'</div>'
return sourceBar+'<div class="row" style="margin-top:18px"><h2 style="margin:0">Enquiries '+esc(selectedSource)+'</h2><span class=spacer></span>'+((admin()||s.preview)?'<button class=btn id=batch>+ Multiple enquiries / CSV</button>':'')+''+((admin()||s.preview)?'<button id=addEnquiry class="btn primary">New enquiry'+enquiryBadge()+'</button>':'')+'</div><p class=note>Record the source, estimate cost and duration, then get MD approval. Confirm both terms to send the new order to Finance.</p><div class=tbl-wrap><table><thead><tr><th>Enquiry</th><th>Estimate & approval</th><th>Source</th><th>Customer / panel</th><th>Cost (₹)</th><th>Duration</th><th>New order</th></tr></thead><tbody>'+
(rows.map((e,i)=>selectedSource&&e.info.source!==selectedSource?'':'<tr><td class=mono>'+esc(e.id)+'</td><td>'+quoteBox(e,i)+'</td><td><button class=btn data-source="'+(orderSources.indexOf(e.info.source)+1)+'">'+esc(e.info.source)+'</button><div class=muted>'+esc(e.info.sourceDetail)+'</div></td><td>'+esc(e.customer)+'<div class=muted>'+esc(e.panel)+' × '+e.estimate.qty+'</div></td><td>'+(e.quote.cost?Number(e.quote.cost).toLocaleString('en-IN'):'—')+'</td><td>'+(e.quote.days?e.quote.days+' days':'—')+'</td><td>'+(e.orderId?'<button class=btn data-linked="'+i+'">'+esc(e.orderId)+'</button>':'Pending')+'</td></tr>').join('')||'<tr><td colspan=7>No enquiries yet. New enquiries appear here before they become orders.</td></tr>')+'</tbody></table></div>'
}
function batchInsert(state,rows,today,actor,prepare){
 if(!Array.isArray(rows)||!rows.length||rows.length>100)throw Error('Use 1 to 100 rows')
 const pending={enquiries:[...(state.enquiries||[])]}
 const ids=rows.map((r,i)=>{
 try{
 const data={id:r.id||'',customer:r.customer,panel:r.panel,source:r.source,sourceDetail:r.sourceDetail,qty:r.qty||1,verticals:1,priority:2,received:today,start:today}
 return registerEnquiry(pending,data,prepare(data,[],today,actor),[]).id
 }catch(err){throw Error('Row '+(i+1)+' — '+err.message)}
 })
 state.enquiries=pending.enquiries
 return ids
}
if(typeof module!=='undefined')module.exports.batchInsert=batchInsert
function batchForm(){
 const keys=['source','sourceDetail','customer','panel','qty','id']
 show('Multiple enquiries','<p>Choose one source for several enquiries, or specify a source per CSV row. Each row starts as Ongoing.</p><label>Default source<select id=batchSource><option value="">Select source</option>'+options(orderSources,selectedSource)+'</select></label><p><a href="data:text/csv;charset=utf-8,'+encodeURIComponent(keys.join(',')+'\r\n')+'" download="Enquiries.csv">Download CSV template</a></p><input type=file id=batchFile accept=".csv"><small>Use customer and panel for each enquiry. An optional unique ID prevents repeat imports. Other requires source details. Default quantity and verticals are 1.</small><form id=batchForm><div id=batchRows></div>'+btn('＋ Add another enquiry','batchRow()')+'<button class=primary>Save enquiries</button></form>')
 batchRow();batchRow()
 $('batchFile').onchange=async e=>{
 try{const f=e.target.files[0];if(!f)return
 if(f.size>200000)throw Error('Use a CSV under 200 KB')
 const rows=importOrderCSV(await f.text(),true)
 if(rows.length>100||rows.some(r=>r.source&&!orderSources.some(x=>x.toLowerCase()===r.source.toLowerCase())||!r.customer||!r.panel||Object.keys(r).some(k=>!keys.includes(k))))throw Error('Use the multiple enquiries CSV template with customer and panel in each row. Maximum 100 rows.')
 $('batchRows').replaceChildren();rows.forEach(batchRow)
 }catch(err){alert(err.message)}}
 bind('batchForm',async()=>{
 const rows=[...$('batchRows').children].map(el=>Object.fromEntries(keys.map(k=>[k,el.querySelector('[name='+k+']').value.trim()]))).filter(r=>r.customer||r.panel||r.sourceDetail||r.id)
 for(const r of rows)r.source=r.source||$('batchSource').value
 if(s.preview)batchInsert(s,rows,s.today,'Demo planner',prepareIntake)
 else if(!await api({action:'BatchEnquiry',rows}))return
 selectedSource=rows.every(r=>r.source===rows[0].source)?rows[0].source:''
 $('pop').close()
 if(s.preview)go('Enquiries');else await load()
 })
}
function batchRow(r={}){
 const source=orderSources.find(k=>k.toLowerCase()===r.source?.toLowerCase())
 if(r.source&&!source)throw Error('Unknown source: '+r.source)
 $('batchRows').insertAdjacentHTML('beforeend','<section class=ordergrid><label>Source<select name=source><option value="">Use default</option>'+options(orderSources,source)+'</select></label>'+field('Source details','sourceDetail',r.sourceDetail,'text',false)+field('Customer','customer',r.customer,'text',false)+field('Panel type','panel',r.panel,'text',false)+field('Quantity','qty',r.qty||1,'number',false)+field('Enquiry ID (optional)','id',r.id,'text',false)+'<button type=button onclick="this.parentElement.remove()">Remove row</button></section>')
}
function financeView(){
 const rows=s.pending||[]
 return '<h2>New orders</h2><p class=note>Customer confirmed. Finance must approve before order details can be filled.'+(s.preview?' Demo only. Try Finance approval here.':'')+'</p><div class=tbl-wrap><table><thead><tr><th>PR number</th><th>Finance approval</th><th>Order details</th><th>Customer</th><th>Cost (₹)</th><th>Period</th><th>Source</th></tr></thead><tbody>'+ (rows.map((o,i)=>'<tr><td class=mono>'+esc(o.id)+'</td><td><button class="btn" data-finance="'+i+'">'+esc(o.finance.status)+'</button><div class=note>'+esc(o.finance.reason)+'</div></td><td>'+(o.finance.status==='Approved'?'<button class="btn primary" data-fill="'+i+'">Fill order details</button>':'Locked')+'</td><td>'+esc(o.customer)+'</td><td>'+esc(o.quote.cost)+'</td><td>'+esc(o.quote.days)+' days</td><td>'+esc(o.info.source)+'</td></tr>').join('')||'<tr><td colspan=7>No confirmed enquiries waiting for Finance or order details.</td></tr>')+'</tbody></table></div>'
}
function financeDialog(i){
 const o=s.pending[i],can=(s.preview||s.role==='Finance')&&o.finance.status!=='Approved'
 show('Finance approval · '+o.id,'<h2>'+esc(o.customer)+'</h2><p>'+esc(o.panel)+' × '+o.estimate.qty+' · ₹'+esc(o.quote.cost)+' · '+esc(o.quote.days)+' calendar days</p>'+tag(o.finance.status)+' '+esc(o.finance.by)+'<p>'+esc(o.finance.reason)+'</p>'+(can?form('financeForm','<label>Decision<select name=status required><option value="">Select decision</option><option>Approved</option><option>On hold</option></select></label><label>Remarks (required for hold)<textarea name=reason maxlength=500></textarea></label>','Save finance decision'):'<small>Only Finance can approve a pending order.</small>'))
 if(can)bind('financeForm',async a=>{
 if(a.status==='On hold'&&!a.reason.trim())throw Error('Enter a hold reason')
 if(s.preview){o.finance={...a,by:'Demo Finance'};if(a.status==='Approved')s.reviews.unshift(reviewProjects(s,s).find(x=>x.id===o.id));$('pop').close();render();return}
 if(await api({...a,id:o.id,action:'Finance'}))await load()
 })
}

const orderSources=['Tender','Key Client','Marketing Person','MD Sir','Other']
const orderFields={requestedDate:'Original requested date',source:'Order received through',sourceDetail:'Source details',po:'Customer PO number',poDate:'PO date',received:'Order received',project:'Project / site',contact:'Buyer contact',phone:'Phone',email:'Email',gst:'GSTIN',billing:'Billing address',delivery:'Delivery address',requirements:'Buyer requirements',specs:'Panel ratings, enclosure, make & specifications',incharge:'Project incharge',designDue:'Design deadline',approval:'Customer drawing approval',inspection:'Inspection / FAT',value:'Order value (INR)',payment:'Payment terms',packing:'Packing & dispatch instructions',notes:'Other notes'}
const orderFiles={poFile:'Customer PO',boq:'BOQ / material list',draw:'Buyer drawings',technical:'Technical specifications',other:'Other documents'}
function prepareIntake(a,people,today,actor='Demo planner'){
 const date=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v
 const info={}
 for(const k of Object.keys(orderFields)){
 const v=a[k]??''
 if(typeof v!=='string'||v.length>4000)throw Error('Check '+orderFields[k])
 info[k]=v.trim()}
 if(!orderSources.includes(info.source))throw Error('Choose how the order was received')
 if(info.source==='Other'&&!info.sourceDetail)throw Error('Specify the other source')
 const valid=(v,n)=>Number.isInteger(+v)&&+v>=1&&+v<=n
 if(!valid(a.qty,1000)||!valid(a.verticals,1000)||!valid(a.priority,3))throw Error('Check quantity, verticals and priority')
 if(![a.received,a.start].every(date)||[a.due,a.poDate,a.designDue].some(v=>v&&!date(v)))throw Error('Check order dates')
 if(a.due&&(a.received>a.due||a.start>a.due||a.designDue>a.due))throw Error('Check dates against the customer deadline')
 if(a.owner&&!people.some(u=>u.name===a.owner&&u.role==='Electrical design'))throw Error('Select an electrical designer')
 if(info.value&&!(Number.isFinite(+info.value)&&+info.value>=0))throw Error('Check order value')
 const quote=quoteTransition({step:0},{event:a.submitMD?'submit':'draft',cost:a.cost,days:a.days,note:a.quoteNote},{admin:true,name:actor})
 return {quote,info,owner:a.owner||'',estimate:{qty:+a.qty,verticals:+a.verticals,priority:+a.priority,start:a.start,percent:0,step:0}}
}
if(typeof module!=='undefined')module.exports={prepareIntake,orderFiles}
const csvKeys=['source','sourceDetail','id','customer','po','poDate','received','panel','qty','verticals','priority','team','due','start','project','contact','phone','email','delivery','requirements','incharge']
function importOrderCSV(text,multiple=false){
 const rows=[[]];let quoted=false,val=''
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 for(let i=0;i<=text.length;i++){
 const c=text[i]??'\n'
 if(c==='"'){if(quoted&&text[i+1]==='"'){val+='"';i++}else quoted=!quoted}
 else if(!quoted&&(c===','||c==='\n')){rows.at(-1).push(val.trim());val='';if(c==='\n')rows.push([])}
 else val+=c}
 const data=rows.filter(r=>r.some(Boolean))
 if(quoted||data.length<2||(!multiple&&data.length!==2)||data.slice(1).some(r=>r.length!==data[0].length)||!data[0].every(k=>csvKeys.includes(k)))throw Error('Use the CSV template with one order row.')
 const parsed=data.slice(1).map(r=>Object.fromEntries(data[0].map((k,i)=>[k,r[i]])));return multiple?parsed:parsed[0]
}
function focusPlan(){
 const section=$('costPlan').closest('section')
 $('pop').scrollTop+=section.getBoundingClientRect().top-$('pop').getBoundingClientRect().top-16
}
function createOrder(){
 show('New enquiry',form('entryEnq','<label>Enquiry source<select name=source required><option value="">Select source</option>'+options(orderSources,selectedSource)+'</select></label>'+field('Source details (required for Other)','sourceDetail','','text',false)+field('Customer company','customer')+field('Panel type','panel')+field('Quantity','qty',1,'number')+'<label>Buyer requirements<textarea name=requirements maxlength=4000></textarea></label><section class=row><b>Cost estimation & time period</b>'+tag('Ongoing','hold')+'</section><label>Estimated cost (₹)<input type=number step=0.01 min=0.01 name=cost></label>'+field('Project period (calendar days)','days','','number',false)+'<small>Save as Ongoing. Submit for MD approval when both estimates are ready.</small>','Save enquiry'))
 bind('entryEnq',async a=>{
 Object.assign(a,{start:s.today,received:s.today,priority:2,verticals:1,files:[]})
 const extra=prepareIntake(a,[],s.today)
 selectedSource=a.source
 if(s.preview){registerEnquiry(s,a,extra,[]);$('pop').close();go('Enquiries');openQuote(0,true);return}
 const d=await api({...a,action:'Enquiry'})
 if(d){tab='Enquiries';await load(null,()=>openQuote(s.enquiries.findIndex(x=>x.id===d.id),true))}
 })
}
function fillOrder(i){
 const pending=s.pending[i]
 if(pending.finance.status!=='Approved')return
 const f=(k,type='text',val='',req=false)=>field(orderFields[k]+(req?' *':''),k,val,type,req)
 const area=k=>'<label class=wide>'+orderFields[k]+'<textarea name="'+k+'" rows=2 maxlength=4000></textarea></label>'
 const group=(t,body)=>'<section><h2>'+t+'</h2><div class=ordergrid>'+body+'</div></section>'
 const pick=(title,k,xs)=>'<label>'+title+'<select name='+k+'>'+options(xs)+'</select></label>'
 show('New order details · '+pending.id,form('create',
 '<p>'+tag('Finance approved','good')+' '+esc(pending.customer)+' · '+esc(pending.panel)+' × '+pending.estimate.qty+' · '+esc(pending.info.source)+' · ₹'+esc(pending.quote.cost)+' · '+esc(pending.quote.days)+' days</p>'+
 group('01   Order documents','<div class=wide><a download="Vertex-order.csv" href="data:text/csv;charset=utf-8,'+encodeURIComponent(csvKeys.join(',')+'\r\n')+'">Download CSV template</a><label>Fill form from one CSV row (optional)<input type=file id=csvOrder accept=".csv"></label><small id=csvMsg>Use YYYY-MM-DD for dates. Review imported values before saving.</small></div>'+
 Object.entries(orderFiles).map(([k,t])=>'<label>'+t+'<input type=file multiple name="'+k+'" accept=".xlsx,.csv,.png,.jpg,.jpeg,.dwg,.dxf,.docx"></label>').join('')+
 '<small class=wide>Attachments only. Excel, CSV, JPG, PNG, DWG, DXF or DOCX. Up to 10 MB per file, 25 MB total.</small>')+
 group('02   Customer & enquiry',field('PR number','id','','text',false)+field('Customer company *','customer')+f('po')+f('poDate','date')+field('Order confirmed','received',s.today,'date')+f('project')+f('contact')+f('phone','tel')+f('email','email')+f('gst')+area('billing')+area('delivery'))+
 group('03   Panel & buyer requirements',field('Panel type * (MCC, PCC, APFC, PLC, VFD, LTDB)','panel')+field('Panel quantity *','qty',1,'number')+field('Verticals per panel *','verticals',1,'number')+field('Priority * (1 urgent, 2 normal, 3 low)','priority',2,'number')+area('requirements')+area('specs'))+
 group('04   Planning & approval',
field('Responsible team *','team')+f('incharge')+'<label>Electrical design owner<select name=owner><option value="">Assign later</option>'+options((s.users||[]).filter(u=>u.role==='Electrical design').map(u=>u.name))+'</select></label>'+f('designDue','date')+field('Earliest production date *','start',s.today,'date')+field('Customer deadline *','due','','date')+pick(orderFields.approval,'approval',['To confirm','Required','Not required'])+pick(orderFields.inspection,'inspection',['To confirm','Internal only','Customer FAT','Third-party inspection']))+
 group('05   Commercial & dispatch',f('value')+f('payment')+area('packing')+area('notes'))+'<div id=orderMsg role=alert></div>','Save order details'))
 const el=$('create')
 const prefill={...pending.info,...pending.estimate,id:pending.id,customer:pending.customer,panel:pending.panel,team:pending.team==='Unassigned'?'':pending.team,due:pending.due,owner:pending.owner||''}
 for(const [k,v] of Object.entries(prefill)){const input=el.elements.namedItem(k);if(input&&v)input.value=v}
 for(const k of ['id','customer','panel','qty','requirements','value','received'])el.elements.namedItem(k).readOnly=true
 $('csvOrder').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>100000)throw Error('Use a single order CSV under 100 KB')
 for(const [k,v] of Object.entries(importOrderCSV(await file.text())))if(v&&el.elements.namedItem(k)&&!el.elements.namedItem(k).readOnly)el.elements.namedItem(k).value=v
 $('csvMsg').textContent='Imported. Please verify dates, quantities and customer details.'}catch(err){$('csvMsg').textContent=err.message}}
 bind('create',async a=>{
 const submit=el.querySelector('button.primary');submit.disabled=true
 try{
 for(const k of Object.keys(orderFiles))delete a[k]
 for(const k in a)if(typeof a[k]==='string')a[k]=a[k].trim()
 Object.assign(a,{source:pending.info.source,sourceDetail:pending.info.sourceDetail})
 const extras=prepareIntake(a,s.users,s.today)
 
 const files=[];let size=0
 for(const k of Object.keys(orderFiles))for(const f of el.elements.namedItem(k).files){
 size+=f.size
 if(f.type==="application/pdf"||!f.size||f.size>1e7||size>25e6||files.length>=20||!/[.](xlsx|csv|png|jpe?g|dwg|dxf|docx)$/i.test(f.name))throw Error('Check file format, size and count (max 20).')
 files.push({kind:k,name:f.name,data:await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=()=>no(Error('Cannot read file'));r.readAsDataURL(f)})})}
 if(s.preview){
 s.orders.unshift({...pending,...extras,notice:crypto.randomUUID(),releasedAt:new Date().toISOString(),quote:pending.quote,team:a.team,due:a.due,documents:[...pending.documents,...files]});s.pending.splice(i,1);$('pop').close();go('Sales orders');orderInfo(0);return}
 const d=await api({...a,files,action:'Finalize'})
 if(d){tab=admin()?'Sales orders':'New orders';await load(null,()=>admin()?orderInfo(s.orders.findIndex(x=>x.id===d.id)):alert('Order details saved and Design team notified for '+d.id))}
 }catch(err){el.querySelector('#orderMsg').textContent=err.message}finally{submit.disabled=false}
 })
}
function orderInfo(i){
 const o=s.orders[i],details={Customer:o.customer,Panel:o.panel,Quantity:o.estimate?.qty||1,Verticals:o.estimate?.verticals||1,Priority:o.estimate?.priority||2,Team:o.team,Deadline:o.due,'Production start':o.estimate?.start}
 for(const [k,v] of Object.entries(o.info||{}))if(v)details[orderFields[k]]=v
 show(o.id+' / Order details',(s.preview&&o.notice?btn('View design inbox','demoInbox()','primary'):'')+btn('Open project','detail('+i+')')+((admin()||s.preview)?btn('Planning & approval · '+(o.quote?.status||'Ongoing'),'openQuote('+i+')','primary'):'')+'<h2>Documents</h2>'+((o.documents||[]).map((f,j)=>'<section>'+orderFiles[f.kind]+' '+btn('↓ '+f.name,'getOrderFile('+i+','+j+')')+'</section>').join('')||'No attachments')+'<h2>Order information</h2>'+Object.entries(details).map(([k,v])=>'<section style="overflow-wrap:anywhere;white-space:pre-wrap"><small>'+esc(k)+'</small>'+esc(v)+'</section>').join(''))
}
async function getOrderFile(i,j,enq=false){
 const f=(enq?s.enquiries:s.orders)[i].documents[j]
 let blob
 if(s.preview)blob=new Blob([Uint8Array.from(atob(f.data),x=>x.charCodeAt(0))])
 else{const r=await fetch('/order-file/'+f.ref,{headers:{authorization:token}});if(!r.ok)return alert('File unavailable. Check access.');blob=await r.blob()}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

function quoteTransition(o,a,user){
 const q=o.quote||{status:'Ongoing'}, from=q.status
 const rules={
  'Ongoing':{draft:'Ongoing',submit:'Pending MD approval'},
  'Pending MD approval':{approve:'MD approved',return:'Ongoing'},
  'MD approved':{sent:'Awaiting customer',revise:'Ongoing'},
  'Awaiting customer':{accept:'Approved',revise:'Ongoing',reject:'Customer declined'},
  'Customer declined':{revise:'Ongoing'}
 }
 const md=['approve','return'].includes(a.event)
 if(md?user.role!=='MD approval':!user.admin)throw Error('This action requires '+(md?'the MD approval role':'full access'))
 const status=Object.hasOwn(rules[from]||{},a.event)?rules[from][a.event]:null
 if(!status||o.step===12)throw Error('This action is unavailable')
 let cost=q.cost,days=q.days
 if(from==='Ongoing'){
  cost=String(a.cost??'').trim();days=String(a.days??'').trim()
  if(cost&&(!/^\d{1,12}(\.\d{1,2})?$/.test(cost)||Number(cost)<=0))throw Error('Enter a positive cost in INR')
  if(days&&(!/^\d{1,4}$/.test(days)||Number(days)<1))throw Error('Enter the duration in whole days')
  if(a.event==='submit'&&(!cost||!days))throw Error('Enter cost and project duration before submitting')
 }
 const note=String(a.note||'').trim()
 if(note.length>500||(!note&&['return','revise','reject'].includes(a.event)))throw Error('Enter a reason, up to 500 characters')
 const record={status,cost,days,note,by:user.name,time:new Date().toISOString(),event:a.event}
 return {...record,history:[record,...q.history||[]]}
}
if(typeof module!=='undefined')module.exports.quoteTransition=quoteTransition
function quoteBox(o,i){
 const status=o.quote?.status||(o.step===12?'Not recorded':'Ongoing')
 const color=status==='Approved'?'p-ok':status==='Customer declined'?'p-bad':'p-warn'
 return '<button class="btn" style="padding:4px;border-color:var(--line)" data-quote="'+i+'"><span class="pill '+color+'">'+esc(status)+'</span></button>'
}
function openQuote(i,enq=false){
 const o=(enq?s.enquiries:s.orders)[i],q=o.quote||{status:o.step===12?'Not recorded':'Ongoing'}
 const edit=s.preview||admin(),md=s.preview||s.role==='MD approval'
 const actions=({'Ongoing':edit?[['draft','Save ongoing'],['submit','Submit for MD approval']]:[],
 'Pending MD approval':md?[['approve','MD approve'],['return','Return for revision']]:[],
 'MD approved':edit?[['sent','Mark sent to customer'],['revise','Revise estimate']]:[],
 'Awaiting customer':edit?[['accept','Customer agreed'],['revise','Changes requested'],['reject','Customer declined']]:[],
 'Customer declined':edit?[['revise','Revise estimate']]:[]})[q.status]||[]
 const editable=q.status==='Ongoing'&&edit
 const cost=q.cost?'₹'+Number(q.cost).toLocaleString('en-IN'):'Pending'
 const days=q.days?q.days+' calendar days':'Pending'
 show(o.id+' / '+o.customer,'<h2>Cost estimation & project duration</h2>'+tag(q.status,q.status==='Approved'?'good':'hold')+'<p>Source · '+esc(o.info?.source||'Not recorded')+'</p>'+
 (s.preview?'<small>Demo only. Try both roles here. Refresh resets sample changes.</small>':'')+
 (enq?'<p>'+esc(o.panel)+' × '+o.estimate.qty+' · '+esc(o.info?.requirements)+'</p>'+(o.documents||[]).map((f,j)=>btn(f.name,'getOrderFile('+i+','+j+',true)')).join(' '):'')+
 '<form id=quotation>'+ (enq&&edit&&q.status==='Awaiting customer'?'<p>Confirm only after the customer accepts both terms.</p><div><label><input style="width:auto;display:inline" type=checkbox name=costAccepted> Customer accepts ₹'+Number(q.cost).toLocaleString('en-IN')+'</label><label><input style="width:auto;display:inline" type=checkbox name=timeAccepted> Customer accepts '+esc(q.days)+' calendar days</label></div>':'')+(editable?'<label>Estimated cost (₹)<input type=number name=cost min=0.01 step=0.01 value="'+esc(q.cost)+'"></label>'+field('Project duration (calendar days)','days',q.days,'number',false):'<section class=row><b>'+cost+'</b><b>'+days+'</b></section>')+
 (actions.length?'<label>Remarks / decision reference<textarea name=note maxlength=500 rows=2></textarea></label><small>Record actual decisions only. No email is sent. Revision or rejection requires a reason.</small><div class=row>'+actions.map(([event,label])=>'<button type=submit value="'+event+'" class="'+(['draft','return','revise','reject'].includes(event)?'':'primary')+'"> '+(event==='accept'&&enq?'Confirm order for Finance':label)+'</button>').join('')+'</div>':'')+'</form>'+
 (q.history?.length?'<h2>Decision history</h2>'+q.history.map(h=>'<section><b>'+esc(h.status)+'</b> · '+esc(h.by)+'<small>'+new Date(h.time).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' · ₹'+esc(h.cost||'—')+' / '+esc(h.days||'—')+' days</small>'+esc(h.note)+'</section>').join(''):''))
 $('quotation').onsubmit=async e=>{
 e.preventDefault()
 if(!e.submitter)return
 const a={action:enq?'EnquiryQuote':'Quote',id:o.id,event:e.submitter.value,...Object.fromEntries(new FormData(e.target))}
 if(enq&&a.event==='accept'&&(!a.costAccepted||!a.timeAccepted))return alert('Confirm both cost and duration')
 function finish(id){
 if(id){$('pop').close();go('New orders')}
 else openQuote(i,enq)
 }
 try{
 if(s.preview){
 const isMD=['approve','return'].includes(a.event)
 o.quote=quoteTransition(o,a,{name:isMD?'Demo MD':'Demo planner',role:isMD?'MD approval':'Full access',admin:!isMD})
 const created=enq&&a.event==='accept'?confirmEnquiry(s,o,a):null
 render();finish(created)
 }else{const d=await api(a);if(d)await load(null,()=>finish(d.orderId))}
 }catch(err){alert(err.message)}
 }
}

const reviewLabels=['General notes','GA','IGA','SLD','Schematic diagram','BOM']
const teamRoutes={Purchase:[5],Mechanical:[1,2,0,3,4],Assembly:[3,4,1,2,0,5]}
function teamPackets(projects,u){
 const teams=Object.keys(teamRoutes).filter(t=>u.admin||u.preview||u.role===t)
 return projects.filter(o=>reviewCount(o)===6).flatMap(o=>teams.map(team=>({
 team,id:o.id,customer:o.customer,panel:o.panel,due:o.due,released:o.history[0].time,
 files:teamRoutes[team].map(k=>{
 const {name,ref,rev}=reviewLast(o,k)
 return {k,name,ref,rev}
 })
 }))).sort((a,b)=>b.released.localeCompare(a.released))
}
function packets(){return workflowPackets}
function packetList(hit){
 const items=packets()
 $('grid').innerHTML='<div class=pad>All six documents approved · Only the latest client-approved revisions are available here.</div>'+
 Object.keys(teamRoutes).filter(t=>s.preview||s.admin||s.role===t).map(t=>{
 const rows=items.map((p,i)=>p.team!==t||!hit([p.id,p.customer,p.panel,t])?null:row([
 '<b>'+esc(p.id)+'</b><small>'+esc(p.customer)+' · '+esc(p.panel)+'</small>',
 esc(p.due),tag('Released','good')+'<small>'+esc(new Date(p.released).toLocaleString('en-IN'))+'</small>',
 p.files.map((f,j)=>btn(reviewLabels[f.k]+' · R'+f.rev+' ↓','packetDownload('+i+','+j+')')).join(' ')
 ])).filter(Boolean)
 return '<div class=pad><h3>'+t+' · '+rows.length+'</h3>'+teamRoutes[t].map(k=>reviewLabels[k]).join(' / ')+'</div>'+table(['Project','Due','Released together','Download approved files'],rows)
 }).join('')
}
function packetDownload(i,j){const link=packets()[i].files[j].url;if(link){location.href=link;return}const f=packets()[i].files[j].file;if(f){const a=document.createElement("a");a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);return}return reviewFile(packets()[i].files[j])}
if(typeof window!=='undefined')setInterval(async()=>{
 if(!s?.packets||s.preview||s.admin||tab!=='Team inbox'||$('pop').open)return
 const old=s
 try{
 const next=await api()
 if(s===old&&next?.packets&&tab==='Team inbox'&&!$('pop').open&&next.version!==s.version){s=next;list()}
 }catch{}
},10000)
function reviewAccess(u,k){
 return u.admin||u.preview||(k===5?u.role==='BOM preparation':['Electrical design','Design approval'].includes(u.role))
}
function reviewProjects(state,u){
 return [...state.pending||[],...state.orders].filter(o=>o.finance?.status==='Approved'&&o.step<2).map(o=>({
 id:o.id,customer:o.customer,panel:o.panel,due:o.due,requirements:o.info?.requirements,
 budget:reviewAccess(u,5)?o.quote?.cost:null,history:o.history||[]
 }))
}
function reviewLast(o,k){return o.history?.find(h=>h.k===k)}
function reviewCount(o){return reviewLabels.filter((_,k)=>reviewLast(o,k)?.status==='Approved').length}
function reviewChange(o,u,a,store){
 const {k,status,note='',file}=a
 if(!Number.isInteger(k)||!reviewLabels[k]||!reviewAccess(u,k))throw Error('Team access required')
 const prev=reviewLast(o,k)
 if(typeof note!=='string'||note.length>1000)throw Error('Check comment')
 const h={...prev,k,status,note:note.trim(),by:u.name,time:new Date().toISOString()}
 if(status==='Ready'){
 if(prev&&prev.status!=='Changes requested')throw Error('Record the change request first')
 const ext=k===5?/\.(xlsx|csv)$/i:/\.(pdf|dwg|dxf|png|jpe?g|docx)$/i
 if(typeof file?.name!=='string'||file.name.length>240||!ext.test(file.name)||typeof file.data!=='string'||!file.data.length||file.data.length>13333336)throw Error('Check file format and size')
 h.rev=(prev?.rev||0)+1
 h.extra=prev&&a.price==='Extra charge'?Number(a.extra):0
 if(prev&&(!['Within budget','Extra charge'].includes(a.price)||(a.price==='Extra charge'&&(!Number.isSafeInteger(Math.round(h.extra*100))||h.extra<=0||Number(h.extra.toFixed(2))!==h.extra))))throw Error('Enter a valid positive extra charge in INR')
 h.name=file.name;h.ref=store(file.data)
 }else if(status==='Changes requested'){
 if(!['Sent','Approved','Ready'].includes(prev?.status)||!h.note)throw Error('Enter client change details')
 }else if(!(status==='Sent'&&prev?.status==='Ready'||status==='Approved'&&prev?.status==='Sent'))throw Error('Check current revision status')
 ;(o.history??=[]).unshift(h)
}
if(typeof module!=='undefined')module.exports={teamRoutes,teamPackets,reviewChange,reviewAccess,reviewProjects,reviewLabels}
function reviewList(hit){
 const money=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2})
 $('grid').innerHTML='<div class=pad>Finance approved · Design and Cost Estimation work in parallel. Record client responses here. Share files with the client manually. All six approvals release files to Purchase, Mechanical and Assembly together.'+(s.preview?' Demo changes reset on refresh.':'')+'</div>'+s.reviews.map((o,i)=>{
 if(!hit([o.id,o.customer,o.panel]))return ''
 const n=reviewCount(o),total=reviewLabels.reduce((v,_,k)=>v+(reviewLast(o,k)?.extra||0),0)
 return '<div class=pad><h3>'+esc([o.id,o.customer,o.panel].join(' · '))+' &nbsp; '+tag(n===6?'Client approved · Released to all 3 teams':n+'/6 approved')+'</h3>'+esc(o.requirements)+'<p>Due '+esc(o.due)+(o.budget?' · Project budget '+money(o.budget):'')+' · Extra charges on latest revisions '+money(total)+'</p></div>'+
 table(['Document','Team','Revision','Client review','Extra cost','Action'],reviewLabels.map((label,k)=>{
 const h=reviewLast(o,k)
 return row(['<b>'+label+'</b>',k===5?'Cost Estimation':'Design',h?'R'+h.rev:'—',tag(h?.status||'In preparation',h?.status==='Changes requested'?'hold':''),h?money(h.extra):'—',btn(reviewAccess(s,k)?(!h?'Upload':h.status==='Changes requested'?'Revise':'Review'):'View','reviewOpen('+i+','+k+')','primary')])
 }))
 }).join('')+(!s.reviews.length?'<div class=pad>Waiting for Finance approval</div>':'')
}
async function reviewDownload(i,j){
 return reviewFile(s.reviews[i].history[j])
}
async function reviewFile(h){
 const r=await fetch(s.preview?'data:application/octet-stream;base64,'+h.ref:'/review-file/'+h.ref,{headers:s.preview?{}:{authorization:token}})
 if(!r.ok)return alert('Unable to download')
 const link=document.createElement('a');link.href=URL.createObjectURL(await r.blob());link.download=h.name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function reviewOpen(i,k){
 const o=s.reviews[i],h=reviewLast(o,k),upload=!h||h.status==='Changes requested'
 const actions=upload?['Ready']:h.status==='Ready'?['Sent','Changes requested']:h.status==='Sent'?['Approved','Changes requested']:['Changes requested']
 const labels={Ready:'Save revision',Sent:'Record sent to client',Approved:'Record client approval','Changes requested':'Record client changes'}
 const body=(upload?'<label>Revision '+((h?.rev||0)+1)+' · Max 10 MB<input required type=file name=file accept="'+(k===5?'.xlsx,.csv':'.pdf,.dwg,.dxf,.png,.jpg,.jpeg,.docx')+'"></label>'+(h?'<label>Cost for this document<select name=price required><option value="">Choose budget impact</option>'+options(['Within budget','Extra charge'])+'</select></label><label hidden id=extraLabel>Total extra for this document, replacing prior amount (₹)<input type=number min=0.01 step=0.01 name=extra disabled></label>':''):'<label>Client status<select name=status>'+actions.map(x=>'<option value="'+x+'">'+labels[x]+'</option>').join('')+'</select></label>')+
 '<label>Comments or client reference (required for changes)<textarea name=note maxlength=1000></textarea></label>'
 show(o.id+' · '+reviewLabels[k],(h?'<p>R'+h.rev+' · '+esc(h.status)+' · ₹'+h.extra+' extra · '+esc(h.note)+'</p>':'')+(reviewAccess(s,k)?form('reviewForm',body,upload?'Save revision':'Save status'):'')+
 '<h3>Revision history</h3>'+o.history.map((x,j)=>x.k!==k?'':'<p>'+btn(x.name,'reviewDownload('+i+','+j+')')+' R'+x.rev+' · '+esc(x.status)+' · ₹'+x.extra+' extra<br>'+esc(x.note)+'<small>'+esc(x.by+' · '+new Date(x.time).toLocaleString())+'</small></p>').join(''))
 if(!reviewAccess(s,k))return
 const f=$('reviewForm')
 if(f.elements.price)f.elements.price.onchange=()=>{const on=f.elements.price.value==='Extra charge';$('extraLabel').hidden=f.elements.extra.disabled=!on;f.elements.extra.required=on}
 bind('reviewForm',async a=>{
 if(upload){
 const file=a.file
 if(!file.size||file.size>1e7)throw Error('Choose a file up to 10 MB')
 const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)})
 a.file={name:file.name,data};a.status='Ready'
 }
 Object.assign(a,{action:'Review',id:o.id,k})
 if(s.preview){reviewChange(o,s,a,x=>x);$('pop').close();render()}
 else if(await api(a))await load()
 })
}

const multipliers={"MCC": {"WIR": 1.3}, "PCC": {"BB": 2.2, "WIR": 0.6, "ASM": 1.3}, "APFC": {"WIR": 0.8}, "PLC": {"WIR": 1.8, "BB": 0.2, "TST": 1.5}, "VFD": {"WIR": 1.1, "TST": 1.2}, "LTDB": {"WIR": 0.7}}
const stations=['Fabrication','Powder coating','Busbar','Assembly','Wiring','Testing / FAT','Packing & dispatch']
const codes=['SMF','PC','BB','ASM','WIR','TST','DSP'],colors=['#3167c5','#8f65d0','#bf7234','#108578','#1388af','#b74e7c','#495a72']
const settings=()=>s.capacity||{hours:8,eff:85,holidays:[],lines:[10,3,5,10,16,4,2].map((hpv,i)=>({hpv,crew:[6,3,3,7,7,3,3][i],limit:[3,2,2,3,3,2,2][i]}))}
const shortDate=d=>d?new Date(d).toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short'}):'Unscheduled'
const estimate=o=>({qty:1,verticals:1,priority:2,start:s.today,...o.estimate,percent:o.estimate?.step===o.step?o.estimate.percent:0})
function forecast(){
const cfg=settings(),days=[],unit=cfg.hours*cfg.eff/100
for(let d=s.today;days.length<260;d=shiftDay(d,1))if(new Date(d).getUTCDay()&&!cfg.holidays.includes(d))days.push(d)
const loads=cfg.lines.map(()=>days.map(()=>0)),caps=cfg.lines.map(x=>x.crew*unit)
const supply=new Map(Object.keys(s.stock).map(k=>[k,{stock:free(k),orders:(s.purchases||[]).filter(p=>p.item===k&&p.left>0).map(p=>({...p})).sort((a,b)=>a.eta.localeCompare(b.eta))}]))
const jobs=s.orders.map((o,i)=>({o,i,...estimate(o)})).filter(j=>j.o.step<12).sort((a,b)=>a.priority-b.priority||a.o.due.localeCompare(b.o.due))
const needs=[]
for(const j of jobs){
const o=j.o
let ready=j.start
j.short=false;j.warnings=[];j.bars=[]
for(const b of o.bom){
if(b.state!=='Required')continue
const v=supply.get(b.item),stock=Math.min(v.stock,b.qty);v.stock-=stock
let buy=b.qty-stock,eta='',ordered=0
for(const p of v.orders){const take=Math.min(buy,p.left);if(!take)continue;buy-=take;p.left-=take;ordered+=take;eta=p.eta;if(eta>ready)ready=eta}
if(buy)j.short=true
needs.push({item:b.item,j,qty:b.qty,stock,buy,ordered,eta})}
if(j.short)j.warnings.push('Material shortage')
if(o.note)j.warnings.push(o.note)
if(!o.bom.length)j.warnings.push('BOM pending')
if(o.step<2||o.revisions?.[0]&&!o.revisions[0].approved)j.warnings.push('Design pending')
if([9,10].includes(o.step))j.warnings.push(stage(o)+' pending')
const report=s.daily?.find(x=>x.id===o.id&&x.stage===stage(o)&&x.name===o.owner)
if(report?.status==='Behind')j.warnings.push(report.reason)
if(j.short||o.note)continue
const idx=days.findIndex(x=>x>=ready),ends=[]
for(let k=0;k<7;k++){
const line=cfg.lines[k],step=[3,4,5,6,7,8,11][k]
if(o.step>(k===5?10:step)){ends.push(-1);continue}
const earliest=Math.max(idx===-1?260:idx,...[[],[0],[],[1,2],[3],[4],[5]][k].map(x=>ends[x]+1))
const factor=multipliers[o.panel.toUpperCase()]?.[codes[k]]||1
let left=line.hpv*factor*j.qty*j.verticals*(step===o.step||k===5&&o.step>8?1-j.percent/100:1),d=earliest
for(;d<260&&left>0.000001;d++){
const take=Math.min(left,caps[k]-loads[k][d],line.limit*unit)
if(take>0.000001){loads[k][d]+=take;left-=take;j.bars.push({k,d,h:take})}}
ends.push(left>0.000001?260:d-1)
}
j.finish=days[ends[6]]
if(!j.finish)j.warnings.push('Beyond horizon')
j.late=j.finish>o.due
}
return {days,loads,caps,jobs,needs}}
const jobLabel=j=>'<b>'+esc(j.o.id)+'</b> '+tag(j.o.panel)+'<small>'+esc(j.o.customer)+'</small>'
const forecastTag=j=>tag(shortDate(j.finish),!j.finish?'hold':j.late?'bad':j.warnings.length?'hold':'good')
const bar=(pct,color)=>'<div style="background:#eaf0f6;height:7px;border-radius:6px;overflow:hidden;margin:6px 0"><div style="height:100%;background:'+color+';width:'+Math.min(pct,100)+'%"></div></div>'
let ganttOffset=0
function plannerView(hit){
const {days,loads,caps,jobs,needs}=forecast(),cfg=settings(),grid=$('grid'),title=$('title'),more=$('more'),summary=$('summary')
const match=j=>hit([j.o.id,j.o.customer,j.o.panel,j.o.owner,stage(j.o),...j.warnings].join(' '))
const hours=(k,w)=>loads[k].slice(w*6,w*6+6).reduce((a,b)=>a+b,0)
const utilization=k=>Math.round(loads[k].slice(0,24).reduce((a,b)=>a+b,0)*100/(caps[k]*24))
const assumptions='<small>Estimates use '+cfg.hours+' h shifts at '+cfg.eff+'% efficiency, Monday–Saturday. '+(s.capacity?'':'Sample staffing. ')+'Unconfigured jobs use 1 panel × 1 vertical. Approval waiting time is excluded. Holds and shortages have no forecast.</small>'
const forecastRows=js=>table(['Order','Current stage','Owner','Due','Forecast','Attention'],js.map(j=>row([jobLabel(j),esc(stage(j.o)),esc(j.o.owner)||'Unassigned',shortDate(j.o.due),forecastTag(j),'<div class=wrap>'+esc([...(j.late?['Late forecast']:[]),...j.warnings].join(', ')||'On track')+'</div>'],'detail('+j.i+')')))
if(tab==='Dashboard'){
const groups={'On time':j=>j.finish&&!j.late&&!j.warnings.length,'At risk':j=>j.late||j.warnings.length,'Shortages':j=>j.short}
summary.innerHTML=cards([['Open orders',jobs.length,"go('Sales orders','Active orders')"],...Object.entries(groups).map(([k,f])=>[k,jobs.filter(f).length,"go('Dashboard','"+k+"')"])])+
'<div class=split><div class="box pad"><div class=row><h2>Work in progress</h2>'+btn('Schedule',"go('Schedule')")+'</div>'+s.roles.slice(2,14).map((name,k)=>{const a=jobs.filter(j=>j.o.step===k);return a.length?'<div class=station><span>'+name+'</span><div>'+a.map(j=>btn(j.o.id,'detail('+j.i+')')).join(' ')+'</div></div>':''}).join('')+'</div><div class="box pad"><div class=row><h2>Load · next 24 working days</h2>'+btn('Capacity',"go('Capacity')")+'</div>'+stations.map((name,k)=>'<div class=meter>'+name+bar(utilization(k),colors[k])+'<b>'+utilization(k)+'%</b></div>').join('')+'</div></div>'
title.innerHTML=filter?filter+' '+btn('Clear',"go('Dashboard')"):'Delivery outlook'
grid.innerHTML=forecastRows(jobs.filter(j=>match(j)&&(!filter||groups[filter](j))).sort((a,b)=>a.o.due.localeCompare(b.o.due)))
more.innerHTML=assumptions
}else if(tab==='Capacity'){
title.innerHTML='Manpower & weekly load '+(admin()?btn('Edit settings','editCapacity()','primary'):'')
grid.innerHTML=table(['Stage','Crew','Max / job','h / vertical','h / day',...[0,6,12,18].map(d=>shortDate(days[d]))],stations.map((x,k)=>hit(x)?row([x,cfg.lines[k].crew,cfg.lines[k].limit,cfg.lines[k].hpv,caps[k].toFixed(1),...[0,1,2,3].map(w=>{const h=hours(k,w),pct=Math.round(h*100/(6*caps[k]));return h.toFixed(1)+' h · '+pct+'%'+bar(pct,colors[k])})]):''))
more.innerHTML='<p>Each column covers six working days. Per-vertical hours are adjusted by panel type.</p>'+assumptions
}else if(tab==='Schedule'){
const begin=ganttOffset,end=Math.min(begin+24,260)
title.innerHTML='Production schedule '+btn('‹','moveChart(-24)')+' '+shortDate(days[begin])+' – '+shortDate(days[end-1])+' '+btn('›','moveChart(24)')
summary.innerHTML='<p>'+stations.map((n,k)=>'<span style="display:inline-block;margin:8px;color:'+colors[k]+'">■ '+n+'</span>').join('')+' · Red line = deadline</p>'
grid.innerHTML='<div class=gantt>'+table(['Order',...days.slice(begin,end).map(d=>shortDate(d)),'Finish'],jobs.filter(match).map(j=>row([jobLabel(j),...days.slice(begin,end).map((d,i)=>'<div style="min-height:32px;'+(d===j.o.due?'border-left:2px solid #d23b47':'')+'">'+j.bars.filter(b=>b.d===begin+i).map(b=>'<div title="'+stations[b.k]+' '+b.h.toFixed(1)+' h" style="background:'+colors[b.k]+';padding:4px;color:white;border-radius:4px">'+codes[b.k]+'</div>').join('')+'</div>'),forecastTag(j)],'detail('+j.i+')')) )+'</div>'
more.innerHTML=assumptions+'<div class=box>'+forecastRows(jobs.filter(match))+'</div>'
}else{
title.innerHTML='Material requirements '+(admin()?btn('＋ Purchase order','newPO()','primary'):'')
grid.innerHTML=table(['Project','Material','Required','Allocated free','Incoming','ETA','Buy'],needs.filter(b=>hit(b.item)||match(b.j)).map(b=>row([esc(b.j.o.id),esc(b.item),b.qty,b.stock,b.ordered,shortDate(b.eta)||'–',tag(b.buy,b.buy?'bad':'good')],'project('+b.j.i+')')))
more.innerHTML='<small>Unreserved demand allocated by priority and deadline. Incoming orders do not change stock until receipt.</small><div class=box><h2 class=pad>Purchase orders</h2>'+table(['PO','Supplier','Material','Ordered','Outstanding','ETA',''],(s.purchases||[]).map((p,i)=>hit([p.po,p.vendor,p.item].join(' '))?row([esc(p.po),esc(p.vendor),esc(p.item),p.qty,p.left,tag(p.eta,p.left&&p.eta<s.today?'bad':''),!p.left?tag('Received','good'):admin()?btn('Receive','receivePO('+i+')'):'Open']):''))+'</div>'
}}
function moveChart(n){ganttOffset=Math.max(0,Math.min(240,ganttOffset+n));list()}
function editCapacity(){
const c=settings()
show('Planning settings',form('capform','<div class=row>'+field('Shift hours','hours',c.hours,'number')+field('Efficiency %','eff',c.eff,'number')+'</div>'+field('Holidays (comma-separated YYYY-MM-DD)','holidays',c.holidays.join(', '),'text',false)+table(['Stage','Crew','Max per job','Hours / vertical'],c.lines.map((line,i)=>row([stations[i],...['crew','limit','hpv'].map(k=>'<input style="width:90px" type=number step=any min=0.01 required name='+k+i+' value="'+line[k]+'">')]))),'Save & recalculate'))
bind('capform',a=>load({action:'Capacity',hours:+a.hours,eff:+a.eff,holidays:a.holidays.split(',').map(x=>x.trim()).filter(Boolean),lines:c.lines.map((l,i)=>({crew:+a['crew'+i],limit:+a['limit'+i],hpv:+a['hpv'+i]}))}))}
function editPlan(i){
const o=s.orders[i],v=estimate(o)
show(o.id+' / Planning inputs',form('estimateForm',field('Panel quantity','qty',v.qty,'number')+field('Verticals per panel','verticals',v.verticals,'number')+field('Priority (1 urgent, 2 standard, 3 low)','priority',v.priority,'number')+field('Earliest production date','start',v.start,'date')+field(stage(o)+' progress % (0–99)','percent',v.percent,'number')+'<small>Use total order quantities for the BOM. Complete stages from the order screen.</small>','Save plan'))
bind('estimateForm',a=>load({action:'Estimate',id:o.id,qty:+a.qty,verticals:+a.verticals,priority:+a.priority,start:a.start,percent:+a.percent}))}
function newPO(){
show('New purchase order line',form('newpo',field('PO number','po')+field('Supplier','vendor')+'<label>Material<select name=item>'+options(Object.keys(s.stock))+'</select></label>'+field('Quantity','qty',1,'number')+field('Expected arrival','eta',s.today,'date'),'Record purchase'))
bind('newpo',a=>load({...a,action:'Purchase'}))}
function receivePO(index){
const p=s.purchases[index]
show('Receive '+p.po,form('receipt',esc(p.item)+field('Accepted quantity','qty',p.left,'number'),'Add to stock'))
bind('receipt',a=>load({...a,index,action:'Receipt'}))}

function referenceHTML(){
const STAGES=[
  {id:'SMF',name:'Sheet metal',hpv:10,pre:[]},
  {id:'PC', name:'Powder coating',hpv:3,pre:['SMF']},
  {id:'BB', name:'Busbar',hpv:5,pre:[]},
  {id:'ASM',name:'Assembly',hpv:10,pre:['PC','BB']},
  {id:'WIR',name:'Wiring',hpv:16,pre:['ASM']},
  {id:'TST',name:'Testing / FAT',hpv:4,pre:['WIR']},
  {id:'DSP',name:'Packing & dispatch',hpv:2,pre:['TST']}
];
function utilByWeek(sch,weeks){
  const out={};
  for(const s of STAGES){
    const arr=[];
    for(let w=0;w<weeks;w++){
      const a=w*6,b=a+6; let l=0;
      for(let d=a;d<b;d++) l+=sch.load[s.id][d]||0;
      arr.push({load:l,cap:sch.capTotal[s.id]*6,label:sch.days[a]});
    }
    out[s.id]=arr;
  }
  return out;
}
const fmtD=iso=>{if(!iso)return '—';const d=new Date(iso+'T00:00:00Z');return d.toLocaleDateString('en-IN',{day:'2-digit',month:'short',timeZone:'UTC'})};
const SC=Object.fromEntries(STAGES.map((s,i)=>[s.id,`var(--s${i+1})`]));

const plan=forecast()
const S={orders:plan.jobs.map(j=>({...j,id:j.o.id,customer:j.o.customer,due:j.o.due,type:j.o.panel}))}
const isDone=j=>j.o.step===12
const SCH={days:plan.days,orders:Object.create(null),mats:{byOrder:Object.create(null)},load:{},capTotal:{}}
STAGES.forEach(({id},i)=>{SCH.load[id]=plan.loads[i];SCH.capTotal[id]=plan.caps[i]})
for(const j of S.orders){
 const current=STAGES[[null,null,null,0,1,2,3,4,5,5,5,6][j.o.step]]?.id
 const notes=j.warnings.filter(x=>x!=='Material shortage')
 if(!j.finish&&!notes.length&&!j.short)notes.push('No forecast')
 SCH.orders[j.id]={current,late:j.finish?Math.round((Date.parse(j.finish)-Date.parse(j.due))/86400000):-Infinity,finish:j.finish,matShort:j.short,notes}
 SCH.mats.byOrder[j.id]={lines:plan.needs.filter(n=>n.j.o.id===j.id&&n.buy).map(n=>({status:'short',code:n.item}))}
}

const cfg=settings(),dow=d=>new Date(d).getUTCDay(),stName=id=>STAGES.find(x=>x.id===id)?.name||'—'
S.startDate=s.today;S.shiftHours=cfg.hours;S.efficiency=cfg.eff/100;S.res={}
SCH.jobs=[]
STAGES.forEach((st,k)=>{
 const l=cfg.lines[k];st.hpv=l.hpv;S.res[st.id]={crew:l.crew,maxPerJob:l.limit}
 for(const j of plan.jobs){
 const bars=j.bars.filter(b=>b.k===k)
 if(bars.length)SCH.jobs.push({order:j.o.id,stage:st.id,start:bars[0].d,end:bars.at(-1).d,hours:bars.reduce((n,b)=>n+b.h,0)})
 }
})
s.orders.forEach((o,i)=>{
 if(o.step===12){
 S.orders.push({...estimate(o),i,o,id:o.id,customer:o.customer,due:o.due,type:o.panel})
 SCH.orders[o.id]={done:true}
 }
})
for(const j of S.orders){
 j.ref=[stage(j.o),j.o.owner].filter(Boolean).join(' · ')
 j.progress=Object.fromEntries(STAGES.map((st,k)=>[st.id,j.o.step>[3,4,5,6,7,10,11][k]?100:SCH.orders[j.id].current===st.id?j.percent:0]))
 SCH.orders[j.id].matPO=plan.needs.some(b=>b.j.i===j.i&&b.ordered)
}
S.items=Object.keys(s.stock).map(code=>{
 const lines=plan.needs.filter(b=>b.item===code)
 const sum=k=>lines.reduce((n,b)=>n+b[k],0)
 return {code,desc:'',uom:'',onHand:s.stock[code],reserved:reserved(code),free:free(code),required:sum('qty'),fromStock:sum('stock'),fromPO:sum('ordered'),short:sum('buy')}
})
SCH.mats.items=S.items
S.pos=(s.purchases||[]).map((x,index)=>({...x,index,qty:x.left})).filter(x=>x.qty)
function statusPill(o){
  const r=SCH.orders[o.id];
  if(!r) return '';
  if(r.done) return '<span class="pill p-n">Dispatched</span>';
  if(!r.finish)return '<span class="pill p-warn">Unscheduled</span>';
  if(r.late>0) return `<span class="pill p-bad">Late ${r.late} d</span>`;
  if(r.late>-4) return `<span class="pill p-warn">At risk</span>`;
  return '<span class="pill p-ok">On track</span>';
}
function matPill(o){const r=SCH.orders[o.id]; if(!r||r.done) return '';
  if(!o.o.bom.length)return '<span class="pill p-n">BOM pending</span>';
  if(r.matShort) return '<span class="pill p-bad">Shortage</span>';
  if(r.matPO) return '<span class="pill p-warn">Awaiting PO</span>';
  return '<span class="pill p-ok">Available</span>'}
function stageBar(o){return `<div class="stagebar" title="Stage progress">${STAGES.map(s=>{const p=o.progress[s.id]||0;return `<span title="${s.name}: ${p}%"><i style="background:${SC[s.id]};transform:scaleX(${p/100})"></i></span>`}).join('')}</div>`}
const legend=()=>`<div class="legend">${STAGES.map(s=>`<span class="chip"><span class="sw" style="background:${SC[s.id]}"></span>${s.name}</span>`).join('')}</div>`;

/* ===== Views ===== */
function vOrders(){
  const quotes=admin()||s.preview||s.role==='MD approval'
  const rows=[...S.orders].sort((a,b)=>a.due.localeCompare(b.due));
  return `<div class="row" style="margin-top:20px"><h2 style="margin:0">Sales orders</h2><span class="spacer"></span><button class="btn primary" id="addOrder">New enquiry${enquiryBadge()}</button></div>
  <p class="note">${quotes?'Select the cost status to update the estimate or record a decision.':'Tap an order for details.'} ${s.preview?'Demo orders and attachments are temporary. Use sample files only.':'BOM quantities come from each project.'}</p>
  <style>@media(max-width:520px){.quote-table td,.quote-table th{padding:7px 4px}.quote-table th:nth-child(2){min-width:75px!important}.quote-table th:nth-child(3){min-width:85px!important}.quote-table [data-quote] span{white-space:normal;max-width:85px}}</style>
  <div class="tbl-wrap quote-table"><table><thead><tr><th>Order</th><th style="white-space:normal;min-width:105px;color:var(--accent)">How We Got the Project</th>${quotes?'<th style="white-space:normal;min-width:115px">Cost &amp; duration</th><th>Est. cost (₹)</th><th>Duration</th>':''}<th>Customer / panel</th><th>Type</th><th class="r">Vert × qty</th><th>Pri</th><th>Due</th><th>Projected</th><th>Progress</th><th>Material</th><th>Status</th></tr></thead><tbody>
  ${rows.map(o=>{const r=SCH.orders[o.id];return `<tr class="click" data-open="${o.i}"><td class="mono">${esc(o.id)}</td><td style="max-width:240px;background:var(--accent-soft);overflow-wrap:anywhere">${quotes&&o.o.info?.source?'<button class="btn" data-source="'+(orderSources.indexOf(o.o.info.source)+1)+'">'+esc(o.o.info.source)+'</button>':esc(o.o.info?.source||'Not recorded')}${o.o.info?.sourceDetail?'<div class="muted" style="font-size:12px">'+esc(o.o.info.sourceDetail)+'</div>':''}</td>${quotes?`<td>${quoteBox(o.o,o.i)}</td><td class="num">${o.o.quote?.cost?Number(o.o.quote.cost).toLocaleString('en-IN'):'—'}</td><td>${o.o.quote?.days?esc(o.o.quote.days)+' days':'—'}</td>`:''}<td>${esc(o.customer)}<div class="muted" style="font-size:12px">${esc(o.ref)}</div></td><td>${esc(o.type)}</td><td class="r num">${o.verticals} × ${o.qty}</td><td class="num">P${o.priority}</td><td class="num">${fmtD(o.due)}</td><td class="num">${r.done?'—':fmtD(r.finish)}</td><td>${stageBar(o)}</td><td>${matPill(o)}</td><td>${statusPill(o)}</td></tr>`}).join('')}
  </tbody></table></div>`;
}

const CW=22;
function vSched(){
  const N=66, days=SCH.days.slice(0,N);
  const open=S.orders.filter(o=>!isDone(o)).sort((a,b)=>a.priority-b.priority||a.due.localeCompare(b.due));
  const W=N*CW;
  const head=days.map((d,i)=>{const m=dow(d)===1||i===0;return `<div class="g-day ${m?'mon':''}" style="width:${CW}px">${m?String(+d.slice(8)):''}</div>`}).join('');
  const weekLines=days.map((d,i)=>dow(d)===1?`<div class="g-week" style="left:${i*CW}px"></div>`:'').join('');
  const dueX=iso=>{let i=days.findIndex(d=>d>=iso);if(i<0)return null;return i*CW};
  const rows=open.map(o=>{
    const js=SCH.jobs.filter(j=>j.order===o.id&&j.start<N);
    const bars=js.map(j=>{const x=j.start*CW,w=(Math.min(j.end,N-1)-j.start+1)*CW-2;return `<div class="g-bar" style="left:${x}px;width:${w}px;background:${SC[j.stage]}" title="${esc(o.id)} · ${stName(j.stage)} · ${fmtD(SCH.days[j.start])}–${fmtD(SCH.days[j.end])} · ${Math.round(j.hours)} h">${w>30?j.stage:''}</div>`}).join('');
    const dx=dueX(o.due);
    return `<div class="g-row"><div class="g-lab click" data-open="${o.i}" style="cursor:pointer"><b class="mono">${esc(o.id)}</b> <span class="muted">${esc(o.type)}</span><div style="font-size:11px;line-height:1.2">${statusPill(o)}</div></div><div class="g-track" style="width:${W}px">${weekLines}${bars}${dx!=null?`<div class="g-due" style="left:${dx}px" title="Due ${fmtD(o.due)}"></div>`:''}</div></div>`;
  }).join('');
  const months=[...new Set(days.map(d=>d.slice(0,7)))].map(m=>new Date(m+'-01T00:00:00Z').toLocaleDateString('en-IN',{month:'short',year:'numeric',timeZone:'UTC'})).join(' – ');
  return `<h2>Production schedule</h2>
  <p class="note">Finite-capacity forward schedule from ${fmtD(S.startDate)}, ${months}. Working days only (Sundays and holidays skipped). Orders load by priority, then due date. Red marker is the customer due date. Busbar runs in parallel with sheet metal; assembly waits for both powder coating and busbar.</p>
  ${legend()}
  <div class="gantt"><div class="g-inner" style="width:${W+170}px">
    <div class="g-head"><div class="g-lab">Order</div><div class="g-days">${head}</div></div>
    ${rows}
  </div></div>
  <h2>Stage dates</h2>
  <div class="tbl-wrap"><table><thead><tr><th>Order</th>${STAGES.map(s=>`<th>${s.name}</th>`).join('')}<th>Due</th></tr></thead><tbody>
  ${open.map(o=>`<tr><td class="mono">${esc(o.id)}</td>${STAGES.map(s=>{const j=SCH.jobs.find(j=>j.order===o.id&&j.stage===s.id);return `<td class="num" style="font-size:12px;white-space:nowrap">${j?fmtD(SCH.days[j.start])+' → '+fmtD(SCH.days[j.end])+(j.waitMat?' <span class="pill p-warn" title="Waiting for material">mat</span>':''):'<span class="muted">'+(o.progress[s.id]===100?'done':'—')+'</span>'}</td>`}).join('')}<td class="num">${fmtD(o.due)}</td></tr>`).join('')}
  </tbody></table></div>`;
}

function vCap(){
  const W=8, util=utilByWeek(SCH,W);
  const hd=util.SMF.map(u=>`<th class="r">wk ${fmtD(u.label)}</th>`).join('');
  const cell=u=>{const p=u.cap?u.load/u.cap*100:0;const c=p>90?'var(--bad-soft)':p>75?'var(--warn-soft)':p>0?'var(--ok-soft)':'transparent';const fc=p>90?'var(--bad)':p>75?'var(--warn)':p>0?'var(--ok)':'var(--muted)';return `<td class="h" style="background:${c};color:${fc}" title="${Math.round(u.load)} of ${Math.round(u.cap)} h">${Math.round(p)}%</td>`};
  return `<h2>Capacity &amp; manpower</h2>
  <p class="note">Each stage's daily capacity is crew × ${S.shiftHours} h shift × ${Math.round(S.efficiency*100)}% efficiency. "Max per panel" limits how many people can work on one panel at once, which is why a stage can be under-loaded while an order still takes several days. Change crew size to see the schedule move.</p>
  <div class="tbl-wrap"><table><thead><tr><th>Stage</th><th class="r">Crew</th><th class="r">Max per panel</th><th class="r">Capacity h/day</th><th class="r">Std h / vertical</th></tr></thead><tbody>
  ${STAGES.map(s=>`<tr><td><span class="chip"><span class="sw" style="background:${SC[s.id]}"></span>${s.name}</span></td>
  <td class="r"><input id="crew-${s.id}" data-crew="${s.id}" type="number" min="0" max="99" value="${S.res[s.id].crew}" style="width:70px;text-align:right"></td>
  <td class="r"><input id="mpj-${s.id}" data-mpj="${s.id}" type="number" min="1" max="20" value="${S.res[s.id].maxPerJob}" style="width:70px;text-align:right"></td>
  <td class="r num">${SCH.capTotal[s.id].toFixed(1)}</td><td class="r num">${s.hpv}</td></tr>`).join('')}
  </tbody></table></div>
  <h2>Weekly load vs capacity</h2>
  <p class="note">Weeks are 6 working days from the planning date. Green under 75%, amber 75–90%, red over 90%.</p>
  <div class="tbl-wrap heat"><table><thead><tr><th>Stage</th>${hd}</tr></thead><tbody>
  ${STAGES.map(s=>`<tr><td style="white-space:nowrap"><span class="chip"><span class="sw" style="background:${SC[s.id]}"></span>${s.name}</span></td>${util[s.id].map(cell).join('')}</tr>`).join('')}
  </tbody></table></div>`;
}

function vMat(){
  const items=SCH.mats.items.filter(i=>i.required>0).sort((a,b)=>b.short-a.short||a.code.localeCompare(b.code));
  return `<h2>Material requirement</h2>
  <p class="note">Net requirement for open orders not yet issued. Free stock and incoming POs are allocated by priority and due date. Reserved quantities are excluded.</p>
  <div class="tbl-wrap"><table><thead><tr><th>Item</th><th>Description</th><th>Used at</th><th class="r">Required</th><th class="r">On hand</th><th class="r">From stock</th><th class="r">From PO</th><th class="r">Short</th><th class="r">Free</th></tr></thead><tbody>
  ${items.map(i=>`<tr><td class="mono">${esc(i.code)}</td><td>${esc(i.desc)}</td><td>${stName(i.stage)}</td><td class="r num">${i.required} ${i.uom}</td><td class="r num">${i.onHand}</td><td class="r num">${i.fromStock}</td><td class="r num">${i.fromPO||'—'}</td><td class="r num">${i.short?`<span class="pill p-bad">${i.short}</span>`:'—'}</td><td class="r num">${i.free}</td></tr>`).join('')}
  </tbody></table></div>
  <div class="grid2" style="margin-top:8px">
  <div><h2>Stock on hand</h2>
  <div class="tbl-wrap"><table><thead><tr><th>Item</th><th class="r">On hand</th><th class="r">Reserved</th></tr></thead><tbody>
  ${S.items.map((i,k)=>`<tr><td><span class="mono">${esc(i.code)}</span><div class="muted" style="font-size:12px">${esc(i.desc)}</div></td><td class="r"><input id="oh-${k}" data-oh="${k}" type="number" min="0" value="${i.onHand}" style="width:90px;text-align:right"></td><td class="r"><input id="ld-${k}" data-ld="${k}" type="number" min="0" readonly value="${i.reserved}" style="width:70px;text-align:right"></td></tr>`).join('')}
  </tbody></table></div></div>
  <div><h2>Open purchase orders</h2>
  <div class="tbl-wrap"><table><thead><tr><th>Item</th><th class="r">Qty</th><th>ETA</th><th></th></tr></thead><tbody>
  ${S.pos.map((p,k)=>`<tr><td class="mono">${esc(p.item)}</td><td class="r num">${p.qty}</td><td class="num">${fmtD(p.eta)}</td><td class="r"><button class="btn" data-delpo="${p.index}">Received</button></td></tr>`).join('')||'<tr><td colspan="4" class="muted">No open POs.</td></tr>'}
  </tbody></table></div>
  ${admin()?'<p><button class="btn primary" id="newPO">Add PO</button> <button class="btn" id="newStock">Add item</button></p>':''}</div></div>`;
}
function vDash(){
  const open=S.orders.filter(o=>!isDone(o));
  const late=open.filter(o=>SCH.orders[o.id].late>0);
  const short=open.filter(o=>SCH.orders[o.id].matShort);
  const util=utilByWeek(SCH,4);
  const u4=STAGES.map(s=>{const a=util[s.id];const l=a.reduce((x,y)=>x+y.load,0),c=a.reduce((x,y)=>x+y.cap,0);return {s,pct:c?l/c*100:0}});
  const bott=u4.reduce((a,b)=>b.pct>a.pct?b:a);
  const verts=open.reduce((a,o)=>a+o.verticals*o.qty,0);
  const wip={};STAGES.forEach(s=>wip[s.id]=[]);
  open.forEach(o=>{const c=SCH.orders[o.id].current;if(c)wip[c].push(o)});
  const attn=open.map(o=>({o,r:SCH.orders[o.id]})).filter(x=>x.r.late>-4||x.r.matShort||x.r.notes.length).sort((a,b)=>b.r.late-a.r.late);
  return `
  <div class="kpis">
    <div class="kpi"><div class="l">Open orders</div><div class="v">${open.length}</div><div class="s">${verts} verticals in the shop</div></div>
    <div class="kpi"><div class="l">Projected on time</div><div class="v">${open.filter(o=>SCH.orders[o.id].finish&&SCH.orders[o.id].late<=0).length}<span class="muted" style="font-size:20px"> / ${open.length}</span></div><div class="s">by finite-capacity schedule</div></div>
    <div class="kpi"><div class="l">Late orders</div><div class="v" style="color:${late.length?'var(--bad)':'inherit'}">${late.length}</div><div class="s">${late.length?'worst '+Math.max(...late.map(o=>SCH.orders[o.id].late))+' days':'none projected'}</div></div>
    <div class="kpi"><div class="l">Material shortages</div><div class="v" style="color:${short.length?'var(--warn)':'inherit'}">${short.length}</div><div class="s">orders blocked, not on PO</div></div>
    <div class="kpi"><div class="l">Bottleneck · 4 wks</div><div class="v">${Math.round(bott.pct)}%</div><div class="s">${bott.s.name} load</div></div>
  </div>
  <div class="grid2" style="margin-top:20px">
    <div class="panel"><h3>Needs attention</h3>
      <div class="attn">${attn.length?attn.map(({o,r})=>{
        const why=[...r.notes]; if(r.late>0)why.push(`finishes ${fmtD(r.finish)}, ${r.late} days after due ${fmtD(o.due)}`); else if(r.late>-4) why.push(`finishes ${fmtD(r.finish)}, only ${-r.late} days before due`);
        if(r.matShort){const ls=SCH.mats.byOrder[o.id].lines.filter(l=>l.status==='short').map(l=>l.code);why.push('short: '+ls.join(', '))}
        return `<div class="click" data-open="${o.i}" style="cursor:pointer"><span class="stripe" style="background:${r.late>0?'var(--bad)':'var(--warn)'}"></span><div style="min-width:0"><div><b class="mono">${esc(o.id)}</b> · ${esc(o.customer)} <span class="muted">${esc(o.type)} × ${o.verticals}V</span></div><div class="note">${esc(why.join('; '))}</div></div></div>`}).join(''):'<p class="muted">Every open order is projected on time with material available.</p>'}</div>
    </div>
    <div class="panel"><h3>Load next 4 weeks</h3>
      ${u4.map(({s,pct})=>`<div style="margin-bottom:10px"><div class="row" style="font-size:13px"><span class="chip"><span class="sw" style="background:${SC[s.id]}"></span>${s.name}</span><span class="spacer"></span><span class="num">${Math.round(pct)}%</span></div><div class="ubar"><i style="width:${Math.min(100,pct)}%;background:${pct>90?'var(--bad)':pct>75?'var(--warn)':'var(--ok)'}"></i></div></div>`).join('')}
    </div>
  </div>
  <h2>Work in progress by stage</h2>
  <div class="tbl-wrap"><table><thead><tr><th>Stage</th><th class="r">Orders</th><th>Panels at this stage</th></tr></thead><tbody>
  ${STAGES.map(s=>`<tr><td><span class="chip"><span class="sw" style="background:${SC[s.id]}"></span>${s.name}</span></td><td class="r num">${wip[s.id].length}</td><td>${wip[s.id].map(o=>`<span class="mono" style="margin-right:10px">${esc(o.id)}</span>`).join('')||'<span class="muted">—</span>'}</td></tr>`).join('')}
  </tbody></table></div>`;
}


const view=({'New orders':financeView,'Enquiries':enquiriesView,'Sales orders':vOrders,'Schedule':vSched,'Capacity':vCap,'Materials & POs':vMat})[tab]||vDash
const shell=plannerShell.replace('</style>','nav.tabs{flex-wrap:wrap;overflow:visible}nav.tabs button{touch-action:manipulation}@media(max-width:650px){nav.tabs{gap:2px}nav.tabs button{padding:6px 4px;font-size:14px}}</style>')
const reviewTab=s.reviews?'<button role="tab" data-t="review">Design &amp; BOM ('+s.reviews.filter(o=>reviewCount(o)<6).length+')</button>':''
const teamTab=s.packets||s.preview?'<button role="tab" data-t="teams">Team inbox ('+packets().length+')</button>':''
const inboxTab=s.inbox?'<button role="tab" data-t="inbox">Design inbox ('+s.inbox.filter(x=>x.unread).length+')</button>':''
return shell.replace('<button role="tab" data-t="orders">', (admin()||s.preview||s.role==='MD approval'?'<button role="tab" data-t="enq">Enquiries'+enquiryBadge()+'</button>':'')+((admin()||s.preview||s.role==='Finance')?'<button role="tab" data-t="neworders">New orders ('+(s.pending||[]).length+')</button>':'')+reviewTab+teamTab+inboxTab+'<button role="tab" data-t="orders">').replace('id="planTag"></span>',()=> 'id="planTag">Planning from '+fmtD(s.today)+' · '+plan.jobs.length+' open orders</span>').replace('id="main"></main>',()=> 'id="main">'+view()+'</main>')
}
function mountReference(){
 const frame=document.createElement('iframe')
 frame.title='Panel Shop Planner'
 frame.style.cssText='position:fixed;inset:0;border:0;width:100%;height:100%;background:white'
 frame.onload=()=>{
 const doc=frame.contentDocument
 if(!doc.getElementById('tabs'))return
 const pages={teams:'Team inbox',review:'Design & BOM',inbox:'Design inbox',neworders:'New orders',enq:'Enquiries',dash:'Dashboard',orders:'Sales orders',sched:'Schedule',cap:'Capacity',mat:'Materials & POs'}
 if(s.role==='Finance')doc.querySelectorAll('[data-t]').forEach(b=>{if(!['neworders','setup'].includes(b.dataset.t))b.remove()})
 doc.querySelectorAll('[data-t]').forEach(b=>{b.setAttribute('aria-selected',pages[b.dataset.t]===tab);})
 if(!admin())doc.querySelectorAll('input,#addOrder,[data-delpo]').forEach(el=>el.disabled=true)
 if(s.preview)doc.getElementById('addOrder')?.removeAttribute('disabled')
 doc.addEventListener('change',e=>{
 if(!admin())return
 const d=e.target.dataset,n=Number(e.target.value)
 if(d.oh!=null)return load({action:'Stock',item:Object.keys(s.stock)[+d.oh],qty:n})
 if(d.crew||d.mpj){
 const cfg=structuredClone(settings()),line=cfg.lines[codes.indexOf(d.crew||d.mpj)]
 if(d.crew){line.crew=n;line.limit=Math.min(line.limit,n)}else line.limit=n
 return load({...cfg,action:'Capacity'})
 }
 })
 doc.addEventListener('click',e=>{
 if(s.preview)doc.getElementById('addOrder')?.removeAttribute('disabled')
 const source=e.target.closest('[data-source]')
 if(source){selectedSource=orderSources[Number(source.dataset.source)-1]||'';return go('Enquiries')}
 if(e.target.id==='batch')return batchForm()
 if(e.target.closest('#addOrder,#addEnquiry'))return createOrder()
 if(e.target.dataset.finance!=null)return financeDialog(+e.target.dataset.finance)
 if(e.target.dataset.fill!=null)return fillOrder(+e.target.dataset.fill)
 if(e.target.dataset.linked!=null){
 const idx=s.orders.findIndex(o=>o.id===s.enquiries[+e.target.dataset.linked].orderId)
 if(idx>=0)return detail(idx)
 if(admin()||s.preview)return go('New orders')
 return alert('Pending finance or order details')
 }
 if(e.target.id==='newPO')return newPO()
 if(e.target.id==='newStock')return stock()
 if(e.target.dataset.delpo!=null)return receivePO(+e.target.dataset.delpo)
 const quote=e.target.closest('[data-quote]');if(quote)return openQuote(+quote.dataset.quote,tab==='Enquiries')
 const order=e.target.closest('[data-open]')
 if(order)return detail(Number(order.dataset.open))
 const t=e.target.closest('[data-t]')?.dataset.t
 if(!t)return
 if(t==='setup'){
 const links=s.role==='Finance'?['Activity']:['Sales orders','Production','Inventory','Dispatch']
 if(admin())links.push('Design','Daily updates','Activity')
 show('Setup', '<div class=hello></div><p>'+(demoBoard?'SAMPLE DATA':esc(s.name)+' · '+esc(s.role))+'</p><div class=row>'+links.map(k=>btn(k,"jump('"+k+"')")).join(' ')+(admin()?btn('Planning settings','editCapacity()')+btn('New enquiry','createOrder()'):'')+(s.name==='admin'?btn('Manage users','accounts()'):'')+tag('Sample data · Read only','hold')+''+'</div>')
 greet()
 }else if(pages[t])go(pages[t])
 })
 }
 frame.srcdoc=referenceHTML()
 $('app').replaceChildren(frame)
}
function jump(t){$('pop').close();go(t)}

const plannerShell="<title>Panel Shop Planner</title>\n<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n<link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2?family=Saira+Condensed:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap\">\n<style>\n/* Layout: shop-floor control desk \u2014 top bar with tabs, dense tables and a horizontally scrolling Gantt; each stage has its own wire-colour */\n:root{\n  --bg:#eef1f3; --surface:#ffffff; --surface-2:#f6f8f9; --line:#d5dbe0; --fg:#18222b; --muted:#5c6b78;\n  --accent:#b8692e; --accent-fg:#ffffff; --accent-soft:#f6e7da;\n  --ok:#2e7d4f; --ok-soft:#e1f1e7; --warn:#a86b00; --warn-soft:#fbefd6; --bad:#b3261e; --bad-soft:#f9e1df;\n  --s1:#6b7c8c; --s2:#8a6fb0; --s3:#b8692e; --s4:#2f74b5; --s5:#c9a227; --s6:#2e8f6e; --s7:#9a4e6b;\n  --display:\"Saira Condensed\",\"Arial Narrow\",Arial,sans-serif;\n  --body:\"IBM Plex Sans\",system-ui,-apple-system,\"Segoe UI\",sans-serif;\n  --mono:\"IBM Plex Mono\",ui-monospace,Menlo,Consolas,monospace;\n}\n@media (prefers-color-scheme:dark){:root:not([data-theme=\"light\"]){\n  --bg:#12181e; --surface:#1a222a; --surface-2:#202a33; --line:#2e3a45; --fg:#e4e9ed; --muted:#93a2af;\n  --accent:#e08a4c; --accent-fg:#1a1208; --accent-soft:#3a281b;\n  --ok:#5cc48a; --ok-soft:#173326; --warn:#e3a93a; --warn-soft:#3a2d12; --bad:#f07a70; --bad-soft:#3d1c1a;\n  --s1:#8fa0b0; --s2:#a98ed0; --s3:#e08a4c; --s4:#5b9ee0; --s5:#dcb846; --s6:#4fb48f; --s7:#c77a98; color-scheme:dark}}\n:root[data-theme=\"dark\"]{\n  --bg:#12181e; --surface:#1a222a; --surface-2:#202a33; --line:#2e3a45; --fg:#e4e9ed; --muted:#93a2af;\n  --accent:#e08a4c; --accent-fg:#1a1208; --accent-soft:#3a281b;\n  --ok:#5cc48a; --ok-soft:#173326; --warn:#e3a93a; --warn-soft:#3a2d12; --bad:#f07a70; --bad-soft:#3d1c1a;\n  --s1:#8fa0b0; --s2:#a98ed0; --s3:#e08a4c; --s4:#5b9ee0; --s5:#dcb846; --s6:#4fb48f; --s7:#c77a98; color-scheme:dark}\n*{box-sizing:border-box}\nbody{background:var(--bg);color:var(--fg);font-family:var(--body);font-size:14px;line-height:1.45}\n.wrap{max-width:1240px;margin:0 auto;padding-inline:16px;padding-block:0 48px}\nheader.top{position:sticky;top:env(safe-area-inset-top,0px);z-index:20;background:var(--bg);border-bottom:1px solid var(--line)}\n.brand{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;padding-block:14px 8px}\n.brand h1{font-family:var(--display);font-weight:700;font-size:26px;letter-spacing:.02em;margin:0;text-transform:uppercase}\n.brand .tag{font-family:var(--mono);font-size:12px;color:var(--muted)}\nnav.tabs{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none}\nnav.tabs button{font-family:var(--display);font-size:16px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;background:none;border:0;border-bottom:3px solid transparent;color:var(--muted);padding:6px 12px 8px;cursor:pointer;white-space:nowrap}\nnav.tabs button[aria-selected=\"true\"]{color:var(--fg);border-bottom-color:var(--accent)}\nnav.tabs button:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}\nh2{font-family:var(--display);font-weight:600;font-size:20px;letter-spacing:.03em;text-transform:uppercase;margin:28px 0 10px;text-wrap:balance}\nh3{font-family:var(--display);font-weight:600;font-size:17px;letter-spacing:.03em;text-transform:uppercase;margin:0 0 8px}\n.muted{color:var(--muted)} .mono{font-family:var(--mono)} .num{font-variant-numeric:tabular-nums;font-family:var(--mono)}\n.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:1px;background:var(--line);border:1px solid var(--line);margin-top:18px}\n.kpi{background:var(--surface);padding:14px 16px}\n.kpi .l{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}\n.kpi .v{font-family:var(--display);font-size:34px;font-weight:600;line-height:1.1;font-variant-numeric:tabular-nums}\n.kpi .s{font-size:12px;color:var(--muted)}\n.grid2{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:20px}\n@media (max-width:820px){.grid2{grid-template-columns:minmax(0,1fr)}}\n.panel{background:var(--surface);border:1px solid var(--line);padding:16px;min-width:0}\n.tbl-wrap{overflow-x:auto;border:1px solid var(--line);background:var(--surface)}\ntable{border-collapse:collapse;width:100%;font-size:13px}\nth{font-size:11px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);text-align:left;font-weight:600;padding:9px 10px;border-bottom:1px solid var(--line);background:var(--surface-2);white-space:nowrap}\ntd{padding:9px 10px;border-bottom:1px solid var(--line);vertical-align:middle}\ntr:last-child td{border-bottom:0}\ntd.r,th.r{text-align:right}\ntr.click{cursor:pointer} tr.click:hover td{background:var(--surface-2)}\n.pill{display:inline-block;font-size:11px;font-weight:600;letter-spacing:.04em;padding:2px 8px;border-radius:3px;white-space:nowrap}\n.p-ok{background:var(--ok-soft);color:var(--ok)} .p-warn{background:var(--warn-soft);color:var(--warn)} .p-bad{background:var(--bad-soft);color:var(--bad)} .p-n{background:var(--surface-2);color:var(--muted);border:1px solid var(--line)}\n.chip{display:inline-flex;align-items:center;gap:6px;font-size:12px}\n.sw{width:10px;height:10px;border-radius:2px;display:inline-block;flex:none}\n.legend{display:flex;flex-wrap:wrap;gap:6px 14px;margin:8px 0 10px}\n.stagebar{display:flex;gap:2px;min-width:140px}\n.stagebar span{flex:1;height:8px;background:var(--surface-2);border:1px solid var(--line);position:relative;overflow:hidden}\n.stagebar span i{position:absolute;inset:0;transform-origin:left}\n.btn{font-family:var(--body);font-size:13px;font-weight:600;border:1px solid var(--line);background:var(--surface);color:var(--fg);padding:8px 14px;border-radius:3px;cursor:pointer}\n.btn.primary{background:var(--accent);color:var(--accent-fg);border-color:var(--accent)}\n.btn.danger{color:var(--bad)}\n.row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}\n.spacer{flex:1}\nlabel.f{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--muted);min-width:0}\ninput,select,textarea{font-family:var(--body);font-size:14px;color:var(--fg);background:var(--surface);border:1px solid var(--line);border-radius:3px;padding:7px 9px;min-width:0;width:100%}\ntextarea{font-family:var(--mono);font-size:12px}\n.form{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;align-items:end}\n/* Gantt */\n.gantt{overflow-x:auto;border:1px solid var(--line);background:var(--surface);position:relative}\n.g-inner{position:relative}\n.g-head{display:flex;position:sticky;top:0;background:var(--surface-2);border-bottom:1px solid var(--line);z-index:2}\n.g-lab{position:sticky;left:0;z-index:3;background:var(--surface);border-right:1px solid var(--line);flex:none;width:170px;padding:6px 10px;font-size:12px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}\n.g-head .g-lab{background:var(--surface-2)}\n.g-days{display:flex}\n.g-day{flex:none;font-family:var(--mono);font-size:10px;color:var(--muted);text-align:center;border-left:1px solid transparent;padding:4px 0}\n.g-day.mon{border-left-color:var(--line)}\n.g-row{display:flex;border-bottom:1px solid var(--line);height:38px}\n.g-track{position:relative;flex:none}\n.g-bar{position:absolute;top:10px;height:18px;border-radius:2px;font-size:10px;font-weight:600;color:#fff;padding:0 4px;overflow:hidden;white-space:nowrap;line-height:18px;font-family:var(--mono)}\n.g-due{position:absolute;top:4px;bottom:4px;width:2px;background:var(--bad)}\n.g-due::after{content:\"\";position:absolute;top:-2px;left:-4px;border:5px solid transparent;border-top-color:var(--bad)}\n.g-week{position:absolute;top:0;bottom:0;width:1px;background:var(--line)}\n@media (max-width:600px){.g-lab{width:110px}}\n/* capacity heat */\n.heat td.h{text-align:center;font-family:var(--mono);font-size:12px;font-variant-numeric:tabular-nums}\n.ubar{height:8px;background:var(--surface-2);border:1px solid var(--line);position:relative;margin-top:4px}\n.ubar i{position:absolute;left:0;top:0;bottom:0}\ndialog{border:1px solid var(--line);background:var(--surface);color:var(--fg);padding:0;width:min(760px,calc(100vw - 32px));max-height:calc(100vh - 48px);border-radius:4px}\ndialog::backdrop{background:rgb(0 0 0 / .45)}\n.dlg-h{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line);position:sticky;top:0;background:var(--surface);z-index:1}\n.dlg-b{padding:16px;display:flex;flex-direction:column;gap:18px}\n.stage-edit{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}\n.toast{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:var(--fg);color:var(--bg);padding:9px 16px;border-radius:3px;font-size:13px;z-index:50}\n.attn{display:flex;flex-direction:column}\n.attn > div{display:flex;gap:10px;padding:10px 0;border-bottom:1px solid var(--line);align-items:flex-start}\n.attn > div:last-child{border-bottom:0}\n.stripe{width:4px;align-self:stretch;border-radius:2px;flex:none}\n.note{font-size:12px;color:var(--muted);max-width:70ch}\n@media (prefers-reduced-motion:reduce){*{transition:none!important}}\n</style>\n\n<header class=\"top\"><div class=\"wrap\" style=\"padding-block:0\">\n  <div class=\"brand\"><h1>Panel Shop Planner</h1><span class=\"tag\" id=\"planTag\"></span></div>\n  <nav class=\"tabs\" role=\"tablist\" id=\"tabs\">\n    <button role=\"tab\" data-t=\"dash\" aria-selected=\"true\">Dashboard</button>\n    <button role=\"tab\" data-t=\"orders\">Orders</button>\n    <button role=\"tab\" data-t=\"sched\">Schedule</button>\n    <button role=\"tab\" data-t=\"cap\">Capacity</button>\n    <button role=\"tab\" data-t=\"mat\">Materials</button>\n    <button role=\"tab\" data-t=\"setup\">Setup</button>\n  </nav>\n</div></header>\n\n<main class=\"wrap\" id=\"main\"></main>\n\n"
function renderWorkspace(pages){
 const css=plannerShell.split('<style>')[1].split('</style>')[0]
 const links=plannerShell.slice(plannerShell.indexOf('<link'),plannerShell.indexOf('<style>'))
 const nav=pages.map(t=>'<button role="tab" aria-selected="'+(t===tab)+'" '+(t==='Design inbox'?'id="inboxButton"':'')+' onclick="go(\''+t+'\')">'+esc(t==='Sales orders'?'Orders':t)+'</button>').join('')
 $('app').innerHTML=links+'<style>'+css.split('dialog{')[0].replaceAll('.wrap{','.plannerWrap{').replaceAll('.brand','.shopBrand')+`
 body{margin:8px}main.plannerWrap{margin:0 auto;padding:0 16px 48px}
 .shopBrand h1{line-height:1.45}nav.tabs{flex-wrap:wrap}nav.tabs button{border-radius:0}
 .box,.card{background:var(--surface);border:1px solid var(--line);border-radius:0;box-shadow:none}
 .cards{gap:1px;background:var(--line);border:1px solid var(--line)}.card{border:0;color:var(--fg)}.card b{font-family:var(--display)}
 main.plannerWrap .row{justify-content:flex-start}
 main button{border-radius:3px;color:var(--fg);background:var(--surface);padding:8px 14px;border:1px solid var(--line)}
 main button.primary,main button.primary:hover{background:var(--accent);color:var(--accent-fg)}
 main button:hover,tr[onclick]:hover{background:var(--surface-2)}
 main td,main th{border-top:0}main small{color:var(--muted)}
 #inboxAlert .box{margin:18px 0 0;background:var(--accent-soft);justify-content:space-between}
 #inboxAlert small{margin-bottom:0}#title{margin:0}#search{margin-left:auto}#grid td{white-space:nowrap}
 #inboxButton em{font:600 12px var(--body);background:var(--bad);color:white;padding:2px 6px;border-radius:18px}
 .inventory-stock-list{width:100%;min-width:0;container:inventory-stock / inline-size}
 .inventory-stock-table{width:100%;table-layout:fixed;border-collapse:collapse;white-space:normal;font-size:13px}
 #grid .inventory-stock-list .inventory-stock-table th,#grid .inventory-stock-list .inventory-stock-table td{padding:10px 12px;text-align:left;vertical-align:top;white-space:normal;overflow-wrap:anywhere;min-width:0}
 .inventory-stock-table col:nth-child(1){width:7%}
 .inventory-stock-table col:nth-child(2){width:40%}
 .inventory-stock-table col:nth-child(3){width:13%}
 .inventory-stock-table col:nth-child(4){width:15%}
 .inventory-stock-table col:nth-child(5){width:11%}
 .inventory-stock-table col:nth-child(6){width:14%}
 #grid .inventory-stock-list .inventory-stock-table th:last-child,#grid .inventory-stock-list .inventory-stock-table td:last-child{text-align:right;font-variant-numeric:tabular-nums}
 @container inventory-stock (max-width:740px){
  .inventory-stock-table,.inventory-stock-table tbody{display:block;width:100%}
  .inventory-stock-table colgroup,.inventory-stock-table thead{display:none}
  .inventory-stock-table tbody tr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 14px;padding:12px;border-top:1px solid var(--line,#34434c)}
  #grid .inventory-stock-list .inventory-stock-table td,#grid .inventory-stock-list .inventory-stock-table td:last-child{display:block;border:0;padding:0;text-align:left}
  .inventory-stock-table td:nth-child(2){grid-column:1 / -1;grid-row:1;font-weight:600}
  .inventory-stock-table td:before{content:attr(data-label);display:block;margin-bottom:2px;font-size:10px;font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:var(--muted,#95a5b0)}
 }
 main .pad{padding:12px 16px}main .box:has(#grid){margin-top:18px}
 dialog{background:var(--surface);color:var(--fg)}dialog button,dialog label{color:var(--fg)}dialog button.primary{color:white}
 @media(max-width:650px){nav.tabs{flex-wrap:wrap;gap:2px}nav.tabs button{font-size:14px;padding:6px 4px}#search{width:100%;margin:0}}
 </style>`+'<header class=top><div class=plannerWrap style="padding-block:0"><div class=shopBrand><h1>Panel Shop Planner</h1><span class=tag>'+(demoBoard?'SAMPLE DATA':esc(s.name)+' · '+esc(s.role))+' · '+shortDate(s.today)+'</span></div><nav class=tabs role=tablist>'+nav+'<button onclick="workspaceSetup()">Setup</button></nav></div></header><main class=plannerWrap><div id=inboxAlert aria-live=polite></div><div id=summary></div><div class=box><div class="pad row"><h2 id=title></h2><input id=search placeholder="Search…" oninput="list()"></div><div id=grid></div></div><div id=more></div></main>'
 document.querySelector('nav.tabs [aria-selected=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function workspaceSetup(){
 show('Setup','<div class=hello></div><p>'+btn('Sample walkthrough','launchFlow(true)','primary')+btn('Dashboard','launchFlow(false)')+'</p><p>'+esc(s.name)+' · '+esc(s.role)+'</p><div class=row>'+btn('Refresh','load()')+(s.name==='admin'?btn('Manage users','accounts()'):'')+(admin()?btn('New enquiry','createOrder()'):'')+btn('Sign out',"location.href='/.auth/logout'")+'</div>')
 greet()
}


let workflowPackets=[],demoRelease=false
function launchFlow(demo){
 $('pop').close()
 go('Dashboard')
 if(demo)embedWorkflow(true,'Enquiries')
}
function embedWorkflow(demo,section){
 const frame=document.createElement('iframe')
 frame.title='Vertex project workflow'
 frame.style.cssText='width:100%;height:76vh;border:0;display:block'
 $('grid').replaceChildren(frame)
 $('title').textContent=demo?'Sample workflow':section
 $('search').remove()
 const css=plannerShell.split('<style>')[1].split('</style>')[0].split('dialog{')[0]
 frame.srcdoc=sampleWorkflow.replace('<aside>','<style>'+css+' main button.primary{background:var(--accent);color:var(--accent-fg)}</style><script>window.orderId='+JSON.stringify(window.selectedOrder||'')+';window.sectionName='+JSON.stringify(section)+';window.demoMode='+demo+'<\/script><aside>')
}
function finishFlow(projects){
 demoRelease=true;
 teamRoutes.Mechanical=[1,2,0,3,4]
 teamRoutes.Assembly=[3,4,1,2,0,5]
 workflowPackets=projects.filter(o=>o.step===12).flatMap(o=>Object.keys(teamRoutes).map(team=>({
 team,id:o.job,customer:o.customer,panel:o.panel,due:o.due||'—',released:new Date().toISOString(),
 files:teamRoutes[team].map(k=>({k,rev:k===4&&o.revised?3:k===5?1:2,file:o.files[k]}))
 })))
 go('Team inbox')
}
const sampleWorkflow="\u003c!doctype html>\u003cmeta charset=utf-8>\u003cmeta name=viewport content=\"width=device-width,initial-scale=1\">\u003ctitle>Vertex Power | Design & BOM\u003c/title>\n\u003cstyle>\n*{box-sizing:border-box}body{margin:0;background:#f3f6fa;color:#182b43;font:14px \"Segoe UI\",Arial}aside{position:fixed;inset:0 auto 0 0;background:#10263e;width:212px;color:white;padding:20px 14px;overflow:auto} .brand{background:white center 55%/158% auto no-repeat;width:158px;aspect-ratio:1.65;border-radius:10px;margin:0 auto 26px}main{margin-left:212px;padding:30px 3%}.row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}button,input,textarea,select{padding:10px 13px;background:white;border:1px solid #d4deeb;border-radius:8px;font:inherit;color:#182b43;max-width:100%}button{font-weight:600;cursor:pointer}button:hover,tr[onclick]:hover{background:#e9f2ff}aside button{display:block;width:100%;text-align:left;color:#ddeafa;background:transparent;border:0;margin:6px 0;padding:12px}aside button:hover,aside .on{background:#274662}aside p{padding:12px;overflow-wrap:anywhere;color:#bbd2ea}small,label{display:block;color:#63758a;margin:5px 0}h1{margin:5px 0;font-size:28px;letter-spacing:-.7px}h2{font-size:17px;margin:12px 0}.hello{font-weight:600;color:#185ca3;font-size:17px}.primary,.primary:hover{background:#165ec5;color:white}.box,dialog,.card,#login{border-radius:14px;background:white;border:1px solid #dee6ef;overflow:auto}.box{margin:20px 0}.pad{padding:13px 18px}.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:24px}.card{padding:16px;text-align:left;border-top:3px solid var(--color)}.card b{display:block;font-size:28px;margin-top:6px}table{border-collapse:collapse;width:100%;white-space:nowrap;font-size:13px;text-align:left}td,th{padding:14px;border-top:1px solid #e6edf5}th{color:#526982;background:#f8fafc;font-size:12px}tr[onclick]{cursor:pointer}.wrap{min-width:165px;white-space:normal;overflow-wrap:anywhere}em{display:inline-block;font-style:normal;padding:5px 8px;border-radius:6px;background:#edf1f6;color:#50677e;font-size:12px;font-weight:600}.good{background:#dff6ed;color:#087352}.bad{background:#ffe4e5;color:#ac293a}.blue{background:#e3edff;color:#1655a8}.hold{background:#fff1d9;color:#8d5005}dialog{width:680px;max-height:92vh;padding:22px;color:inherit}dialog::backdrop{background:#10263e88}form{display:grid;gap:9px;margin:14px 0}label>*{display:block;width:100%;margin-top:5px}section{border-top:1px solid #dee6ed;padding:12px 0}#login{width:min(420px,94vw);margin:10vh auto;padding:32px}#login .hello{text-align:center;margin:18px}#delay{padding:12px;border-radius:10px}#search{width:170px}body:has(#login){background:#10263e}\n@media(max-width:880px){aside{position:static;width:100%;padding:8px}aside button{display:inline-block;width:auto;margin:2px}aside p{display:inline;padding:6px}aside .brand{width:104px;margin:5px}main{margin:0;padding:14px}.cards{grid-template-columns:1fr 1fr}}\n\u003c/style>\u003cscript type=application/json id=seed>{\"id\":\"PR-DEMO\",\"customer\":\"Vertex Demo Client\",\"panel\":\"MCC\",\"budget\":250000,\"due\":\"2026-12-31\",\"history\":[],\"bom\":[{\"item\":\"Terminal block\",\"qty\":8}]}\u003c/script>\u003cstyle>\n.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,245px),1fr));gap:8px 18px}\n.layout{display:grid;grid-template-columns:235px minmax(0,1fr);gap:18px;align-items:start}\n.step{padding:11px;border-left:3px solid #dee6ef;color:#64768b}.active{background:#edf5ff;border-color:#165ec5;color:#165ec5;font-weight:600}.done{color:#087352;border-color:#17a580}\n.line{display:grid;grid-template-columns:1fr 90px auto;gap:6px;margin:6px 0}\na{color:#165ec5;overflow-wrap:anywhere}aside small{color:#bbd2ea;margin:20px 12px}\nsummary{cursor:pointer;font-weight:600}details{margin:12px 0}input[type=file]{font-size:12px}\n@media(max-width:950px){.layout{display:block}.steps{display:flex;overflow:auto}.step{min-width:145px}}\n\u003c/style>\n\u003cstyle>aside{display:none}main,#tour{margin:0!important;padding:12px}#tour{background:var(--surface-2);color:var(--fg)}#tour small{color:var(--muted)}.box,.card{border-radius:0}body{margin:0!important}main{background:var(--bg)}.layout{grid-template-columns:210px minmax(0,1fr)}@media(max-width:950px){.layout{display:block}} \u003c/style>\u003cstyle>\n#view .enquiry-layout{display:block}\n#view .enquiry-layout > .steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:7px;overflow:visible;margin:16px 0}\n#view .enquiry-layout > .steps .step{min-width:0;overflow-wrap:anywhere;border:1px solid #cbd5e1;border-left:3px solid #cbd5e1;padding:10px;align-content:center}\n#view .enquiry-layout > .steps .step.active{border-left-color:#165ec5}\n#view .enquiry-layout > .steps .step.done{border-left-color:#17a580}\n#view .enquiry-layout > .steps small{margin:4px 0 0;font-size:11px;font-weight:400}\n\u003c/style>\u003caside>\u003cdiv class=brand role=img aria-label=\"Vertex Power and Automation\">\u003c/div>\u003cnav id=nav>\u003c/nav>\u003csmall>Local preview\u003cbr>Saved in this browser\u003c/small>\u003c/aside>\n\u003cmain id=view>Opening projects\u2026\u003c/main>\n\u003cscript>\nconst $=id=>document.getElementById(id), esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('\u003c','&lt;').replaceAll('>','&gt;').replaceAll('\"','&quot;')\nconst docs=['General notes','GA','IGA','SLD','Schematic diagram','BOM']\nconst stages=['Enquiry','Proposal','Plant Head review','MD Sir review',null,'Client review','Final proposal','Client Confirmation','Client diagram review','Design revision','Electrical design','Mechanical design','Team inbox']\nconst actions=['Create enquiry','Submit for review','Record Plant Head review','Record MD Sir review',null,'Save client review','Save final proposal','Confirm client','Record client acceptance','Resubmit to client','Forward to Mechanical','Release to teams']\nconst routes={Purchase:[5],Mechanical:[0,1,2,3,4],Assembly:[0,1,2,3,4,5]}\nconst sources=['Tender','Key Client','MD Sir','Sales Person','Others']\nconst pages=['Enquiry','Incoming Orders','Design & BOM','Team inbox']\nlet db,projects=[],p,urls=[],page=-1\n\nconst req={}\nif(window.demoMode)queueMicrotask(()=>req.onsuccess())\nelse refresh().catch(err=>$('view').textContent=err.message)\nasync function refresh(id){\n const response=await fetch('/api/projects')\n if(!response.ok)throw Error('Cannot load projects. Check your access.')\n projects=await response.json()\n const index=projects.findIndex(o=>o.id===(id||window.orderId))\n if(index>=0)openProject(index)\n else go(!id&&window.sectionName==='Enquiries'?0:2)\n}\nfunction go(i){\n page=i\n $('nav').innerHTML=pages.map((s,j)=>'\u003cbutton class=\"'+(i===j?'on':'')+'\" onclick=\"go('+j+')\">'+s+'\u003c/button>').join('')\n if(pages[i]===\"Team inbox\")return parent.go(\"Team inbox\");if(i===0)return openProject(-1)\n clearLinks()\n if(i===1)return incomingOrders()\n const filter={'Design & BOM':[1,6,9,10,11],'Review & approval':[2,3,5,8],'Client Confirmation':[7]}\n const allowed=filter[window.sectionName]||stages.map((_,i)=>i)\n $('view').innerHTML='\u003cdiv style=\"overflow:auto\">\u003ctable>\u003ctr>\u003cth>Project\u003c/th>\u003cth>Client\u003c/th>\u003cth>Panel\u003c/th>\u003cth>Source\u003c/th>\u003cth>Job number\u003c/th>\u003cth>Status\u003c/th>\u003cth>\u003c/th>\u003c/tr>'+projects.map((o,j)=>!allowed.includes(o.step)?'':'\u003ctr>'+[o.id,o.customer,o.panel,o.source,o.job||'\u2014'].map(v=>'\u003ctd>'+esc(v)+'\u003c/td>').join('')+'\u003ctd>\u003cem class=blue>'+stages[o.step]+'\u003c/em>\u003c/td>\u003ctd>\u003cbutton onclick=\"openProject('+j+')\">Open \u2192\u003c/button>\u003c/td>\u003c/tr>').join('')+'\u003c/table>\u003c/div>'+(projects.some(o=>allowed.includes(o.step))?'':'\u003cp>No projects at this stage.\u003c/p>')\n}\nfunction backFromProject(){\n if(page===1)return go(1)\n if(window.sectionName==='Enquiries')return enquiryList()\n return parent.go('Dashboard')\n}\nfunction openIncomingProject(i){\n openProject(i)\n const back=$('view').querySelector('button')\n back.textContent='\u2190 Incoming Orders'\n back.removeAttribute('onclick')\n back.addEventListener('click',()=>go(1))\n}\n// Inserted into the embedded project workflow in index.html.\nconst incomingOptions={\n orderStatus:['Pending','In progress','On hold','Completed','Cancelled'],\n orderType:['New order','Repeat order','Service order','Other'],\n priority:['Low','Medium','High','Urgent']\n}\nlet incomingRows=[],demoIncoming=[]\nasync function incomingOrders(){\n $('view').innerHTML='\u003cdiv class=row>\u003cbutton onclick=\"go(0)\">\u2190 Enquiry\u003c/button>\u003cbutton class=primary onclick=\"editIncoming()\">+ Add incoming order\u003c/button>\u003c/div>\u003ch1>Incoming Orders\u003c/h1>\u003cdiv id=incomingEdit>\u003c/div>\u003cdiv id=incomingList>Loading\u2026\u003c/div>'\n try{\n  if(window.demoMode)incomingRows=demoIncoming\n  else{\n   const res=await fetch('/api/incoming-orders')\n   if(!res.ok)throw Error('Cannot load incoming orders.')\n   incomingRows=await res.json()\n  }\n  if($('incomingList'))drawIncoming()\n }catch(err){if($('incomingList'))$('incomingList').textContent=err.message}\n}\nfunction drawIncoming(){\n $('incomingList').innerHTML='\u003cdiv style=\"overflow:auto\">\u003ctable>\u003cthead>\u003ctr>\u003cth>Serial no.\u003c/th>\u003cth>Costing person name\u003c/th>\u003cth>Order status\u003c/th>\u003cth>Order type\u003c/th>\u003cth>Priority\u003c/th>\u003c/tr>\u003c/thead>\u003ctbody>'+\n incomingRows.map(r=>'\u003ctr>\u003ctd>\u003cbutton type=button title=\"Edit incoming order\" onclick=\"editIncoming('+Number(r.serialNo)+')\">'+esc(r.serialNo)+'\u003c/button>'+(r.processDate?'\u003csmall>Updated \u00b7 '+esc(r.processDate)+'\u003c/small>':'')+'\u003c/td>'+\n [r.costingPerson,r.orderStatus,r.orderType,r.priority].map(v=>'\u003ctd>'+esc(v||'\u2014')+'\u003c/td>').join('')+'\u003c/tr>').join('')+\n '\u003c/tbody>\u003c/table>\u003c/div>'+(incomingRows.length?'':'\u003cp>No incoming orders yet.\u003c/p>')\n}\nfunction openLinkedIncoming(i){\n p=projects[i];page=1\n $('view').innerHTML='\u003cdiv class=row>\u003cbutton onclick=\"enquiryList()\">\u2190 Enquiries\u003c/button>\u003c/div>\u003ch1>Incoming Orders \u00b7 '+esc(p.customer)+'\u003c/h1>'+\n (p.enquiryDeadline?'\u003cp>'+timerSpan(p)+'\u003c/p>':'')+'\u003cdiv id=incomingEdit>\u003c/div>'\n tickEnquiries()\n if(!p.incoming){\n  $('incomingEdit').textContent='Incoming order unavailable. Refresh the page.'\n  return\n }\n editIncoming(p.incoming.serialNo,true)\n}\nfunction editIncoming(serial,linked=false){\n const row=linked?p.incoming:incomingRows.find(r=>r.serialNo===serial)||{}\n const select=(key,label)=>'\u003clabel>'+label+'\u003cselect required name=\"'+key+'\">\u003coption value=\"\">Select\u003c/option>'+\n incomingOptions[key].map(v=>'\u003coption '+(v===row[key]?'selected':'')+'>'+esc(v)+'\u003c/option>').join('')+'\u003c/select>\u003c/label>'\n $('incomingEdit').innerHTML='\u003cdiv class=\"box pad\">\u003ch2>'+(serial?'Edit incoming order \u00b7 '+serial:'Add incoming order')+'\u003c/h2>'+\n '\u003cform id=incomingForm>\u003cdiv class=grid>\u003clabel>Costing person name\u003cinput required maxlength=150 name=costingPerson value=\"'+esc(row.costingPerson||'')+'\">\u003c/label>'+\n select('orderStatus','Order status')+select('orderType','Order type')+select('priority','Priority')+processDateField(row.processDate)+'\u003c/div>'+\n '\u003cp id=incomingError role=alert>\u003c/p>\u003cdiv class=row>\u003cbutton class=primary>'+(linked?'Save &amp; continue to Proposal':'Save')+'\u003c/button>'+\n (linked?'':'\u003cbutton type=button onclick=\"$(\\'incomingEdit\\').innerHTML=\\'\\'\">Cancel\u003c/button>')+'\u003c/div>\u003c/form>\u003c/div>'\n $('incomingForm').onsubmit=async e=>{\n  e.preventDefault()\n  const fd=new FormData(e.target)\n  if(serial)fd.set('serialNo',String(serial))\n  e.submitter.disabled=true\n  try{\n   if(window.demoMode){\n    const record=Object.fromEntries(fd)\n    record.serialNo=serial||demoIncoming.length+1\n    record.readyForProposal=1\n    if(linked)p.incoming=record\n    demoIncoming=demoIncoming.filter(r=>r.serialNo!==record.serialNo).concat(record).sort((a,b)=>a.serialNo-b.serialNo)\n   }else{\n    const res=await fetch('/api/incoming-orders',{method:'POST',headers:{'X-Vertex':'1'},body:fd})\n    const data=await res.json()\n    if(!res.ok)throw Error(data.error||'Cannot save incoming order.')\n   }\n   if(linked){\n    page=0\n    if(window.demoMode){\n     const i=projects.indexOf(p);openProject(i)\n    }else await refresh(p.id)\n    return\n   }\n   if($('incomingList'))await incomingOrders()\n  }catch(err){if($('incomingError'))$('incomingError').textContent=err.message}\n  finally{e.submitter.disabled=false}\n }\n}\n\nfunction clearLinks(){urls.forEach(u=>URL.revokeObjectURL(u));urls=[]}\nfunction todayLocal(){\n const d=new Date(),pad=n=>String(n).padStart(2,'0')\n return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())\n}\nfunction processDateField(value=''){\n return '\u003clabel>Process date\u003cinput type=date name=processDate required value=\"'+esc(value||todayLocal())+'\">\u003c/label>'\n}\nfunction clientRoundNumber(o){\n return [1,2,3].find(i=>!o.clientRounds?.[i])||3\n}\nfunction clientRoundLabel(i){return i===1?'Client review':'Client review '+i}\nfunction stageTitle(n,o){return n===5?clientRoundLabel(clientRoundNumber(o)):stages[n]}\nfunction workflowSteps(n,o){\n return stages.map((s,j)=>{\n  if(j===4||window.sectionName==='Enquiries'&&!window.demoMode&&j>7)return ''\n  if(j===5)return [1,2,3].map(i=>{\n   const r=o.clientRounds?.[i],active=n===5&&clientRoundNumber(o)===i\n   return '\u003cdiv class=\"step '+(active?'active':r||n>5?'done':'')+'\">'+(r||n>5?'\u2713 ':'')+clientRoundLabel(i)+(r?.date?'\u003csmall>Updated \u00b7 '+esc(r.date)+'\u003c/small>':'')+personMarkup(r?.personIncharge)+'\u003c/div>'\n  }).join('')\n  return '\u003cdiv class=\"step '+(j===n?'active':j\u003cn&&(j!==9||o.revised)?'done':'')+'\">'+(j===9?'\u21b3 ':j\u003cn?'\u2713 ':'')+s+stepDateMarkup(o,j)+'\u003c/div>'+\n   (j===0&&window.sectionName==='Enquiries'?'\u003cbutton type=button class=step style=\"width:100%;text-align:left\" onclick=\"go(1)\">Incoming Orders'+incomingDateMarkup(o)+'\u003c/button>':'')\n }).join('')\n}\nfunction personInchargeField(){\n return '\u003clabel>Person Incharge\u003cinput name=personIncharge maxlength=150>\u003c/label>'\n}\nfunction personMarkup(name){return name?'\u003csmall>Person Incharge \u00b7 '+esc(name)+'\u003c/small>':''}\nfunction stepDateMarkup(o,step){\n const event=(o?.events||[]).slice().reverse().find(e=>e.fromStep===step&&e.decision!=='Order classification set')\n return (event?.processDate?'\u003csmall>Updated \u00b7 '+esc(event.processDate)+'\u003c/small>':'')+personMarkup(event?.personIncharge)\n}\nfunction incomingDateMarkup(o){\n return o?.incoming?.processDate?'\u003csmall>Updated \u00b7 '+esc(o.incoming.processDate)+'\u003c/small>':''\n}\n\nfunction specLink(o){\n const f=o.specification;if(!f)return ''\n let u=f.url||URL.createObjectURL(f);if(!f.url)urls.push(u)\n return '\u003cp>Technical Specification \u00b7 \u003ca download=\"'+esc(f.name)+'\" href=\"'+u+'\">'+esc(f.name)+'\u003c/a>\u003c/p>'\n}\nfunction clientReviewLink(o){\n if(o.clientRounds)return [1,2,3].map(i=>{\n  const r=o.clientRounds[i];if(!r)return ''\n  return '\u003cb>'+clientRoundLabel(i)+'\u003c/b>'+(r.specification?specLink({specification:r.specification}):'')+(r.remark?'\u003cp>Client remark \u00b7 '+esc(r.remark)+'\u003c/p>':'')\n }).join('')\n\n const f=o.clientReviewSpecification\n return (f?specLink({specification:f}):'')+(o.clientReviewRemark?'\u003cp>Client remark \u00b7 '+esc(o.clientReviewRemark)+'\u003c/p>':'')\n}\nfunction finalSpecLink(o){\n const f=o.finalSpecification;if(!f)return ''\n let u=f.url||URL.createObjectURL(f);if(!f.url)urls.push(u)\n return '\u003cp>Final Technical Specification \u00b7 \u003ca download=\"'+esc(f.name)+'\" href=\"'+u+'\">'+esc(f.name)+'\u003c/a>\u003c/p>'\n}\nfunction clientSpecLink(o){\n const f=o.clientSpecification;if(!f)return ''\n let u=f.url||URL.createObjectURL(f);if(!f.url)urls.push(u)\n return '\u003cp>Technical Specification \u00b7 \u003ca download=\"'+esc(f.name)+'\" href=\"'+u+'\">'+esc(f.name)+'\u003c/a>\u003c/p>'\n}\nfunction finalActions(o){\n const r=o.finalReview||{}\n return '\u003cdiv class=row>\u003cbutton class=primary name=workflowAction value=spec>Save final specification\u003c/button>'+\n '\u003cbutton name=workflowAction value=plant '+(!r.spec||r.plant?'disabled':'')+'>Plant Head review\u003c/button>'+\n '\u003cbutton name=workflowAction value=md '+(!r.plant||r.md?'disabled':'')+'>MD Sir review\u003c/button>\u003c/div>'\n}\nfunction finalReviewStatus(o){\n const r=o.finalReview||{}\n return '\u003cdiv class=grid>'+[['Final specification','spec'],['Plant Head review','plant'],['MD Sir review','md']].map(([label,key])=>\n '\u003cp>\u003cb>'+label+'\u003c/b>\u003cbr>\u003csmall>'+(r[key]?'Recorded \u00b7 '+esc(r[key]):'Pending')+'\u003c/small>\u003c/p>').join('')+'\u003c/div>'\n}\nfunction packet(o,ids){\n return ids.map(k=>{\n let f=o.files[k];if(!f)return ''\n let u=f.url||URL.createObjectURL(f);if(!f.url)urls.push(u)\n return '\u003cp>'+docs[k]+' \u00b7 \u003ca download=\"'+esc(f.name)+'\" href=\"'+u+'\">'+esc(f.name)+'\u003c/a>\u003c/p>'\n }).join('')+(ids.includes(5)&&o.bom.length?'\u003ctable>\u003ctr>\u003cth>Material\u003c/th>\u003cth>Qty\u003c/th>\u003c/tr>'+o.bom.map(b=>'\u003ctr>\u003ctd>'+esc(b.item)+'\u003c/td>\u003ctd>'+b.qty+'\u003c/td>\u003c/tr>').join('')+'\u003c/table>':'')\n}\nfunction material(b={}){return '\u003cdiv class=line>\u003cinput required name=item aria-label=Material placeholder=Material value=\"'+esc(b.item)+'\">\u003cinput required type=number min=1 name=qty aria-label=Quantity placeholder=Qty value=\"'+esc(b.qty)+'\">\u003cbutton type=button onclick=\"this.parentNode.remove()\">\u00d7\u003c/button>\u003c/div>'}\nfunction openProject(i){\n p=i\u003c0?{step:0,files:{},bom:[],history:[]}:projects[i]\n if(window.demoMode&&p.step===4)p.step=5\n if(!window.demoMode&&window.sectionName==='Enquiries'&&p.step>7)return parent.openPO(p.id)\n if(p.step===1){\n  if(window.demoMode&&!p.incoming){\n   const serialNo=Math.max(0,...projects.map(x=>x.incoming?.serialNo||0),...demoIncoming.map(x=>x.serialNo||0))+1\n   p.incoming={serialNo,costingPerson:p.costingIncharge||'',orderStatus:'Pending',orderType:'',priority:'',readyForProposal:0}\n  }\n  if(!p.incoming?.readyForProposal)return openLinkedIncoming(i)\n }\n render()\n}\nfunction render(){\n clearLinks()\n let n=p.step,ids=({9:[0,1,2,3,4,5],10:[3,4],11:[0,1,2]})[n]||[]\n let body=n===0?'\u003cdiv class=grid>\u003clabel>Order received through\u003cselect name=source>'+sources.map(s=>'\u003coption>'+s+'\u003c/option>').join('')+'\u003c/select>\u003c/label>\u003clabel>Source details\u003cinput name=detail>\u003c/label>\u003clabel>Client\u003cinput required name=customer>\u003c/label>\u003clabel>Costing Incharge Name\u003cinput name=costingIncharge maxlength=150>\u003c/label>'+orderClassField()+'\u003c/div>\u003csmall id=timerPreview>\u003c/small>':\n n===1?'\u003clabel>Technical Specification (TS)\u003cinput type=file name=specification '+(p.specification?'':'required')+' accept=\".pdf,.docx,.dwg,.dxf,.png,.jpg,.jpeg\">\u003c/label>'+(p.specification?specLink(p):''):\n n===5?'\u003clabel>Technical Specification\u003cinput type=file name=specification required accept=\".pdf,.docx,.dwg,.dxf,.png,.jpg,.jpeg\">\u003c/label>\u003clabel>Client remark\u003ctextarea name=clientRemark maxlength=2000>\u003c/textarea>\u003c/label>':\n n===6?'\u003clabel>Final Technical Specification\u003cinput type=file name=specification accept=\".pdf,.docx,.dwg,.dxf,.png,.jpg,.jpeg\">\u003c/label>'+(p.finalSpecification?finalSpecLink(p):'')+finalReviewStatus(p):\n n===7?'\u003clabel>Technical Specification\u003cinput type=file name=specification required accept=\".pdf,.docx,.dwg,.dxf,.png,.jpg,.jpeg\">\u003c/label>':\n n===8?'\u003clabel>\u003cinput style=\"display:inline;width:auto\" type=checkbox required> Diagram shared with client\u003c/label>\u003clabel>Client response\u003cselect name=response onchange=\"changes.hidden=this.selectedIndex===0;changes.disabled=changes.hidden\">\u003coption>Accepted\u003c/option>\u003coption>Changes requested\u003c/option>\u003c/select>\u003c/label>\u003cfieldset id=changes hidden disabled>\u003clabel>Changes required\u003ctextarea name=change required>\u003c/textarea>\u003c/label>\u003clabel>Cost impact\u003cselect name=impact onchange=\"extra.disabled=!this.selectedIndex;extra.hidden=extra.disabled\">\u003coption>Within budget\u003c/option>\u003coption>Extra charge\u003c/option>\u003c/select>\u003c/label>\u003clabel>Additional cost (\u20b9)\u003cinput id=extra name=amount disabled hidden required type=number min=0.01 step=0.01>\u003c/label>\u003c/fieldset>':\n n===12?'\u003cp>Released to Purchase, Mechanical and Assembly.\u003c/p>\u003cbutton type=button class=primary onclick=\"go(3)\">View team inbox\u003c/button>':''\n if(ids.length)body+='\u003csmall>'+(n===6?'Attach the design documents and BOM, or keep existing files.':n===9?'Replace at least one affected document.':'Attach the final files for this team.')+'\u003c/small>\u003cdiv class=grid>'+ids.map(k=>'\u003clabel>'+docs[k]+'\u003cinput type=file name=f'+k+' '+([10,11].includes(n)||n===6&&!p.files[k]?'required':'')+' accept=\"'+(k===5?'.xlsx,.csv':'.pdf,.dwg,.dxf,.png,.jpg,.jpeg,.docx')+'\">\u003c/label>').join('')+'\u003c/div>'\n if(n===11)body+='\u003clabel>BOM file\u003cinput type=file name=f5 '+(p.files[5]?'':'required')+' accept=\".xlsx,.csv\">\u003c/label>'+(p.files[5]?packet(p,[5]):'')\n  if(ids.includes(5)||n===11)body+='\u003cdetails open>\u003csummary>BOM materials\u003c/summary>\u003cdiv id=items>'+p.bom.map(material).join('')+'\u003c/div>\u003cbutton type=button onclick=\"items.insertAdjacentHTML(\\'beforeend\\',material())\">+ Material\u003c/button>\u003c/details>'\n $('view').innerHTML='\u003cdiv class=row>\u003cbutton onclick=\"backFromProject()\">\u2190 Projects\u003c/button>\u003cem class=blue>'+stageTitle(n,p)+'\u003c/em>'+(!n&&window.sectionName==='Enquiries'?'\u003cbutton onclick=\"enquiryList()\">View enquiries\u003c/button>':'')+'\u003c/div>\u003ch1>'+esc(n?p.id+' \u00b7 '+p.customer:'New enquiry')+'\u003c/h1>'+(n?'\u003cp>'+[p.panel,p.source,p.detail,p.plan?.po,p.plan?.due&&'Due '+p.plan.due,p.job&&'Job '+p.job].filter(Boolean).map(esc).join(' \u00b7 ')+'\u003c/p>':'')+(n?enquiryTiming(p):'')+'\u003cdiv class=\"layout '+(window.sectionName==='Enquiries'?'enquiry-layout':'')+'\">\u003cdiv class=\"box pad steps\">'+workflowSteps(n,p)+'\u003c/div>\u003cdiv>\u003cdiv class=\"box pad\">\u003ch2>'+stageTitle(n,p)+'\u003c/h2>'+(p.change?'\u003cp class=hold>'+esc(p.change+' \u00b7 '+p.impact+(p.amount?' \u20b9'+p.amount:''))+'\u003c/p>':'')+(n>1&&n!==5&&n!==6&&n!==7?'\u003cdetails open>\u003csummary>Current documents\u003c/summary>'+(n>=2&&n\u003c=5?specLink(p):'')+(n>6?finalSpecLink(p):'')+(n>5?clientReviewLink(p):'')+(n>7?clientSpecLink(p):'')+packet(p,n===7?[5]:[0,1,2,3,4,5])+'\u003c/details>':'')+'\u003cform id=edit>'+body+(n>=1&&n\u003c=7?personInchargeField():'')+(n\u003c12?processDateField():'')+(n\u003c12?(n&&n!==1&&n!==5&&n!==6&&n!==7?'\u003clabel>Notes\u003ctextarea name=notes>\u003c/textarea>\u003c/label>':'')+(n===6?finalActions(p):'\u003cdiv class=row>\u003cbutton class=primary>'+(n===5?'Save '+clientRoundLabel(clientRoundNumber(p)):n===8?'Save client response':actions[n])+'\u003c/button>'+([2,3].includes(n)?'\u003cbutton name=back>Request changes\u003c/button>':'')+'\u003c/div>'):'')+'\u003c/form>\u003c/div>'+(n&&n!==1&&n!==5&&n!==6&&n!==7?'\u003cdiv class=\"box pad\">\u003ch2>Project history\u003c/h2>'+p.history.slice().reverse().map(h=>'\u003csection>'+esc(h)+'\u003c/section>').join('')+'\u003c/div>':'')+'\u003c/div>\u003c/div>'\n $('edit').onsubmit=save\n bindEnquiryTimer()\n}\nasync function save(e){\n e.preventDefault()\n if(!window.demoMode){\n const fd=new FormData(e.target)\n fd.set('id',p.id||'')\n fd.set('versionNo',String(p.versionNo||0))\n fd.set('back',e.submitter.name==='back'?'1':'0')\n  if(p.step===6){\n   if(e.submitter.value==='spec'&&!fd.get('specification')?.size)return alert('Attach the Final Technical Specification.')\n   if(e.submitter.value!=='spec'&&fd.get('specification')?.size)return alert('Save the new specification before reviewing it.')\n   fd.set('workflowAction',e.submitter.value)\n  }\n if(e.target.querySelector('input[type=checkbox]')?.checked)fd.set('shared','1')\n e.submitter.disabled=true\n try{\n const res=await fetch('/api/projects',{method:'POST',headers:{'X-Vertex':'1'},body:fd})\n const result=await res.json()\n if(!res.ok)throw Error(result.error)\n if(result.step===12)return parent.go('Team inbox')\n  if(result.step===8&&p.step===7&&window.sectionName==='Enquiries')return parent.openPO(result.id)\n await refresh(result.id)\n scrollTo(0,0)\n }catch(err){alert(err.message)}\n finally{e.submitter.disabled=false}\n return\n }\n const d=new FormData(e.target),v=k=>String(d.get(k)||'').trim(),n=p.step,o={...p,files:{...p.files}},back=e.submitter.name==='back'\n let label=back?'Changes requested':actions[n],next=back?1:n===3?5:n+1\n if(!n){\n if(!v('customer'))return alert('Enter the client.')\n Object.assign(o,{id:'PR-'+Date.now().toString().slice(-8),customer:v('customer'),panel:v('panel'),source:v('source'),detail:v('detail'),costingIncharge:v('costingIncharge'),orderClass:v('orderClass'),enquiryDeadline:new Date(Date.now()+(v('orderClass')==='Standard'?1:72)*3600000).toISOString()})\n }\n if(n===6){\n  const action=e.submitter.value,r={...(p.finalReview||{})}\n  if(action==='spec'){\n   if(!d.get('specification')?.size)return alert('Attach the Final Technical Specification.')\n   o.finalSpecification=d.get('specification');o.finalReview={spec:v('processDate'),plant:null,md:null};next=6;label='Final proposal saved'\n  }else if(action==='plant'&&r.spec&&!r.plant){\n   o.finalReview={...r,plant:v('processDate')};next=6;label='Final proposal Plant Head reviewed'\n  }else if(action==='md'&&r.plant&&!r.md){\n   o.finalReview={...r,md:v('processDate')};next=7;label='Final proposal MD Sir reviewed'\n  }else return alert('Complete the preceding review first.')\n }\n if(n===8){\n next=v('response')==='Changes requested'?9:10\n if(next===9&&!v('change'))return alert('Describe the changes.')\n if(next===9){o.change=v('change');o.impact=v('impact');o.amount=v('amount');label=[o.change,o.impact,o.amount].join(' ')}\n else if(v('response')==='Changes requested')return alert('Describe the changes.')\n }\n let count=0\n if(n===1&&d.get('specification')?.size)o.specification=d.get('specification')\n if(n===1&&!o.specification)return alert('Attach the Technical Specification.')\n if(n===5){\n  if(!d.get('specification')?.size)return alert('Attach the Technical Specification.')\n  const i=clientRoundNumber(p),r={specification:d.get('specification'),remark:v('clientRemark'),date:v('processDate'),personIncharge:v('personIncharge')}\n  o.clientRounds={...(p.clientRounds||{}),[i]:r}\n  if(i===1){o.clientReviewSpecification=r.specification;o.clientReviewRemark=r.remark}\n  next=i===3?6:5;label=['Client review recorded','Client review 2 recorded','Client review 3 recorded'][i-1]\n }\n  if(n===7){\n   if(!d.get('specification')?.size)return alert('Attach the Technical Specification.')\n   o.clientSpecification=d.get('specification');label='Client confirmed'\n  }\n docs.forEach((s,k)=>{let f=d.get('f'+k);if(f?.size){o.files[k]=f;count++}})\n if(n===10&&count!==2||n===11&&[0,1,2,5].some(k=>!o.files[k]))return alert(\"Attach all required files with non-empty content.\")\n if(n===9&&!count)return alert('Attach the revised document.')\n if(n===9){o.revised=true;next=8}\n if($('items'))o.bom=d.getAll('item').map((item,i)=>({item,qty:Number(d.getAll('qty')[i])}))\n o.step=next\n o.events=[...(p.events||[]),{fromStep:n,processDate:v('processDate'),personIncharge:v('personIncharge'),decision:label}]\n o.history=[...p.history,new Date().toLocaleString('en-IN')+' \u00b7 '+stages[n]+' \u00b7 '+label+' '+v('notes')]\n e.submitter.disabled=true\n const tx=db.transaction('projects','readwrite')\n tx.objectStore('projects').put(o)\n tx.onabort=()=>{e.submitter.disabled=false;alert('Could not save. Check browser storage.')}\n tx.oncomplete=()=>{projects=[o,...projects.filter(q=>q.id!==o.id)];p=o;openProject(0);scrollTo(0,0)}\n}\n// Enquiry countdowns use the saved server deadline.\nlet clockBase=Date.now(),clockMono=performance.now()\nasync function syncEnquiryClock(){\n if(window.demoMode)return\n try{\n  const start=performance.now(),res=await fetch('/api/time')\n  if(!res.ok)return\n  const data=await res.json(),end=performance.now(),stamp=Date.parse(data.now)\n  if(Number.isFinite(stamp)){clockBase=stamp+(end-start)/2;clockMono=end;tickEnquiries()}\n }catch{}\n}\nfunction tickEnquiries(){\n const current=clockBase+performance.now()-clockMono\n document.querySelectorAll('[data-enquiry-deadline]').forEach(el=>{\n  const deadline=Date.parse(el.dataset.enquiryDeadline)\n  if(!Number.isFinite(deadline)){el.textContent='No timer';return}\n  const diff=deadline-current,seconds=Math.ceil(Math.abs(diff)/1000)\n  const days=Math.floor(seconds/86400),hours=Math.floor(seconds%86400/3600)\n  const minutes=Math.floor(seconds%3600/60),secs=seconds%60\n  const pad=n=>String(n).padStart(2,'0')\n  el.textContent=(diff>0?'Time left \u00b7 ':'Overdue \u00b7 ')+(days?days+'d ':'')+pad(hours)+'h '+pad(minutes)+'m '+pad(secs)+'s'\n  el.style.color=diff>0?'':'#b45309'\n })\n}\nfunction timerSpan(o){\n return o.enquiryDeadline?'\u003cstrong data-enquiry-deadline=\"'+esc(o.enquiryDeadline)+'\">Loading timer\u2026\u003c/strong>':'\u003cspan>Not set\u003c/span>'\n}\nfunction orderClassField(){\n return '\u003clabel>Order classification\u003cselect required id=orderClass name=orderClass>\u003coption value=\"\">Select\u003c/option>\u003coption>Standard\u003c/option>\u003coption>Non-standard\u003c/option>\u003c/select>\u003c/label>'\n}\nfunction enquiryTiming(o){\n if(o.orderClass&&o.enquiryDeadline)return '\u003cdiv class=\"box pad\">\u003ch2>Enquiry timer\u003c/h2>\u003cp>'+esc(o.orderClass)+' \u00b7 '+timerSpan(o)+'\u003c/p>\u003csmall>Deadline: '+esc(new Date(o.enquiryDeadline).toLocaleString())+'\u003c/small>\u003c/div>'\n return '\u003cdiv class=\"box pad\">\u003ch2>Enquiry timer\u003c/h2>\u003cp>No classification set for this enquiry.\u003c/p>\u003cform id=classifyForm>\u003cdiv class=grid>'+orderClassField()+processDateField()+'\u003c/div>\u003cp id=classifyError role=alert>\u003c/p>\u003cbutton class=primary>Start timer\u003c/button>\u003c/form>\u003c/div>'\n}\nfunction enquiryList(){\n page=0\n clearLinks()\n $('view').innerHTML='\u003cdiv class=row>\u003cbutton onclick=\"go(0)\">+ New enquiry\u003c/button>\u003cbutton onclick=\"go(1)\">Incoming Orders\u003c/button>\u003c/div>\u003ch1>Enquiries\u003c/h1>'+\n '\u003cdiv style=\"overflow:auto\">\u003ctable>\u003cthead>\u003ctr>\u003cth>Client\u003c/th>\u003cth>Classification\u003c/th>\u003cth>Time left\u003c/th>\u003cth>Status\u003c/th>\u003cth>\u003c/th>\u003c/tr>\u003c/thead>\u003ctbody>'+\n projects.map((o,i)=>'\u003ctr>\u003ctd>'+esc(o.customer)+'\u003c/td>\u003ctd>'+esc(o.orderClass||'Not set')+'\u003c/td>\u003ctd>'+timerSpan(o)+'\u003c/td>\u003ctd>'+esc(o.step>7?'Client Confirmation completed':stageTitle(o.step,o)||'\u2014')+'\u003c/td>\u003ctd>\u003cbutton onclick=\"openProject('+i+')\">Open\u003c/button>\u003c/td>\u003c/tr>').join('')+\n '\u003c/tbody>\u003c/table>\u003c/div>'+(projects.length?'':'\u003cp>No enquiries yet.\u003c/p>')\n tickEnquiries()\n}\nfunction bindEnquiryTimer(){\n tickEnquiries()\n if($('orderClass')&&!p.step){\n  $('orderClass').onchange=e=>{\n   $('timerPreview').textContent=e.target.value==='Standard'?'Timer starts on creation \u00b7 1 hour':e.target.value==='Non-standard'?'Timer starts on creation \u00b7 3 days':''\n  }\n }\n if($('classifyForm'))$('classifyForm').onsubmit=async e=>{\n  e.preventDefault()\n  const fd=new FormData(e.target);fd.set('id',p.id)\n  e.submitter.disabled=true\n  try{\n   if(window.demoMode){\n    p.orderClass=fd.get('orderClass')\n    p.enquiryDeadline=new Date(Date.now()+(p.orderClass==='Standard'?1:72)*3600000).toISOString()\n    render()\n   }else{\n    const res=await fetch('/api/enquiry-classification',{method:'POST',headers:{'X-Vertex':'1'},body:fd})\n    const data=await res.json()\n    if(!res.ok)throw Error(data.error||'Cannot start timer')\n    await refresh(data.id)\n   }\n  }catch(err){if($('classifyError'))$('classifyError').textContent=err.message}\n  finally{e.submitter.disabled=false}\n }\n}\nsetInterval(tickEnquiries,1000)\nsetInterval(syncEnquiryClock,60000)\nsyncEnquiryClock()\n\n\u003c/script>\n\u003cstyle>\n#tour{position:sticky;top:0;background:#10263e;color:white;z-index:3;padding:14px 3%;margin-left:212px}\n#tour small{color:#c1d8f5}#tour button{margin:3px}\n@media(max-width:880px){#tour{margin:0}}\n#tour button.primary{background:var(--accent);color:var(--accent-fg);min-width:84px}#tour{border-bottom:1px solid var(--line)}[hidden]{display:none!important}\u003c/style>\n\u003cscript>\nif(window.demoMode){\n const bar=document.createElement('div')\n bar.id='tour';bar.className='row';document.body.prepend(bar)\n const steps=[\n 'Tender TN-042 opens an MCC enquiry for Apex Industries.',\n 'Design submits five design documents and the material list.',\n 'The Plant Head reviews the panel layout and assembly requirements.',\n 'MD Sir reviews the preliminary drawings and BOM.',\n 'MD Sir approves the package for client review.',\n 'The client approves the initial design.',\n 'Save the final specification and record the Plant Head and MD Sir reviews.',\n 'Record client confirmation with the technical specification.',\n 'The client requests a label change with no additional cost.',\n 'Design updates the schematic and returns it to the client.',\n 'The client accepts the revised diagram.',\n 'Electrical finalises the SLD and schematic for assembly.',\n 'Mechanical finalises the notes, GA and IGA. The package is released.',\n 'Purchase receives the BOM, Mechanical receives all five design files and Assembly receives all six files.'\n ]\n let pos=0,busy=false\n const original=go\n const bom=[{item:'Terminal block',qty:8},{item:'Nut & bolt set',qty:2},{item:'Cable lug',qty:28}]\n async function sampleFile(k,r){\n if(k===5)return new File(['Material,Qty\\r\\n'+bom.map(b=>b.item+','+b.qty).join('\\r\\n')],'BOM.csv',{type:'text/csv'})\n let c=document.createElement('canvas');c.width=900;c.height=460\n let g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,900,460);g.fillStyle='#10263e';g.font='bold 26px Arial'\n g.fillText('VERTEX   /   Apex Industries   \u2022   MCC',40,56);g.fillText(docs[k]+'   /   '+r,40,108)\n g.font='20px Arial';g.strokeStyle='#165ec5';g.lineWidth=3\n let names=[['MCC panel','Label check','Demo only'],['Bay A','Bay B','Bay C'],['Main section','Feeder section','Terminals'],['Incoming','MCC bus','Feeder'],['Control','Relay',r==='Draft'?'Motor':'Motor M1']][k]\n names.forEach((name,j)=>{let x=40+j*280;g.strokeRect(x,167,235,135);g.fillText(name,x+22,242);if(k>2&&j\u003c2)g.fillRect(x+235,230,45,3)})\n g.fillText('SAMPLE ONLY   /   Not for manufacture or installation',40,398)\n return new File([await new Promise(res=>c.toBlob(res))],docs[k]+' - '+r+'.png',{type:'image/png'})\n }\n function controls(){\n bar.innerHTML='\u003cdiv style=\"max-width:78%\">\u003csmall>Sample project \u00b7 '+esc(stages[p.step])+'\u003c/small>\u003cb>'+esc($('edit').querySelector('.primary').textContent)+'\u003c/b>\u003c/div>\u003cbutton class=primary type=submit form=edit>OK\u003c/button>'\n const ok=bar.querySelector('button'),r=p.finalReview||{}\n if(p.step===6){\n  ok.name='workflowAction';ok.value=!r.spec?'spec':!r.plant?'plant':'md'\n  bar.querySelector('b').textContent={spec:'Save final specification',plant:'Plant Head review',md:'MD Sir review'}[ok.value]\n  if(ok.value!=='spec')$('edit').elements.specification.value=''\n }\n $('edit').querySelector('.primary').hidden=true\n $('view').querySelector('button').hidden=true\n scrollTo(0,0)\n }\n document.addEventListener('keydown',e=>{\n if(e.key!=='Enter'||e.repeat||e.isComposing||e.target.matches('textarea,select,button,a,summary,input[type=file]'))return\n e.preventDefault()\n if(!busy)$('edit').requestSubmit(bar.querySelector('button'))\n })\n async function fillDemo(){\n if(pos===13){parent.finishFlow(projects);return}\n const f=$('edit'),field=k=>f.elements.namedItem(k)\n if(!pos){field('detail').value='TN-042';field('customer').value='Apex Industries'}\n if(pos===1){\n  let dt=new DataTransfer();dt.items.add(await sampleFile(0,'Draft'));field('specification').files=dt.files\n }\n if(pos===5){\n  let dt=new DataTransfer();dt.items.add(await sampleFile(0,'Client review'));field('specification').files=dt.files\n  field('clientRemark').value='Technical specification reviewed.'\n }\n if(pos===6||pos===7){\n  if(pos===7||!p.finalReview?.spec){\n   let dt=new DataTransfer();dt.items.add(await sampleFile(0,'Final'));field('specification').files=dt.files\n  }\n }\n if(pos===8||pos===10){\n f.querySelector('[type=checkbox]').checked=true\n if(pos===8){field('response').selectedIndex=1;field('response').dispatchEvent(new Event('change'));field('change').value='Change motor label to M1 on the schematic.'}\n }\n for(let k of ({9:[4],11:[3,4],12:[0,1,2,5]})[pos]||[]){\n let dt=new DataTransfer();dt.items.add(await sampleFile(k,pos===1?'Draft':pos===9?'Revision 1':'Final'));field('f'+k).files=dt.files\n }\n if(field('notes'))field('notes').value=steps[pos]\n controls()\n }\n const oldSave=save\n save=async e=>{\n e.preventDefault();if(busy)return;busy=true\n let prev=p\n await oldSave(e)\n if(p!==prev){pos=p.step===8&&p.revised?10:p.step>=10?p.step+1:p.step;await fillDemo()}\n busy=false\n }\n req.onsuccess=()=>{\n db={}\n db.transaction=()=>{let t={objectStore:()=>({put(){queueMicrotask(()=>t.oncomplete())}})};return t}\n projects=[]\n original(0);fillDemo()\n }\n document.querySelector('aside small').textContent='Sample only \u2022 No changes saved'\n document.querySelector(\"nav\").inert=true\n document.querySelector('main').addEventListener('click',e=>{if(e.target.closest('button')&&!e.target.closest('form'))e.preventDefault(),e.stopPropagation()},true)\n}\n\u003c/script>\n";
load()