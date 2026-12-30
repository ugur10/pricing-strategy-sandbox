// The server and the offline build return the same escaped Go view.
const $ = selector => document.querySelector(selector)
const form = $('#assumptions')
const inputs = form.elements
const scrub = $('#scrub')
const storage = 'price-studio.v1.'
const fields = ['current','proposed','rate','expected','visitors']
let generation = 0, request, debounce, lastGood
const get = (k, fallback) => {
  try {return JSON.parse(localStorage.getItem(storage+k)) ?? fallback}
  catch {return fallback}
}
const put = (k,value) => {
  try {localStorage.setItem(storage+k, JSON.stringify(value));return true}
  catch {return false}
}
const list = get('scenarios',[])
const saved = Array.isArray(list) ? list.filter(x=>x && x.inputs && x.metrics && fields.every(k=>typeof x.inputs[k]==='string')) : []
const examples = Object.fromEntries(fields.map(k=>[k,inputs[k].defaultValue]))
const state = () => Object.fromEntries(fields.map(k=>[k,inputs[k].value]))
const numeric = v => Number(v.trim().replace(',','.'))
function updateScale(adjustMax=true){
  const v=numeric(inputs.expected.value)
  const r=numeric(inputs.rate.value)
  const threshold=r*numeric(inputs.current.value)/numeric(inputs.proposed.value)
  if(adjustMax){
    const high=Math.max(10,r*1.4,v*1.15)
    scrub.max=Number.isFinite(high)?Math.min(100,Math.ceil(high/5)*5):100
  }
  if(Number.isFinite(v))scrub.value=v
  const valid=Number.isFinite(v)&&v>=0&&v<=100&&inputs.expected.value.trim()
  $('#reading').textContent=valid?String(v)+'%':'Set rate'
  const tick=$('#tick')
  tick.hidden=!(threshold>=0&&threshold<=Number(scrub.max))
  if(!tick.hidden)tick.style.left=(100*threshold/Number(scrub.max))+'%'
  $('.ticks span:nth-child(2)').textContent=tick.hidden?'': 'Break-even '+(threshold>0&&threshold<0.0001?'<0.0001':Number(threshold.toFixed(4)))+'%'
  $('#limit').textContent=scrub.max+'%'
}
function updateTrials() {
  const strip=$('.price-strip')
  const delta=$('.delta')
  const rows=Array.from(document.querySelectorAll('.ladderRow[data-price]'))
  const returnFocus=strip.contains(document.activeElement)
  strip.replaceChildren()
  $('#trials').hidden=!delta||!rows.length
  if($('#trials').hidden)return
  $('.outcome-now').textContent=delta.textContent
  $('.impact-now').dataset.direction=$('.chart').dataset.direction
  for(const row of rows){
    const trial=document.createElement('button')
    trial.type='button'
    trial.setAttribute('aria-pressed',row.getAttribute('aria-pressed'))
    const [price,rate]=row.children
    trial.append(price.cloneNode(true),rate.cloneNode(true))
    trial.setAttribute('aria-label',price.textContent+' · Break-even conversion '+rate.textContent)
    trial.onclick=()=>{
      if(trial.getAttribute('aria-disabled')==='true')return
      inputs.proposed.value=row.dataset.price
      update()
    }
    strip.append(trial)
  }
  if(returnFocus)strip.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
}
function update(fromSlider=false){
  drawEconomics()
  for(const choice of document.querySelectorAll('.price-strip button'))choice.setAttribute('aria-disabled','true')
  $('.outcome-now').textContent='…'
  const id=++generation
  const data=state()
  const query=new URLSearchParams(data)
  updateScale(!fromSlider)
  request?.abort()
  clearTimeout(debounce)
  $('#save').disabled=true
  $('#print').disabled=true
  $('#answer').setAttribute('aria-busy','true')
  const status=$('#status')
  status.textContent='Updating…'
  debounce=setTimeout(async()=>{
    try {
      let html
      if(window.studio)html=studio.price(query.toString())
      else {
        request=new AbortController()
        const response=await fetch('/',{method:'POST',body:query,headers:{'X-Studio-Partial':'answer'},signal:request.signal})
        if(!response.ok)throw Error()
        html=await response.text()
      }
      if(id!==generation)return
      if(!html.includes('id="answer"'))throw Error()
      const wasOpen=$('#alternatives')?.open
      $('#answer').outerHTML=html
      drawCurve()
      if(wasOpen && $('#alternatives'))$('#alternatives').open=true
      $('.glance b').textContent=$('.hero')?'Break-even '+$('.hero').textContent:'Check inputs'
      $('.glance span').textContent=$('.delta')?.textContent || 'See details ↓'
      for(const row of document.querySelectorAll('[data-price]')){
        row.setAttribute('aria-pressed',numeric(row.dataset.price)===numeric(inputs.proposed.value))
        row.onclick=()=>{
          inputs.proposed.value=row.dataset.price
          update()
          form.scrollIntoView({block:'start'})
          inputs.proposed.focus({preventScroll:true})
        }
      }
      updateTrials()
      const valid=!!$('.hero')
      $('#save').disabled=!valid
      $('#print').disabled=!valid
      lastGood=valid?data:null
      const same=fields.every(k=>examples[k]===data[k])
      status.textContent=!put('draft',data)?'Session only':same?'Example values':'Draft saved'
    }catch(err){
      if(id!==generation)return
      $('#trials').hidden=true
      status.textContent='Calculation failed'
      $('#answer').removeAttribute('aria-busy')
      $('.glance b').textContent='Unavailable'
      $('.glance span').textContent='Retry ↓'
      $('#answer').textContent='Could not refresh the result. Try again.'
      const retry=document.createElement('button')
      retry.textContent='Retry'
      retry.onclick=()=>update()
      $('#answer').append(retry)
    }
  },window.studio?0:110)
}
function load(data){
  for(const k of fields) inputs[k].value=data[k]??''
  update()
}
function showSaved(){
  const holder=$('#records')
  holder.replaceChildren()
  $('#empty').hidden=!!saved.length
  $('#count').textContent='Saved ('+saved.length+')'
  $('#csv').disabled=!saved.length
  for(const [idx,entry] of saved.entries()){
    const row=document.createElement('div')
    row.className='record'
    function part(title,content){
      const el=document.createElement('div')
      const label=document.createElement('small')
      label.textContent=title
      el.append(label,document.createTextNode(content))
      row.append(el)
    }
    const d=entry.inputs,m=entry.metrics
    part('Price','$'+d.current+' → $'+d.proposed)
    part('Visitors',d.visitors||'—')
    part('Conversion', d.rate+'% → '+(d.expected?d.expected+'%':'—'))
    part('Break-even',m.threshold)
    part('New revenue',m.after||'—')
    const actions=document.createElement('div')
    const loadBtn=document.createElement('button')
    loadBtn.textContent='Load'
    loadBtn.className='load'
    loadBtn.onclick=()=>{load(d);$('.title').scrollIntoView({block:'start'})}
    const remove=document.createElement('button')
    remove.textContent='Remove'
    remove.onclick=()=>{
      if(!confirm('Remove this saved price comparison?'))return
      const next=saved.filter((_,i)=>i!==idx)
      if(!put('scenarios',next)){alert('Unable to change saved scenarios.');return}
      saved.splice(idx,1)
      showSaved()
    }
    actions.append(loadBtn,remove)
    row.append(actions)
    holder.append(row)
  }
}
$('#save').onclick=()=>{
  if(!lastGood||$('#save').disabled)return
  const text=selector=>$(selector)?.textContent || ''
  const entry={inputs:lastGood,metrics:{threshold:text('.hero'),required:text('#needed'),current:text('#before-count'),projected:text('#after-count'),before:text('#before'),after:text('#after'),change:text('.delta')}}
  const next=[entry,...saved.filter(x=>!fields.every(k=>entry.inputs[k]===x.inputs[k]))]
  if(!put('scenarios',next)){alert('Could not save. Check browser storage.');return}
  saved.splice(0,saved.length,...next)
  showSaved()
  $('#status').textContent='Scenario saved'
  $('#archive').scrollIntoView({block:'nearest'})
}
$('#csv').onclick=()=>{
  const quote=value=>{
    let s=String(value??'')
    if(/^\s*[=+@-]/.test(s))s="'"+s
    return '"'+s.replaceAll('"','""')+'"'
  }
  const rows=[['Current price USD','Proposed price USD','Current conversion %','Expected conversion %','Visitors','Break-even conversion','Paid signups needed','Current signups','Proposed signups','Current MRR','Proposed MRR','Monthly change']]
  for(const {inputs:d,metrics:m} of saved){
    rows.push([...fields.map(k=>d[k]),m.threshold,m.required,m.current,m.projected,m.before,m.after,m.change])
  }
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([rows.map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
  a.download='pricing-scenarios.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
form.oninput=event=>{
  const slider=event.target===scrub
  if(slider)inputs.expected.value=scrub.value
  update(slider)
}
form.onsubmit=e=>{e.preventDefault();update()}
$('#reset').onclick=()=>load(examples)
$('#print').onclick=()=>window.print()
if(window.studio)$('#privacy').textContent='Calculations stay in this browser. Export your scenarios before clearing browser data.'
for(const el of document.querySelectorAll('.enhanced'))el.hidden=false
$('button[type=submit]').hidden=true
showSaved()
const drawEconomics=worksheet()
load(get('draft',examples))
