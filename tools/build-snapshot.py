# แปลง data/snapshot-20261223.txt (ยอดรวมที่อ่านจาก Doctor Assist) เป็นไฟล์ raw รูปแบบเดียวกับ tools/collector.js
import json
M={x['code']:x for x in json.load(open('data/master-facility.json'))}
AG=['0-5','6-12','13-24','25-34','35-44','45-59','60+']
D=['2026-12-%02d'%i for i in range(1,24)]
ents=[]
def add(key,tot,act,can,m,f,mc,fc,ages,agec,days):
    d=[[x,0,0] for x in D]
    for t in days.split():
        k,v=t.split(':'); a,_,b=v.partition('-'); d[int(k)]=[D[int(k)],int(a),int(b or 0)]
    A=[int(v) for v in ages.split('.')]; C=[int(v) for v in agec.split('.')]
    tot,act,can,m,f,mc,fc=map(int,(tot,act,can,m,f,mc,fc))
    assert sum(x[1] for x in d)==tot,('days',key); assert sum(x[2] for x in d)==can,('cancel days',key)
    assert sum(A)==tot,('age',key); assert sum(C)==can,('age cancel',key)
    assert tot-can==act,('active',key); assert mc+fc<=can and m+f<=tot,('sex',key)
    if key.isdigit(): lv,code,name,cat='unit',key,M[key]['name'],('hospital' if M[key]['type']=='โรงพยาบาล' else 'pcu')
    else: lv,code,name,cat=('region' if key.startswith('เขต') else 'province'),'',key,''
    ents.append({'level':lv,'name':name,'code':code,'category':cat,'registered':{'total':tot,'active':act,'cancelled':can},
      'gender':{'male':{'count':m,'cancelled':mc},'female':{'count':f,'cancelled':fc}},
      'age_groups':[{'label':l,'count':a,'cancelled':b} for l,a,b in zip(AG,A,C)],
      'days':[{'date':x,'count':a,'cancelled':b} for x,a,b in d]})
for line in open('data/snapshot-20261223.txt').read().split('\n'):
    if not line: continue
    if line.startswith('ZERO'):
        for c in line.split()[1:]: add(c,0,0,0,0,0,0,0,'0.0.0.0.0.0.0','0.0.0.0.0.0.0','')
    else: add(*line.split('|'))
raw={'format':'hc2570-raw','version':1,'fetched_at':'2026-12-23T00:20:04Z','start':D[0],'end':D[-1],'province':'แม่ฮ่องสอน','area':'01','entities':ents}
json.dump(raw,open('data/health-checkup-raw-20261223.json','w'),ensure_ascii=False,separators=(',',':'))
u=[e for e in ents if e['level']=='unit']; p=[e for e in ents if e['name']=='แม่ฮ่องสอน'][0]
S=lambda l,k: sum(e['registered'][k] for e in l)
pv=[e for e in ents if e['level']=='province']
print('entities',len(ents),'units',len(u))
for k in ('total','cancelled'): print(k,'units',S(u,k),'province',p['registered'][k],'| provinces',S(pv,k),'region',ents[0]['registered'][k])
for i,a in enumerate(D[:-1]):  # วันสุดท้ายยังไม่จบวัน ต้นทางเปลี่ยนได้ระหว่างดึง
    assert sum(e['days'][i]['count'] for e in u)==p['days'][i]['count'],('day recon',a)
print('partial-day difference', sum(e['days'][-1]['count'] for e in u)-p['days'][-1]['count'])
print('not in source',[c for c in M if c not in {e['code'] for e in u}])
