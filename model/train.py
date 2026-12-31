"""Tiny BERT supervised fine-tuning for location-aware tuition review. Run from this directory."""
from pathlib import Path
import json, torch, random, base64, time, math
from torch import nn
from torch.nn import functional as F
base=Path('bert')
torch.set_num_threads(2)
torch.manual_seed(130)
vocab={w:i for i,w in enumerate((base/'vocab.txt').read_text(encoding='utf-8').splitlines())}
weights=torch.load(base/'pytorch_model.bin',map_location='cpu',weights_only=True)
P=nn.ParameterDict({k.replace('bert.','').replace('.','_'):nn.Parameter(v.float(),requires_grad='embeddings' not in k) for k,v in weights.items() if k.startswith(('bert.embeddings','bert.encoder')) and v.ndim and 'position_ids' not in k})
head=nn.Linear(128,3)
labels=['境内学费','境外学费','其他条款']
groups=[
['在国内学习阶段的学费为{}元每学年','中方培养期间每年收取{}元学费','境内就读按每学期{}元收取学费','中国校区课程学费每人{}元','在我校就读的学费标准是{}元一年','本校阶段每学年学费为人民币{}元','在华学习学费定为每年{}元','国内段学费暂按每生{}元预收','前两年在南京上课期间学费为{}元','留在国内完成学业按中方标准缴纳学费','国内培养费用按省级学费标准执行','中方大学收取国内阶段学费','境内阶段学费不含住宿','在江苏学习的学费{}万元人民币/年','前三年中方学费由本校收取','境内校区培养费按每学年{}元缴交','国内大学每年向新生收取学费{}元','在校本部学习期间的学费另行公布'],
['在英国大学就读期间按当年标准收取学费','留学学费每年{}英镑','外方学费由合作院校另行收取','赴美交换一年学费为{}美元','海外阶段课程费根据外方通知执行','出国后学费标准以当地公布为准','在加拿大的学费每年{}加元','赴英学习的费用依据英方学费政策','第四年转至国外学习按对方学费标准收费','境外学习阶段学费以录取通知为准','外方校区每学期学费{}欧元','赴国外大学攻读学位学费另算','出境就读应向国外院校缴纳学费','海外院校就读期间课程学费待定','在澳大利亚学习的学费由外方确定','境外培养费用每学年{}元','英国合作院校按国际学生标准计收学费','赴日后按日本合作大学的标准支付学费'],
['住宿费每人每学年{}元','学制为四年','在国内学习的住宿费另行收取','报名费为人民币{}元','境外生活费自理','外方大学提供奖学金','英语单科分数须达到要求','材料提交时间截至六月底','本科招生计划人数另行发布','雅思成绩总分不低于六分','在校期间不得更换专业','学费减免申请须提前提交','国际旅费和签证费用由学生自付','住宿标准以学校安排为准','报到时缴纳教材费{}元','申请截止日期为八月二日','本专业招生人数以官方通知为准','英方要求购买国际学生医疗保险']]
train=[]
for i,lines in enumerate(groups):
 for t in lines:
  for j,pref in enumerate(['','本项目','新生须知，','相关说明，']):
   train.append((pref+t.replace('{}',['28000','35000','1200','3600'][j])+'。',i))
