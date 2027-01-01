// 浏览器与本地脚本共用。只核验已取得的证据，不读取密钥，也不调用模型。
(function(g){
'use strict'
const MODEL='deepseek-v4.1-flash-1017'
const pages=c=>c.docs.map(z=>z.split(/\n---\n/g))
function validate(c,obj){
 const [a,b]=['old','new'].map((k,i)=>{
  const evidence=obj?.[k]
  if(!evidence||!Number.isInteger(evidence.page)||typeof evidence.quote!=='string')return null
  const raw=pages(c)[i][evidence.page-1]
  if(!raw||!raw.split('\n').includes(evidence.quote)||JZ.identify(evidence.quote)!=='境内学费')return null
  return evidence.quote
 })
 if(!a||!b)return {block:true,label:'待核查',why:'模型原文或页码无法核实'}
 const r=JZ.compare(c).rows.find(r=>r.key==='境内学费')
 if(!r||r.a.length!==1||r.b.length!==1||r.a[0].raw!==a||r.b[0].raw!==b)return {block:true,label:'待核查',why:'重复或错配'}
 return {label:r.label,block:!!r.block,why:r.why}
}
// 2027-01-01 模型市场计价快照，按请求开始时的北京时间选档，最终以平台账单为准。
function estimateCharge(input,out,hit,start){
 if(![input,out,hit].every(n=>Number.isSafeInteger(n)&&n>=0)||hit>input)return null
 const local=new Date(start+8*3600000)
 const busy=local.getUTCDay()!==0&&local.getUTCHours()>=8&&local.getUTCHours()<22
 const units=((input-hit)*110+hit*2+out*440)*(busy?2:1)
 return {tariff:busy?'忙时':'默认或闲时',estimatedCNY:units/100000000}
}
function replay(data){
 const {calls,bill}=data
 function check(ok,msg){if(!ok)throw new Error(msg)}
 check(calls.length===2&&bill.date==='2027-01-01'&&bill.model===MODEL,'样本或账单不匹配')
 let units=0
 const results=calls.map((r,i)=>{
  const name='AB'[i]
  check(r.sample===name&&r.http===200&&r.verified===true&&r.model===MODEL&&r.responseModel===MODEL&&r.finish==='stop',name+' 组调用状态异常')
  const result=validate(JZ.cases[i],r.evidence)
  check(r.evidence?.old?.page===2&&r.evidence?.new?.page===3&&!/无法核实|错配/.test(result.why),name+' 组引文或页码不匹配')
  check(['label','block','why'].every(k=>result[k]===r.result[k]),name+' 组复算结果不一致')
  const start=Date.parse(r.utc)-r.ms
  check(Number.isSafeInteger(r.ms)&&r.ms>0&&Number.isFinite(start)&&new Date(start+8*3600000).toISOString().slice(0,10)===bill.date,name+' 组调用日期不匹配')
  const price=estimateCharge(r.input,r.out,r.hit,start)
  check(price&&price.estimatedCNY===r.estimatedCNY&&price.tariff===r.tariff,name+' 组费用复算不一致')
  check(Number.isSafeInteger(r.reasoning)&&r.reasoning>=0&&r.reasoning<=r.out,name+' 组推理用量异常')
  units+=Math.round(price.estimatedCNY*1e8)
  return result
 })
 for(const k of ['input','out','hit','reasoning'])check(calls[0][k]+calls[1][k]===bill[k],'分项用量不匹配')
 check(bill.totalTokens===bill.input+bill.out,'总用量不匹配')
 check(units/1e8===bill.totalCNY&&bill.couponCNY===bill.totalCNY&&bill.cashCNY===0&&bill.balanceCNY===0,'扣费与抵扣不匹配')
 return results
}
const api={MODEL,pages,validate,estimateCharge,replay}
if(typeof module==='object'&&module.exports)module.exports=api
else g.JZEvidence=api
})(globalThis)
