function monthUnit(count){return count===1?' month':' months'}
const grid=document.querySelector('main>.grid')
function field(title,id,value,step=1){
 return '<label>'+title+'<input type="number" min="0" step="'+step+'" id="'+id+'" value="'+value+'"></label>'
}
function panel(title,fields,i){
 return '<section><h2>'+title+'</h2>'+fields+['Monthly payment','Interest paid','Balance left'].map((label,j)=>'<div class="line">'+label+'<b id="v'+i+j+'"></b></div>').join('')+'</section>'
}
document.getElementById('shared').innerHTML=field('Balance at start ($)','balance',300000)
grid.innerHTML=panel('Stay with my bank',field('<span id="rateLabel">Automatic rate (%)</span>','current',2.50,.01)+field('Years left at start','years',25),0)+panel('Switch banks',field('Interest rate (%)','offer',1.90,.01)+field('Loan term (years)','term',25),1)
const el=id=>document.getElementById(id)
const num=id=>Number(el(id).value.replaceAll(',',''))
const today=new Date()
const monthKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')
const dateAt=i=>new Date(Number(el('start').value.slice(0,4)),Number(el('start').value.slice(5))-1+i,1)
const monthName=i=>dateAt(i).toLocaleDateString('en-GB',{month:'short',year:'numeric'})
el('start').value=monthKey(today)
el('switchDate').value=monthKey(dateAt(2))
const overrides=new Map()
const rates={auto:'2.50',bank:'2.20'}
el('assumptions').innerHTML=field('Stay offer (months)','stayMonths',24)+field('Switch offer (months)','switchMonths',24)+field('Stay rate afterwards (%)','stayAfter',2.50,.01)+field('Switch rate afterwards (%)','switchAfter',2.50,.01)
let mode='auto'
el('basis').onchange=()=>{
 if(mode==='bank')rates.bank=el('current').value
 mode=el('basis').value
 el('current').value=mode==='auto'?el('floating').value:rates.bank
 el('rateLabel').textContent=mode==='auto'?'Rate after expiry (%)':'Bank offer (%)'
 update()
}
function formatInput(input){
 const pos=input.selectionStart??0
 const before=input.value.slice(0,pos).replaceAll(',','').length
 const raw=input.value.replaceAll(',','')
 if(!/^\d+(\.\d*)?$/.test(raw))return
 const [whole,fraction]=raw.split('.')
 input.value=whole.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(fraction===undefined?'':'.'+fraction)
 let cursor=0,count=0
 while(cursor<input.value.length&&count<before){
 if(input.value[cursor++]!==',')count++
 }
 input.setSelectionRange(cursor,cursor)
}
const money=x=>x.toLocaleString('en-SG',{style:'currency',currency:'SGD',maximumFractionDigits:0})
function loan(rate,years,wait,count,plan){
 const fixed=plan==='stay'?num('stayMonths'):num('switchMonths')
 const reset=plan==='stay'?num('stayAfter'):num('switchAfter')
 const months=years*12
 let left=num('balance'),interest=[0],rows=[],paid=0
 for(let i=0;i<count;i++){
 const applicable=plan==='floating'||i<wait+fixed?rate:reset
 const r=(i<wait?Number(overrides.get(monthKey(dateAt(i)))??num('floating')):applicable)/1200
 const remaining=(i<wait?num("years")*12:months)-i
 const payment=remaining<=0?0:r?left*r/(-Math.expm1(-remaining*Math.log1p(r))):left/remaining
 const charge=left*r
 rows.push({payment,charge,principal:payment-charge})
 interest.push(interest[i]+charge)
 paid+=payment
 left=remaining<=1?0:Math.max(0,left+charge-payment)
 }
 return {interest,rows,left,paid,payment:rows[0].payment}
}
function switchingCost(months,wait,receipt){
 if(months<=wait)return 0
 const upfront=num('fees')+num('penalty')-num('rebates')
 return upfront-(months>receipt?num('cash'):0)
}
function timeline(wait,receipt){
 const period=num('period')
 const stay=loan(num('current'),num('years'),mode==='auto'?wait:0,period,mode==='auto'?'floating':'stay')
 const delayed=loan(num('offer'),num('term'),wait,period)
 const immediate=loan(num('offer'),num('term'),0,Math.max(period,wait))
 const bridge=loan(num('floating'),num('years'),wait,Math.max(1,wait),'floating')
 const gap=bridge.interest[wait]-immediate.interest[wait]
 const extra=delayed.interest[period]-immediate.interest[period]
 const describe=x=>money(Math.abs(x))+(x<0?' less':' more')
 el('impact').innerHTML=wait?'<b>'+wait+' waiting month'+(wait===1?'':'s')+'</b> · '+money(bridge.paid)+' paid, including '+money(bridge.interest[wait])+' interest.':'Switching at expiry · No waiting costs.'
 el('note').textContent=wait?'You pay '+describe(gap)+' interest during the wait and '+describe(extra)+' interest over '+period+monthUnit(period)+' versus switching on time.':''
 if(el('wait').dataset.key!==el('start').value+':'+wait){
 el('wait').dataset.key=el('start').value+':'+wait
 el('wait').innerHTML=bridge.rows.slice(0,wait).map((row,i)=>'<tr><td>'+monthName(i)+'</td><td><input aria-label="Floating rate '+monthName(i)+'" inputmode="decimal" value="'+(overrides.get(monthKey(dateAt(i)))??el('floating').value)+'"></td><td></td><td></td><td></td><td></td></tr>').join('')
 }
 el('wait').closest('table').hidden=!wait
 Array.from(el('wait').rows).forEach((tr,i)=>{
 const row=bridge.rows[i]
 const input=tr.querySelector('input')
 if(document.activeElement!==input)input.value=overrides.get(monthKey(dateAt(i)))??el('floating').value
 input.oninput=()=>{
 if(input.value==='')overrides.delete(monthKey(dateAt(i)))
 else if(/^\d+(\.\d{0,2})?$/.test(input.value))overrides.set(monthKey(dateAt(i)),input.value)
 else {input.value=overrides.get(monthKey(dateAt(i)))??el('floating').value}
 }
 input.onblur=()=>{input.value=overrides.get(monthKey(dateAt(i)))??el('floating').value}
 ;[row.payment,row.charge,row.principal,row.charge-immediate.rows[i].charge].forEach((x,j)=>tr.cells[j+2].textContent=money(x))
 })
 const n=el('scope').selectedIndex?Math.max(num('years'),num('term'))*12:period
 const pair=[loan(num('current'),num('years'),mode==='auto'?wait:0,n,mode==='auto'?'floating':'stay'),loan(num('offer'),num('term'),wait,n)]
 const share=r=>r.payment?100*r.charge/r.payment:0
 const colors=['#145e51','#994522']
 const rows=pair[0].rows.map((a,i)=>[a,pair[1].rows[i]])
 const gaps=rows.map(([a,b])=>a.charge-b.charge)
 const names=['Stay','Switch']
 const part=(v,r)=>r.payment?money(v)+' · '+(100*v/r.payment).toFixed(1)+'%':'—'
 const duration=monthName(0)+' – '+monthName(n-1)
 const totalGap=pair[0].interest[n]-pair[1].interest[n]
 const verdict=Math.abs(totalGap)<.005?'Equal interest':money(Math.abs(totalGap))+(totalGap>0?' less':' more')+' interest if you switch'
 const heading='<div class="row"><b>'+verdict+'</b><small>'+duration+'</small></div>'
 const x=i=>62+(i+.5)*482/n
 const view=el('views').querySelector('[aria-pressed=true]').textContent
 if(view==='Period totals'){
 const max=Math.max(1,...pair.map(l=>l.paid))
 el('trend').innerHTML=heading+pair.map((l,j)=>{
 const interest=l.interest[n],principal=l.paid-interest
 return '<h3>'+names[j]+' · '+money(l.paid)+' paid</h3><div class="strip"><i style="width:'+100*principal/max+'%"></i><em style="width:'+100*interest/max+'%"></em></div><div class="row"><span>🟩 Principal '+money(principal)+'</span><span>🟧 Interest '+money(interest)+'</span></div>'
 }).join('')+'<p>Net switching costs '+money(switchingCost(n,wait,receipt))+' · excluded from the bars</p>'
 }else{
 const gap=view==='Monthly interest gap'
 const high=gap?Math.max(0,...gaps):100
 const low=gap?Math.min(0,...gaps):0
 const y=v=>156-128*(v-low)/(high-low||1)
 const ticks=Array.from(new Set([low,0,high,gap?high/2:50])).filter(t=>!gap||t!==high/2||!low)
 const guides=ticks.map(t=>'<path stroke="'+(t===0?'#809a91':'#dde7e1')+'" d="M62 '+y(t)+' H544"/><text x="56" y="'+(y(t)+4)+'" text-anchor="end">'+(gap?money(t):t+'%')+'</text>').join('')
 const plot=gap?gaps.map((g,i)=>'<rect x="'+(x(i)-200/n)+'" width="'+400/n+'" y="'+Math.min(y(g),y(0))+'" height="'+Math.abs(y(g)-y(0))+'" fill="'+(g<0?'#bb5735':'#166451')+'"/>').join(''):pair.map((l,j)=>'<polyline stroke="'+colors[j]+'" stroke-width="3" '+(j?'stroke-dasharray="7 4"':'')+' fill="none" points="'+l.rows.map((r,i)=>x(i)+','+y(share(r))).join(' ')+'"/>').join('')
 const legend=gap?'Above zero saves interest. Below zero costs more.':'<b style="color:#145e51">━ Stay</b> &nbsp; <b style="color:#994522">┄ Switch</b> &nbsp; Interest as a percentage of each payment'
 el('trend').innerHTML=heading+'<p>'+legend+'</p><svg viewBox="0 0 560 187" role="img" aria-label="'+view+'">'+guides+plot+'<text x="62" y="180">'+monthName(0)+'</text><text x="544" y="180" text-anchor="end">'+monthName(n-1)+'</text><path id="cursor" stroke="#3c514d" stroke-dasharray="3 3"/></svg><div class="readout" id="point"></div>'
 const show=i=>{
 el('cursor').setAttribute('d','M'+x(i)+' 16V159')
 el('point').textContent=monthName(i)+' · '+rows[i].map((r,j)=>names[j]+' '+(r.payment?part(r.charge,r):'repaid')).join(' / ')+(gap?' · '+money(Math.abs(gaps[i]))+(gaps[i]<0?' more':' saved'):'')
 }
 const graph=el('trend').querySelector('svg')
 graph.onpointermove=graph.onpointerdown=e=>show(Math.max(0,Math.min(n-1,Math.floor(((e.clientX-graph.getBoundingClientRect().left)*560/graph.clientWidth-62)*n/482))))
 show(Math.min(wait,n-1))
 }
 el('bars').innerHTML='<table><thead><tr><th>Month</th><th>Option</th><th>Payment</th><th>Interest</th><th>Principal</th></tr></thead><tbody>'+rows.map((rs,i)=>rs.map((r,j)=>'<tr><td>'+monthName(i)+'</td><td>'+names[j]+'</td><td>'+money(r.payment)+'</td><td>'+part(r.charge,r)+'</td><td>'+part(r.principal,r)+'</td></tr>').join('')).join('')+'</tbody></table>'
 if(wait){
 const after=loan(num('offer'),num('term'),wait,wait+1).rows[wait].payment
 el('note').textContent='From '+monthName(wait)+', the new payment is '+money(after)+' for the first month. '+el('note').textContent
 }
 return [stay,delayed]
}
el('pay').innerHTML='<p>What will you pay to switch?</p>'+field('Exit penalty ($)','penalty',0)+field('Legal and other fees ($)','fees',2000)
el('receive').innerHTML='<p>What cashback or subsidies will you receive?</p>'+field('Cashback ($)','cash',0)+field('Subsidies ($)','rebates',0)+'<label>Cashback receipt month<input type="month" id="receipt"></label>'
el('receipt').value=el('switchDate').value
let customReceipt=false
el('receipt').oninput=()=>{customReceipt=true}
document.querySelectorAll('input[type=number]').forEach(input=>{
 input.inputMode=input.step==='0.01'?'decimal':'numeric'
 input.type='text'
 formatInput(input)
 input.addEventListener('input',()=>formatInput(input))
})
function draw(values,first){
 const svg=document.querySelector('#chart svg')
 const w=svg.clientWidth,n=values.length-1
 const x=i=>52+(w-104)*i/n
 const low=Math.min(0,...values),high=Math.max(0,...values)
 const y=v=>144-112*(v-low)/(high-low||1)
 const points=values.map((v,i)=>x(i)+','+y(v)).join(' ')
 const label=(a,b,t)=>'<text x="'+a+'" y="'+b+'" text-anchor="middle" fill="#21554b" font-size="13">'+t+'</text>'
 svg.setAttribute('aria-label','Net savings from '+money(values[0])+' to '+money(values[n]))
 const split=100*y(0)/190
 svg.innerHTML='<defs><linearGradient id="area" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="190"><stop offset="'+split+'%" stop-color="#d9f2e3"/><stop offset="'+split+'%" stop-color="#fbe1d5"/></linearGradient></defs><polygon fill="url(#area)"  points="'+x(0)+','+y(0)+' '+points+' '+x(n)+','+y(0)+'"/><path stroke="#82958d" stroke-dasharray="5 4" d="M0 '+y(0)+' H'+w+'"/><polyline stroke=" '+(high>0?'#15755d':'#aa4935')+'" stroke-width="3" fill="none" points="'+points+'"/>'+label(15,y(0)+4,'$0')
 for(const i of new Set([0,n,first])){
 if(i<0)continue
 svg.innerHTML+='<circle cx="'+x(i)+'" cy="'+y(values[i])+'" r="5" fill="#115747"/>'
 if(i<0)continue
 if(i===0||i===n)svg.innerHTML+=label(x(i),y(values[i])-13,money(values[i]))+label(x(i),179,i?'Month '+i:'Today')
 else if(x(i)>125&&x(i)<w-125)svg.innerHTML+=label(x(i),y(values[i])-13,'Break-even · '+monthName(i-1))
 }
}
function labelMobileRows(){
 for(const table of document.querySelectorAll('#delay table,#bars table')){
   const headings=Array.from(table.querySelectorAll('th'),th=>th.textContent)
   table.querySelectorAll('tbody td').forEach(td=>td.dataset.label=headings[td.cellIndex])
 }
}
function update(){
 let invalid=false
 if(mode==='auto')el('current').value=el('floating').value
 el('current').readOnly=mode==='auto'
 el('rateLabel').textContent=mode==='auto'?'Base floating rate (%)':'Bank offer (%)'
 el('switchDate').min=el('start').value
 const switchAt=new Date(el('switchDate').value+'-01T00:00:00')
 const wait=(switchAt.getFullYear()-dateAt(0).getFullYear())*12+switchAt.getMonth()-dateAt(0).getMonth()

 if(!customReceipt||!num('cash'))el('receipt').value=el('switchDate').value
 el('receipt').min=el('switchDate').value
 el('receipt').disabled=!num('cash')
 const receiptDate=new Date(el('receipt').value+'-01T00:00:00')
 const receipt=(receiptDate.getFullYear()-dateAt(0).getFullYear())*12+receiptDate.getMonth()-dateAt(0).getMonth()
 document.querySelectorAll('input:not(#wait input)').forEach(input=>{
   if(input.id.startsWith('stay')&&mode==='auto'){
     input.closest('label').hidden=true
     el(input.id+'Error')?.remove()
     return
   }
   if(input.id.startsWith('stay'))input.closest('label').hidden=false
   const positive=['stayMonths','switchMonths','term','years','balance','period'].includes(input.id)
   if(positive)input.min=1
   let hint=el(input.id+'Error')
   if(!hint){
     hint=document.createElement('small')
     hint.id=input.id+'Error'
     hint.className='hint'
     input.closest('label')?.after(hint)
     if(input.id==='period')el('choices').append(hint)
     input.setAttribute('aria-describedby',hint.id)
   }
   const bad=input.id==='receipt'?Boolean(num('cash'))&&(!input.value||receipt<wait):input.type==='month'?!input.value||wait<0||wait>=12*Math.min(num('years'),num('term'))||wait>600:!input.value||!Number.isFinite(num(input.id))||num(input.id)<(positive?1:0)||num(input.id)>Number(input.max||(['years','term'].includes(input.id)?50:1e12))||!(input.inputMode==='decimal'?/^\d+(\.\d{0,2})?$/:/^\d+$/).test(input.value.replaceAll(',',''))
   hint.hidden=!bad
   hint.textContent=bad?(input.id==='receipt'?'Choose the switching month or later.':input.type==='month'?'Switch at or after expiry, within both terms and 600 months.':input.id==='period'?'Enter 1–600 whole months.':positive?'Enter a positive whole number.':'Enter zero or a positive amount in the allowed increments.'):''
   input.setAttribute('aria-invalid',String(bad))
   invalid ||= bad
 })
 document.body.classList.toggle('pending',invalid)
 el('bars').hidden=invalid
 if(invalid){
   el('summary').textContent='Complete the highlighted fields to see the comparison.'
   return
 }

 document.querySelectorAll('#choices button').forEach(b=>b.classList.toggle('active',+b.textContent===num('period')))
 const [a,b]=timeline(wait,receipt)
 labelMobileRows()
 const cost=switchingCost(num('period'),wait,receipt)
 let savings=a.interest.map((x,i)=>x-b.interest[i]-switchingCost(i,wait,receipt))
 const last=savings.at(-1)
 // A tie before switching is not a saving. Ignore gains that later disappear.
 const lastLoss=savings.findLastIndex(value=>value < -0.005)
 const first=savings.findIndex((value,index)=>index>lastLoss && value>=0.005)
 const loss=last<0
 document.querySelector('.hero').classList.toggle('loss',loss)
 el('summary').classList.toggle('loss',loss)
 const cashDifference=a.paid-b.paid-cost
 const debt=b.left-a.left
 el('summary').innerHTML='<b>How the numbers add up over '+num('period')+monthUnit(num('period'))+'</b><p>You pay '+money(Math.abs(cashDifference))+(cashDifference>=0?' less':' more')+' including switching costs. You owe '+money(Math.abs(debt))+(debt>=0?' more':' less')+' on the new loan. '+(loss?'Switching costs ':'You save ')+money(Math.abs(last))+(loss?' more.':'.')+'</p><small>Calculations use full precision. Displayed amounts round to the nearest dollar.</small>'
 draw(savings,first)
 el('total').textContent='Within period · '+(cost<0?'net incentive ':'net cost ')+money(Math.abs(cost))
 document.querySelectorAll('.line:nth-of-type(2)').forEach(row=>row.firstChild.textContent='Interest over '+num('period')+monthUnit(num('period'))+'')
 el('drop').previousElementSibling.textContent=wait?'First payment after switching':a.payment>=b.payment?'Monthly payment drop':'Monthly payment increase'
 el('caption').textContent=loss?'Switching costs more over '+num('period')+monthUnit(num('period'))+'':'Net savings over '+num('period')+monthUnit(num('period'))+''
 el('net').textContent=money(Math.abs(last))
 el('drop').textContent=wait?money(loan(num('offer'),num('term'),wait,wait+1).rows[wait].payment):money(Math.abs(a.payment-b.payment))
 el('even').textContent=first<0?'No savings in period':first===0?'Immediate':monthName(first-1)
 const period=num('period')
 const early=period<=wait
 const lateCash=num('cash')>0&&receipt>=period
 el('warning').textContent=[
 early?'This comparison ends before switching. It excludes all switching fees and incentives.':'',
 lateCash?'Cashback of '+money(num('cash'))+' arrives in '+monthName(receipt)+' and is excluded.':''
 ].filter(Boolean).join(' ')
 el('until').textContent='Offer through '+monthName(wait+num('switchMonths')-1)
 if(early){
   el('drop').previousElementSibling.textContent='Outside period · '+monthName(wait)
   el('even').textContent='Switch pending'
 }
 el('windowText').textContent=monthName(0)+' – '+monthName(period-1)+' · '+period+monthUnit(period)+' from expiry'
 const metric=(title,value,detail)=>'<div><span>'+title+'</span><strong>'+value+'</strong><small>'+detail+'</small></div>'
 const difference=(value)=>Math.abs(value)<0.005?'Same amount':money(Math.abs(value))+(value>0?' more':' less')
 el('account').innerHTML=metric('Cash paid including costs',difference(-cashDifference),'Stay '+money(a.paid)+' · Switch '+money(b.paid+cost))+metric('Debt remaining',difference(debt),'Stay '+money(a.left)+' · Switch '+money(b.left))+metric(cost<0?'Net incentives':'Net switching cost',money(Math.abs(cost)),'Included in cash paid')
 el('timing').textContent=early?'Extend the comparison through '+monthName(wait)+' or later to include the switch.':(first>0?'Month '+first+' from expiry. ':first===0?'Upfront incentives put switching ahead. ':'Switching does not pull ahead within this period. ')+wait+(wait===1?' waiting month included. ':' waiting months included. ')+'Break-even is when interest savings first exceed switching costs and stay at or above those costs through the end of the period.'
 const stayText=mode==='auto'?num('floating')+'% floating throughout':num('current')+'% from '+monthName(0)+' for '+num('stayMonths')+' months through '+monthName(num('stayMonths')-1)+', then '+num('stayAfter')+'%'
 el('scheduleNote').textContent='Stay · '+stayText+'. Switch · '+num('offer')+'% from '+monthName(wait)+' for '+num('switchMonths')+' months through '+monthName(wait+num('switchMonths')-1)+', then '+num('switchAfter')+'%. Waiting months use the floating rate with any monthly edits. All rates are estimates.'

 ;[a,b].forEach((l,i)=>[l.payment,l.interest.at(-1),l.left].forEach((x,j)=>el('v'+i+j).textContent=money(x)))
 document.querySelectorAll('.line:first-of-type').forEach(row=>row.firstChild.textContent='First payment at expiry')
 el('math').textContent='Net savings = current interest − new interest − net switching costs.'
}
let customTerm=false
el('term').oninput=()=>{customTerm=true}
el('years').oninput=()=>{if(!customTerm&&num('years'))el('term').value=el('years').value}
document.querySelectorAll('#choices button').forEach(b=>b.onclick=()=>{el('period').value=b.textContent;update()})
 document.querySelectorAll('#views button').forEach(btn=>btn.onclick=()=>{
 document.querySelectorAll('#views button').forEach(item=>item.setAttribute('aria-pressed',String(item===btn)))
 update()
 })
 window.onresize=update
 el('scope').onchange=update
 document.oninput=update
update()