testsets=[
['国内三年学费每生每学年24000元。','校本部学费按学年缴纳。','在中国完成第一阶段需向中方支付学费。','境内第一学期收取学费18000元。','苏州校区本科生每学年学费两万元。','本校学费按本省批准价格执行。','前3年在盐城就读，每年学费26400元。','中方阶段学费一年缴清。','在上海学习期间的学费按公布标准收取。','国内部分课程学费由中方学校代收。'],
['在英国读第四年需按英方学费标准另缴。','境外段费用按外方当年学费政策执行。','赴德留学需每年交12000欧元学费。','日本大学负责收取当地的学费。','海外大学学费按学分结算。','在新西兰完成研究的学费另收。','合作方在国外按年度收取学费。','赴英后每人需缴学费18000英镑。','国外合作学校学费请查阅其官网。','转入澳洲大学后，每学期缴学费一万澳元。'],
['英国宿舍费用由学生承担。','入学前需提供语言证书。','在国内读书需要缴纳书本费。','申请系统在7月底关闭。','专业课由双方教师讲授。','第二学年申请资助须经审核。','国际机票价格自理。','宿舍每年收取1500元。','录取不设英语最低分。','在国外交换一年的保险费用另计。']]
tests=[(t,i) for i,q in enumerate(testsets) for t in q]
assert not set(t for t,_ in tests)&set(t for t,_ in train)
def tok(s):return [vocab['[CLS]']]+[vocab.get(c,vocab['[UNK]']) for c in s if not c.isspace()][:62]+[vocab['[SEP]']]
def forward(data,freeze=False):
 ids=[tok(s) for s,_ in data]; n=max(map(len,ids)); b=len(data)
 inp=torch.tensor([i+[0]*(n-len(i)) for i in ids])
 mask=(inp==0)[:,None,None,:]
 def ln(z,k):return F.layer_norm(z,(128,),P[k+'_weight'],P[k+'_bias'],1e-12)
 def linear(z,k):return F.linear(z,P[k+'_weight'],P[k+'_bias'])
 h=ln(P['embeddings_word_embeddings_weight'][inp]+P['embeddings_position_embeddings_weight'][:n]+P['embeddings_token_type_embeddings_weight'][0],'embeddings_LayerNorm')
 for i in range(2):
  pre=f'encoder_layer_{i}_'
  q,k,v=[linear(h,pre+'attention_self_'+a).reshape(b,n,2,64).transpose(1,2) for a in ['query','key','value']]
  a=(q@k.transpose(-2,-1)/8).masked_fill(mask,-1e5).softmax(-1)
  u=(a@v).transpose(1,2).reshape(b,n,128)
  r=ln(linear(u,pre+'attention_output_dense')+h,pre+'attention_output_LayerNorm')
  h=ln(linear(F.gelu(linear(r,pre+'intermediate_dense')),pre+'output_dense')+r,pre+'output_LayerNorm')
 z=(h*(inp!=0).unsqueeze(-1)).sum(1)/(inp!=0).sum(1,keepdim=True)
 return head(z.detach() if freeze else z)
def ev():
 with torch.no_grad():return forward(tests).argmax(-1).tolist()
def learn(freeze,epochs):
 opt=torch.optim.AdamW([{'params':head.parameters(),'lr':.004 if freeze else .002}]+([] if freeze else [{'params':[p for p in P.values() if p.requires_grad],'lr':.00018}]))
 rng=random.Random(11)
 for e in range(epochs):
  batch=train.copy();rng.shuffle(batch)
  for j in range(0,len(batch),24):
   pairs=batch[j:j+24]; pred=forward(pairs,freeze)
   loss=F.cross_entropy(pred,torch.tensor([y for _,y in pairs]))
   opt.zero_grad();loss.backward();torch.nn.utils.clip_grad_norm_(head.parameters(),1);opt.step()
  print('head' if freeze else 'finetune',e+1,float(loss.detach()),flush=True)
start=time.time()
# Identical head warm-up for the frozen baseline and the tuned model.
learn(True,6);before=ev()
learn(False,7);after=ev()
def score(v):return sum(y==p for (_,y),p in zip(tests,v))
print('frozen',score(before),'tuned',score(after),'of',len(tests),'elapsed',round(time.time()-start,2))
print('wrong',[(s,labels[y],labels[p]) for (s,y),p in zip(tests,after) if y!=p])
report=dict(model='alibaba-pai/pai-bert-tiny-zh',labels=labels,train=len(train),templates=sum(map(len,groups)),test=len(tests),before=score(before),after=score(after),records=[dict(text=s,truth=labels[y],baseline=labels[a],tuned=labels[b]) for (s,y),a,b in zip(tests,before,after)])
Path('metrics.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
# Lossless float32 packing. Keep the full vocabulary, truncate positional table to the 64-token input window.
p={**P,'head_weight':head.weight,'head_bias':head.bias}
def export(k,t):
 a=t.detach().contiguous().numpy()
 if k=='embeddings_position_embeddings_weight':a=a[:64]
 return base64.b64encode(a.tobytes()).decode()
Path('weights.js').write_text('globalThis.JZweights='+json.dumps([vocab,{k:export(k,v) for k,v in p.items()}],ensure_ascii=True,separators=(',',':'))+';',encoding='utf8')
