'use strict'
const assert=require('node:assert/strict')
const gateway=require('../opencsg.js')
const {replay}=require('../evidence.js')
const record=require('../材料/OpenCSG实测.json')
const checks=replay(record)
assert.equal(checks[0].label,'待核查')
assert.equal(checks[0].block,true)
assert.equal(checks[1].block,false)
assert.equal(checks[1].label,'增加')
assert.match(checks[1].why,/4,000 元，幅度 5%/)
assert.deepEqual(record.calls.map(r=>r.estimatedCNY),[0.001408,0.0014102])
for(const [i,r] of record.calls.entries()){
 assert.deepEqual(gateway.validate(JZ.cases[i],r.evidence),r.result)
 assert.deepEqual([r.evidence.old.page,r.evidence.new.page],[2,3])
 assert.equal(r.model,gateway.payload(JZ.cases[i]).model)
 assert.equal(r.responseModel,'deepseek-v4.1-flash-1017')
}
assert.deepEqual(['input','out','reasoning','hit','totalTokens','totalCNY','couponCNY','cashCNY','balanceCNY'].map(k=>record.bill[k]),[505,194,114,0,699,0.0028182,0.0028182,0,0])
const rate=t=>gateway.estimateCharge(1000000,0,0,Date.parse(t+'+08:00')).estimatedCNY
assert.equal(rate('2027-01-01T07:59:59'),1.1)
assert.equal(rate('2027-01-01T08:00:00'),2.2)
assert.equal(rate('2027-01-02T21:59:59'),2.2)
assert.equal(rate('2027-01-02T22:00:00'),1.1)
assert.equal(rate('2027-01-03T13:00:00'),1.1)
assert.equal(gateway.estimateCharge(1000000,0,1000000,Date.parse('2027-01-01T10:00:00+08:00')).estimatedCNY,0.04)
assert.equal(gateway.estimateCharge(10,0,11,0),null)
for(const change of [
 d=>d.calls[0].evidence.old.page=1,
 d=>d.calls[0].evidence.new.quote='国内学费：每学年人民币9万元。',
 d=>d.calls[1].result.why='涨幅 10%',
 d=>d.calls[1].responseModel='wrong-model',
 d=>d.calls[0].verified=false,
 d=>d.calls[1].out++,
 d=>d.bill.couponCNY=0,
 d=>d.bill.totalTokens+=114,
 d=>d.calls.reverse()
]){
 const copy=structuredClone(record)
 change(copy)
 assert.throws(()=>replay(copy))
}
console.log('OpenCSG 离线复核通过。4 条引文和页码、2 项判断、699 个词元、抵扣金额、时段边界及 9 个异常用例均通过。')
