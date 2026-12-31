/* 简证. Pure JS forward pass for the fine-tuned 2-layer PAI BERT. */
(function (g) {
'use strict'
const [vocab,w]=g.JZweights
for(const k of Object.keys(w)){
 const bin=atob(w[k]), a=new Uint8Array(bin.length)
 for(let i=0;i<a.length;i++) a[i]=bin.charCodeAt(i)
 w[k]=new Float32Array(a.buffer)
}
const dots=(x,y,start,n)=>{let s=0;for(let i=0;i<n;i++)s+=x[i]*y[start+i];return s}
function linear(x,k){
 const m=w[k+'_weight'],b=w[k+'_bias'],o=new Float32Array(b)
 for(let i=0;i<b.length;i++)o[i]+=dots(x,m,i*x.length,x.length)
 return o
}
function norm(x,k){
 const a=w[k+'_weight'],b=w[k+'_bias'],mean=x.reduce((s,z)=>s+z,0)/128,
 sd=Math.sqrt(x.reduce((s,z)=>s+(z-mean)**2,0)/128+1e-12)
 return x.map((v,i)=>(v-mean)/sd*a[i]+b[i])
}
const plus=(x,y)=>x.map((z,i)=>z+y[i])
const gelu=x=>x*.5*(1+Math.tanh(.7978845608028654*(x+.044715*x**3)))
function predict(text){
 const ids=[vocab['[CLS]'],...Array.from(text.replace(/\s/g,'')).slice(0,62).map(c=>vocab[c]??vocab['[UNK]']),vocab['[SEP]']]
 const e='embeddings_',row=(k,i)=>w[e+k+'_embeddings_weight'].subarray(i*128,(i+1)*128)
 let h=ids.map((id,j)=>norm(plus(plus(row('word',id),row('position',j)),row('token_type',0)),e+'LayerNorm'))
 for(let l=0;l<2;l++){
  const p='encoder_layer_'+l+'_'
  const [q,k,v]=['query','key','value'].map(n=>h.map(x=>linear(x,p+'attention_self_'+n)))
  h=h.map((x,i)=>{
   const u=new Float32Array(128)
   for(const a of [0,64]){
    const z=q[i].subarray(a,a+64),att=k.map(key=>dots(z,key,a,64)/8),m=Math.max(...att),ex=att.map(d=>Math.exp(d-m)),den=ex.reduce((s,t)=>s+t,0)
    for(let j=0;j<ex.length;j++)for(let t=a;t<a+64;t++)u[t]+=ex[j]/den*v[j][t]
   }
   const r=norm(plus(x,linear(u,p+'attention_output_dense')),p+'attention_output_LayerNorm')
   return norm(plus(r,linear(linear(r,p+'intermediate_dense').map(gelu),p+'output_dense')),p+'output_LayerNorm')
  })
 }
 const out=linear(h.reduce(plus).map(d=>d/h.length),'head')
 return ['境内学费','境外学费','其他条款'][out.indexOf(Math.max(...out))]
}
g.classifyJZ=predict
})(globalThis)
