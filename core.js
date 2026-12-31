/* 简证 1.0 · 输入为同一项目两版公开条款。数字只在完整匹配时参与比较。 */
(function(g){
'use strict'
const school='在盐城工学院学习的学费2.64万元人民币/年。'
const abroad='第4学年到格林威治大学的学费由格林威治大学按该校当年国际学生的学费标准收取。'
const cases=[
{title:'周期变化',name:'海屿学院国际本科（虚构）',years:[2025,2026],docs:[
'招生专业：数字媒体、国际商务。\n授课地点：滨海校区。\n---\n国内学费：每学期人民币4万元。\n申请截止：2025年6月15日。',
'招生专业：数字媒体。\n授课地点：滨海校区。\n申请截止：2026年6月1日。\n---\n录取条件：英语单科达到90分。\n---\n国内学费：每学年人民币8万元。']},
{title:'同周期涨价',name:'望潮学院国际本科（虚构）',years:[2025,2026],docs:[
'招生专业：智能制造。\n授课地点：东校区。\n---\n国内学费：每学年人民币8万元。\n住宿费：每学年人民币1800元。\n申请截止：2025年7月15日。',
'招生专业：智能制造。\n授课地点：南校区。\n---\n申请截止：2026年7月10日。\n---\n国内学费：每学年人民币8.4万元。\n住宿费：每学年人民币1800元。']},
{title:'盐城实证',name:'盐城工学院中英合作班',years:[2025,2026],sources:['https://gjjl.ycit.edu.cn/info/1105/4641.htm','https://gjjl.ycit.edu.cn/info/1105/4661.htm'],docs:[school+'\n'+abroad,school+'\n'+abroad]},
{title:'保险费反例',name:'海屿学院境外交换（虚构）',years:[2025,2026],docs:['境外学费：每学年12000英镑。\n在国外交换一年的保险费用另计。','境外学费：每学年14000美元。\n在国外交换一年的保险费用另计。']}]
const fields=['境内学费','境外学费','学费','住宿费','保险费','招生专业','授课地点','录取条件','申请截止']
const money=(s)=>{
 const line=s.normalize('NFKC').replace(/\s/g,'').replace(/(?<=\d),(?=\d{3}(?!\d))/g,'')
 const coins=[['美元',/美元|USD/i],['英镑',/英镑|GBP/i],['欧元',/欧元|EUR/i],['人民币',/人民币|CNY|RMB|元|¥/i]]
 const currencies=coins.filter(([k,p])=>p.test(k==='人民币'?line.replace(/美元|欧元|加元|日元|澳元|港元|新元/g,''):line))
 const units=[['学期',/每学期|\/学期|一学期/],['学年',/每学年|每年|\/学年|\/年|一年/],['学分',/每学分|\/学分/]].filter(([,p])=>p.test(line))
 const nums=Array.from(line.matchAll(/(\d+(?:\.\d+)?)(万)?/g))
 const currency=currencies.length===1?currencies[0][0]:'',unit=units.length===1?units[0][0]:''
 const num=nums.length===1?nums[0]:null
 let amount=num?Math.round(Number(num[1])*(num[2]?10000:1)*100)/100:null
 const ambiguous=/约|起收|起步|区间|暂|另|待|减免|不低|不高|不含|封顶|预计|最低|最高|起[。；，,]?|[至~～\-—+%]|至少|最多|加收|全程|按.*标准|[加日澳港新]元|奖学金|老生|新生|部分|限于|仅|以上|以下|优惠|分期|包括|含住宿|免收|另计|预科|不超过/.test(line)
 const valid=!!(num&&unit&&currency&&Number.isSafeInteger(Math.round(amount*100))&&amount>0&&!ambiguous)
 const signature=valid?line.replace(num[0],'#').replace(/[。:，；]/g,'').replace(/人民币|CNY|RMB|¥|元/gi,'').replace('每年','每学年'):''
 return {amount,unit,currency,valid,signature}
}
const fmt=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:2})
function identify(s){
 if(/保险/.test(s))return '保险费'
 if(/住宿费/.test(s))return '住宿费'
 if(/学费|培养费/.test(s)){
  if(/国外|外方|海外|境外|英方|赴英|格林威治/.test(s))return '境外学费'
  if(/国内|中方|境内|盐城工学院|本校/.test(s))return '境内学费'
  return '学费'
 }
 if(/专业[：:]|招生专业/.test(s))return '招生专业'
 if(/授课地点|教学地点|上课地点/.test(s))return '授课地点'
 if(/录取条件|报考条件|录取要求/.test(s))return '录取条件'
 if(/申请截止|报名截止|截止日期/.test(s))return '申请截止'
 return ''
}
const clean=t=>t.replace(/^.{1,10}?[：:]/,'').replace(/[。；]$/,'')
function parse(doc,site=false){
 const records={},unknown=[]
 doc.split(/^\s*---\s*$/m).forEach((page,i)=>{
  page.split(/(?<=[。；])|\r?\n/).map(s=>s.trim()).filter(Boolean).forEach(raw=>{
   const title=identify(raw)
   if(!title){unknown.push({raw,loc:site?'第五节':'第 '+(i+1)+' 页'});return}
   const isFee=title.endsWith('费'),m=isFee?money(raw):null
   const value=isFee&&m.valid?fmt(m.amount):clean(raw)
   const unit=isFee?(m.currency&&m.unit?m.currency+' / '+m.unit:'口径待核'):'—'
   const loc=site?'网页第五节':'第 '+(i+1)+' 页'
   ;(records[title]??=[]).push({title,loc,raw,value,unit,m,page:i+1})
  })
 })
 return {records,unknown}
}
function solve(a,b,key){
 const block=why=>({block:true,why,label:'待核查'})
 if(a.length>1||b.length>1)return block('同一字段存在多条原文，请按专业和适用人群拆开核对。')
 if(!a.length||!b.length)return block((a.length?'新版':'旧版')+'未找到对应原文。'+(key==='招生专业'?'缺项不能推断停招。':'请向项目方补证。'))
 const x=a[0],y=b[0]
 if(key.endsWith('费')){
  if(!x.m.valid||!y.m.valid)return block(key==='境外学费'&&/当年/.test(y.raw)?'赴英费用按英方当年标准收取，未列金额。不能用国内单价推算四年总额。':'金额、币种、周期或适用范围不明，需回看原文。')
  if(x.m.currency!==y.m.currency)return block('币种不同，不计算差额或涨幅。')
  if(x.m.unit!==y.m.unit)return block('计费周期不同。先核对每学年缴费次数，不能直接判断涨跌。')
  if(x.m.signature!==y.m.signature)return block('两版的适用条件或表述有差异，请核实后再比较金额。')
  const d=Math.round((y.m.amount-x.m.amount)*100)/100
  if(d===0)return {label:'金额相同',why:'两版金额及计费单位一致，结论仅适用于所列收费范围。'}
  return {label:d>0?'增加':'减少',why:'每'+y.m.unit+(d>0?'增加':'减少')+fmt(Math.abs(d))+(y.m.currency==='人民币'?' 元':y.m.currency)+'，幅度 '+fmt(Math.abs(d/x.m.amount*100))+'%。',delta:d}
 }
 if(x.value===y.value)return {label:'未变',why:'两版条款文字一致。'}
 if(key==='招生专业')return block('专业清单有差异，可能涉及更名或漏列，不能据此认定新增或停招。')
 if(key==='录取条件')return block('条件有变，请确认适用专业及人群。')
 return {label:'文字调整',why:'请核对新旧原句，再决定是否更新咨询材料。'}
}
function compare(c){
 const parsed=c.docs.map(doc=>parse(doc,!!c.sources))
 const rows=fields.map(key=>{
  const [a,b]=parsed.map(p=>p.records[key]||[])
  return {key,a,b,...solve(a,b,key),state:'未复核'}
 }).filter(r=>r.a.length+r.b.length)
 return {rows,unknown:parsed.map(p=>p.unknown)}
}
function approved(rows){return rows.filter(r=>!r.block&&r.state==='已确认'&&r.a.length===1&&r.b.length===1)}
function csv(rows){
 const quote=v=>'"'+String(v).replace(/^[=+@\-\t\r]/,m=>"'"+m).replaceAll('"','""')+'"'
 return '\uFEFF'+[['项目','旧值','旧单位','旧版原文','旧版位置','新值','新单位','新版原文','新版位置','判断','原因','复核状态'],...rows.map(r=>[r.key,...[r.a,r.b].flatMap(group=>['value','unit','raw','loc'].map(k=>group.map(rec=>rec[k]).join(' / ')||'未找到')),r.label,r.why,r.state])].map(row=>row.map(quote).join(',')).join('\r\n')
}
g.JZ={cases,fields,parse,compare,approved,csv,identify,money,fmt}
})(globalThis)
