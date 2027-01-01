'use strict'
const $=id=>document.getElementById(id)
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const {cases,compare,approved,csv,identify}=JZ
const picker=['全部','待核查','已确认']
let current,rows,unknown,selected,filter=0,cid=0,alertTimer,modelReady
const storeLocal=new Map()
function tip(s){clearTimeout(alertTimer);$('notice').textContent=s;alertTimer=setTimeout(()=>$('notice').textContent='',3800)}
function pop(html){$('panel').innerHTML=html;if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0}
function pick(i,c=cases[i]){
 cid=i;current=c;filter=0
 if(!storeLocal.has(i)||i===-1)storeLocal.set(i,compare(c))
 ;({rows,unknown}=storeLocal.get(i));selected=0;draw()
}
function draw(){
 $('examples').innerHTML='<span>体验案例</span>'+cases.map((v,i)=>'<button data-i="'+i+'" class="'+(i===cid?'sel':'')+'">'+('ABCD'[i])+'　'+v.title+'</button>').join('')+(cid===-1?'<b>　导入文档</b>':'')
 $('versions').textContent=current.years.join('  /  ')+'　年度对照'
 $('project').textContent=current.name
 $('sub').innerHTML=current.sources?'第五节「学费」原句摘录　'+current.sources.map((a,i)=>'<a href="'+a+'" target="_blank" rel="noopener">'+current.years[i]+' 年简章 ↗</a>').join('　')+'　仅作公开资料核对':cid===-1?'按输入页序定位。编辑或重新导入将重置确认状态。':'自编测试材料，仅演示复核流程。点击任一行查看证据。'
 $('stats').innerHTML=[['核对条款',rows.length],['待核查',rows.filter(r=>r.block).length],['已确认',approved(rows).length]].map(([n,v],i)=>'<div class="'+(i===1?'warn':'')+'"><b>'+v+'</b>'+n+'</div>').join('')
 $('filters').innerHTML=picker.map((n,i)=>'<button class="'+(filter===i?'sel':'')+'" data-filter="'+i+'">'+n+'</button>').join('')
 $('columns').innerHTML='<span>核对项目</span><span>'+esc(current.years[0])+' 旧版</span><span>'+esc(current.years[1])+' 新版</span><span>复核状态</span>'
 const ids=rows.map((_,i)=>i).filter(i=>!filter||(filter===1?rows[i].block:rows[i].state==='已确认'))
 if(!ids.includes(selected))selected=ids[0]
 const val=arr=>arr.length?'<span class="val"><i>'+esc(arr.length>1?'多条原文':arr[0].value)+'</i><small>'+esc(arr[0].unit)+'</small></span>':'<span>未找到</span>'
 $('rows').innerHTML=ids.map(i=>{
  const r=rows[i]
  return '<button class="row '+(i===selected?'chosen':'')+'" data-row="'+i+'" aria-pressed="'+(i===selected)+'"><b>'+r.key+'</b>'+val(r.a)+val(r.b)+'<span class="status '+(r.block?'danger':'')+'">'+r.label+'<small>'+r.state+'</small></span></button>'
 }).join('')||'<p style="padding:20px">此筛选下没有条款。</p>'
 const unknowns=unknown.flatMap((a,i)=>a.map(rec=>esc(current.years[i]+' '+rec.loc+'　'+rec.raw)))
 $('unread').innerHTML=unknowns.length?'<details><summary>另有 '+unknowns.length+' 个未归类片段，请人工检查</summary>'+unknowns.map(z=>'<p>'+z+'</p>').join('')+'</details>':''
 const r=rows[selected]
 if(!r){$('proof').innerHTML='选择“全部”查看已有条款，也可导入其他简章。';return}
 $('proof').innerHTML='<h2>'+r.key+'<span class="status '+(r.block?'danger':'')+'">'+r.label+'</span></h2><p class="why '+(r.block?'block':'')+'">'+esc(r.why)+'</p>'+
 [r.a,r.b].map((a,i)=>a.length?a.map(rec=>'<blockquote><small>'+esc(current.years[i])+' 年　'+rec.loc+'</small>'+esc(rec.raw).replace(/每学期|每学年|\/年|\d+(?:\.\d+)?万?元|当年国际学生|保险费用/g,v=>'<mark>'+v+'</mark>')+'</blockquote>').join(''):'<blockquote><small>'+esc(current.years[i])+' 年</small>未找到对应原文</blockquote>').join('')+
 '<div id="ai"><button class="try" id="model">微调模型试判收费范围 ↗</button><small>本地 Tiny BERT 仅作提示，金额由程序核算。</small></div>'+
 ((cid===0||cid===1)&&r.key==='境内学费'?'<a style="display:inline-block;margin:3px 0 8px;font-size:14px" href="materials.html#gateway" target="_blank" rel="noopener">查看 '+('AB'[cid])+' 组 OpenCSG 实测记录 ↗</a>':'')+
 '<div class="actions"><button data-status="'+(r.state==='暂缓'?'未复核':'暂缓')+'">'+(r.state==='暂缓'?'恢复复核':'暂缓')+'</button><button class="main" '+(r.block?'disabled':'')+' data-status="'+(r.state==='已确认'?'未复核':'已确认')+'">'+(r.block?'需补证':r.state==='已确认'?'撤销确认':'确认此项')+'</button></div>'
 $('model').onclick=()=>tryModel((r.b[0]||r.a[0]).raw)
}
$('examples').onclick=e=>{if(e.target.dataset.i!==undefined)pick(+e.target.dataset.i)}
$('filters').onclick=e=>{if(e.target.dataset.filter!==undefined){filter=+e.target.dataset.filter;draw()}}
$('rows').onclick=e=>{const b=e.target.closest('[data-row]');if(!b)return;selected=+b.dataset.row;draw();if(innerWidth<=950)$('proof').scrollIntoView({behavior:'smooth',block:'nearest'})}
$('proof').addEventListener('click',e=>{
 const s=e.target.dataset.status,r=rows[selected]
 if(!s||!r||(s==='已确认'&&r.block))return
 r.state=s;draw();tip(r.key+' · '+s)
})
function download(text,name){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8;'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
$('csv').onclick=()=>download(csv(rows),'简证_'+current.years.join('_')+'_内部复核清单.csv')
$('family').onclick=()=>{
 const a=approved(rows)
 if(!a.length){tip('请先根据原文确认一项可发布条款。');return}
 pop('<div id="familydoc"><b>简证　家长说明</b><h1>'+esc(current.name)+'</h1><p>'+esc(current.years.join(' 至 '))+' 年简章对照。本页只列老师已确认的事项，最终以学校发布的文件为准。</p>'+
 a.map(r=>'<div class="familyrow"><h3>'+r.key+'</h3>'+esc(r.b[0].raw)+'　'+esc(r.why)+'<small>上版　'+esc(r.a[0].raw)+'</small><small>出处　'+esc(current.years[0])+' 年 '+r.a[0].loc+'　'+esc(current.years[1])+' 年 '+r.b[0].loc+'</small></div>').join('')+
 '<p class="muted">未列出的收费项目或申请条件，请另向学校核实。请勿据此推算全部学年总费用。</p></div><button class="main noprint" id="print">打印或保存为 PDF</button>')
 $('print').onclick=()=>window.print()
}
async function readPDF(f){
 if(f.size>10*1024*1024)throw Error('请选用 10 MB 以内的文本型 PDF。')
 const lib=await import('./vendor/pdf.min.mjs')

 lib.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.mjs',location.href).href
 const pdf=await lib.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false}).promise
 const pages=[]
 try{
  if(pdf.numPages>40)throw Error('仅支持 40 页以内的公开简章。')
  for(let i=1;i<=pdf.numPages;i++){
   const page=await pdf.getPage(i),data=await page.getTextContent()
   const text=data.items.map(t=>(t.str||'')+(t.hasEOL?'\n':'')).join('').trim()
   if(!text)throw Error('第 '+i+' 页无文字层，请手工转录后按页粘贴。')
   pages.push(text)
  }
  return pages.join('\n---\n')
 }finally{await pdf.destroy()}
}
$('input').onclick=()=>{
 pop('<h2>导入同一项目的两版简章</h2><p class="muted">仅用公开材料。支持文本型 PDF 或按页粘贴，单独一行 --- 表示换页。多栏和扫描件请先核对文字。重新对照会清除导入文档的复核记录。</p><label>项目名称<input id="name" maxlength="55" value="'+esc(current.name)+'"></label><div class="pair">'+current.docs.map((doc,i)=>'<div><label>'+(i?'新版年份':'旧版年份')+'<input type="number" min="1900" max="2100" id="y'+i+'" value="'+current.years[i]+'"></label><input aria-label="导入'+(i?'新版':'旧版')+'PDF" type="file" accept=".pdf" id="f'+i+'"><textarea aria-label="'+(i?'新版':'旧版')+'正文" id="d'+i+'" maxlength="50000">'+esc(doc)+'</textarea></div>').join('')+'</div><p class="danger" id="error"></p><button id="compare" class="main">重新核对</button>')
 let busy=0
 for(const i of [0,1])$('f'+i).onchange=async e=>{
  const f=e.target.files[0];if(!f)return
  const d=$('d'+i),error=$('error'),run=$('compare');busy++;run.disabled=true;d.value='';error.textContent='正在本地读取…'
  try{d.value=await readPDF(f);error.textContent=''}
  catch(x){error.textContent=location.protocol==='file:'?'请用在线演示页或本地 HTTP 服务打开 PDF，也可直接粘贴。':x.message}
  finally{busy--;run.disabled=!!busy}
 }
 $('compare').onclick=()=>{
  const years=[+$('y0').value,+$('y1').value],docs=[$('d0').value.trim(),$('d1').value.trim()],name=$('name').value.trim()
  if(!name||years.some(y=>!Number.isInteger(y)||y<1900||y>2100)||years[0]>=years[1]||docs.some(t=>!t||t.length>50000)){$('error').textContent='请核对项目名、年份顺序和两份正文，每版限 5 万字。';return}
  pick(-1,{name,years,docs});$('dlg').close()
 }
}
$('help').onclick=()=>pop('<h2>先试两组学费，再查盐城原文</h2><p>在 A 中查看周期不同的学费，试试能否确认。切换到 B，读完两版证据，再点“确认此项”和“预览家长版”。</p><p>C 提供盐城工学院两年简章的原文链接。D 保留了模型误判的保险费案例，点保险费一行再试判。模型的建议不能代替人工确认。</p><p>“内部清单”会导出全部已识别条款。尚未归类的原文会另外列在表下，请人工检查。原型适合单项目、逐行列出的条款，不能穷尽复杂表格或跨页脚注。</p><p><a href="样本/B-2025.pdf">下载 B 旧版</a>　　 <a href="样本/B-2026.pdf">下载 B 新版</a>　　 <a href="材料/家长说明.pdf">家长版示例</a></p><p class="muted">网页只在本机处理导入内容。独立脚本已通过 OpenCSG 网关核验 A、B 两组自编简章。<a href="materials.html#gateway" target="_blank" rel="noopener">查看原句、用量与账单</a></p>')
function load(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s)})}
async function tryModel(raw){
 pop('<h2>微调模型试判</h2><p>判断一句话讲的是境内学费、境外学费还是其他条款。最多取前 62 个非空字符。</p><textarea id="sentence" aria-label="试判原文">'+esc(raw)+'</textarea><button class="main" id="infer" disabled>试判</button> <button id="bad">载入保险费反例</button><hr><div id="answer">正在加载本机推理所需的模型文件，首次约 17 MB…</div><p class="muted">PAI BERT Tiny 中文版。自编留出题中，冻结编码器判对 20/30，继续微调后判对 26/30。模型只提示范围，不参与发布决定。</p>')
 const box=$('sentence'),answer=$('answer'),run=$('infer')
 function go(){const s=box.value.trim();if(!s)return;const v=classifyJZ(s),rule=identify(s)
 answer.innerHTML='<h3>模型建议　'+v+'</h3><p>规则识别　'+(rule||'未归类')+'</p>'+((v==='其他条款'?(!rule||!rule.includes('学费')):v===rule)?'<p class="status">仍需对照原句，金额与周期另行检查。</p>':'<p class="why block">两者存在分歧，请复核收费项目和适用范围。试判不会改写差异表。</p>')}
 $('bad').onclick=()=>{box.value='在国外交换一年的保险费用另计。';if(!run.disabled)go()}
 try{modelReady??=load('model/weights.js').then(()=>load('model/infer.js'));await modelReady;run.disabled=false;run.onclick=go;go()}catch(e){modelReady=null;answer.textContent='模型加载失败，请检查网络或使用完整离线包。'}
}
pick(0)
