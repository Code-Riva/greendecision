"""Reproducible synthetic scenario (stages 11–14). Python 3 + numpy.
No empirical laundry observations. Run: python Simulasi_AHP_SAW.py
"""
import csv, math
from pathlib import Path
import numpy as np
OUT=Path(__file__).resolve().parent
# kg/month, E0, energy reduction %, W0, water reduction %, investment million,
# own capital million, extra O&M/month thousand, pre-project CFADS/month million,
# existing debt service/month million, 4 readiness flags, technical feasibility
RAW=[
(2400,.24,38,19,35,12,3,65,1.9,.35,'1111',1),
(1600,.25,45,23,48,14,1,70,1.0,.30,'1110',1),
(3500,.21,30,18,28,16,7,90,3.2,.25,'1111',1),
(1100,.20,25,17,30,9,2,45,.65,.25,'1100',1),
(2900,.26,42,22,40,18,5,90,1.4,.65,'1110',1),
(1800,.19,28,16,25,10,4,50,1.6,.25,'1011',1),
(4200,.27,40,24,36,22,9,120,3.8,.65,'1111',1),
(900,.22,32,20,35,8,0,50,.35,.20,'1000',1),
(2100,.23,35,21,42,13,2,60,1.25,.20,'1101',1),
(3100,.28,48,25,45,23,4,100,1.1,.80,'1111',1),
(1500,.18,20,15,18,8,8,40,1.8,.10,'1110',1),
(2600,.25,33,20,30,15,5,75,1.8,.40,'1110',1),
(1300,.22,40,22,44,12,1,50,.85,.35,'1110',0),
(3800,.26,46,24,47,20,6,90,3.1,.40,'1111',1),
(2000,.20,30,18,33,11,3,55,.90,.50,'1101',1),
(1700,.24,50,25,50,24,1,80,2.2,.10,'1111',1),
(2800,.21,36,19,37,14,4,80,2.5,.25,'1110',1),
(1250,.19,22,16,24,9,1,45,.50,.30,'1010',1),
(3300,.24,44,23,38,19,8,90,3.4,.45,'1111',1),
(1000,.18,10,15,10,10,2,100,.55,.10,'1101',1),
]
# All values are assumed simulation parameters, not market observations or regulatory standards.
PARAM={'electricity_rp_kwh':1500,'water_rp_l':12,'loan_nominal_annual_rate':.10,'loan_months':36,'min_readiness':3,'min_dscr':1.2,'max_grant_rp':20_000_000,'sensitivity_delta':.2}
BOUNDS=np.array([[0,50],[0,50],[1,5],[0,60],[1,3],[0,100],[0,20_000_000]],float)
A=np.array([[1,1,2,.5,.5],[1,1,2,.5,.5],[.5,.5,1,1/3,1/3],[2,2,3,1,1],[2,2,3,1,1]])
B=A[np.ix_([3,4,0,1,2],[3,4,0,1,2])]
PROFILES={'Investor':([0,1,2,3,4],A),'CSR':([0,1,2,5,6],B)}
def ahp(a):
    eig,vec=np.linalg.eig(a); i=eig.real.argmax(); w=vec[:,i].real; w/=w.sum(); l=eig[i].real; ci=(l-len(a))/(len(a)-1); return w,l,ci,ci/1.12

def calculate():
    p=PARAM; out=[]
    for i,(kg,e0,es,w0,ws,inv,own,om,cf,existing,flags,tech) in enumerate(RAW,1):
        e1=round(e0*(1-es/100),6); w1=round(w0*(1-ws/100),6); inv*=1e6; own*=1e6; om*=1e3; cf*=1e6; existing*=1e6
        gap=max(0,inv-own); ek=kg*(e0-e1); wl=kg*(w0-w1); net=ek*p['electricity_rp_kwh']+wl*p['water_rp_l']-om; c3=1+sum(map(int,flags)); rate=p['loan_nominal_annual_rate']/12; months=p['loan_months']; loan=gap*rate/(1-(1+rate)**(-months)) if rate else gap/months; ds=existing+loan; dscr=(cf+net)/ds if ds>0 else None
        c=[100*(e0-e1)/e0,100*(w0-w1)/w0,c3,net*12/inv*100,dscr,100*gap/inv,gap]
        common=[]
        if not tech: common.append('Teknis tidak layak')
        if c3<p['min_readiness']: common.append('Kesiapan <3')
        if gap<=0: common.append('Tidak membutuhkan pendanaan')
        if net<=0: common.append('Manfaat finansial bersih <=0')
        if ek<=0 or wl<=0: common.append('Tidak menghemat kedua sumber daya')
        ie=common.copy(); ce=common.copy()
        if dscr is None or dscr<p['min_dscr']: ie.append('DSCR <1,2 atau tidak terdefinisi')
        if gap>p['max_grant_rp']: ce.append('Melebihi batas bantuan')
        r=np.clip((np.array([v if v is not None else 0 for v in c])-BOUNDS[:,0])/(BOUNDS[:,1]-BOUNDS[:,0]),0,1); r[6]=1-r[6]
        out.append(dict(ID=f'A{i:02}',kg=kg,e0=e0,e1=e1,w0=w0,w1=w1,invest=inv,own=own,om=om,cfads0=cf,existing=existing,flags=flags,tech=tech,energy_saved_kwh=ek,water_saved_l=wl,net=net,loan=loan,ds=ds,cfads1=cf+net,c=c,r=r,Investor_eligible=not ie,CSR_eligible=not ce,Investor_reason='; '.join(ie) or 'Layak',CSR_reason='; '.join(ce) or 'Layak'))
    return out

def ranking(rows, profile, weights):
    idx=PROFILES[profile][0]; scores={d['ID']:float(d['r'][idx]@weights) for d in rows if d[profile+'_eligible']}; order=sorted(scores,key=lambda k:(-scores[k],k)); ranks={k:1+sum(s>scores[k]+1e-12 for s in scores.values()) for k in order}; return scores,order,ranks

def sensitivity(rows):
    result=[]; detailed=[]
    for profile,(idx,a) in PROFILES.items():
        w,*_=ahp(a); base,order,rank=ranking(rows,profile,w); ids=list(base); scenarios=[('Baseline',w)]
        for j,k in enumerate(idx):
            for f in [.8,1.2]:
                v=w.copy();v[j]*=f;v/=v.sum();scenarios.append((f'C{k+1} {round((f-1)*100):+d}%',v))
        scenarios.append(('Bobot setara',np.ones(5)/5))
        if profile=='CSR':
            for j in [3,4]:
                v=w.copy();v[j]=0;v/=v.sum();scenarios.append((f'Tanpa C{idx[j]+1}',v))
        for name,v in scenarios:
            scores,o,r=ranking(rows,profile,v); rho=float(np.corrcoef([rank[k] for k in ids],[r[k] for k in ids])[0,1]); overlap=len(set(o[:3])&set(order[:3])); result.append([profile,name,*v.tolist(),o[0],','.join(o[:3]),rho,overlap,max(abs(rank[k]-r[k]) for k in ids)])
            for k in ids:detailed.append([profile,name,k,scores[k],r[k]])
    return result,detailed

def write_csv(path,headers,rows):
    with open(OUT/path,'w',newline='',encoding='utf-8-sig') as f:
        w=csv.writer(f);w.writerow(headers);w.writerows(rows)

def main():
    rows=calculate(); res,detail=sensitivity(rows)
    fields=['ID','kg','e0','e1','w0','w1','invest','own','om','cfads0','existing','flags','tech','energy_saved_kwh','water_saved_l','net','loan','ds','cfads1']; results={p:ranking(rows,p,ahp(a)[0]) for p,(_,a) in PROFILES.items()}
    write_csv('Dataset_Simulasi_20_Laundry.csv',fields+[f'C{i}' for i in range(1,8)]+[f'R{i}' for i in range(1,8)]+['Investor_eligible','Investor_reason','Investor_score','Investor_rank','CSR_eligible','CSR_reason','CSR_score','CSR_rank'],[[d[k] for k in fields]+d['c']+d['r'].tolist()+[v for p in PROFILES for v in [d[p+'_eligible'],d[p+'_reason'],results[p][0].get(d['ID']),results[p][2].get(d['ID'])]] for d in rows])
    write_csv('Sensitivitas_AHP_SAW.csv',['Perspektif','Skenario','w1','w2','w3','w4','w5','Teratas','Top3','Spearman','Top3_overlap','Max_rank_shift'],res)
    write_csv('Sensitivitas_Detail_AHP_SAW.csv',['Perspektif','Skenario','ID','Skor','Ranking'],detail)
    for p,(idx,a) in PROFILES.items():
        w,l,ci,cr=ahp(a); s,o,r=results[p];print(p,'AHP',w,l,ci,cr,'Eligible',len(o)); print([(k,round(s[k],5),r[k]) for k in o]);print('excluded',[(d['ID'],d[p+'_reason']) for d in rows if not d[p+'_eligible']]); print('sensitivity',[(x[1],x[7],round(x[9],4),x[10],x[11]) for x in res if x[0]==p]); assert abs(w.sum()-1)<1e-12 and cr<.1
    for d in rows: assert np.all((d['r']>=0)&(d['r']<=1)); assert d['c'][6]>=0
    print('bounds clipping:',[(d['ID'],[i+1 for i,v in enumerate(d['c']) if v is not None and (v<BOUNDS[i,0]-1e-9 or v>BOUNDS[i,1]+1e-9)]) for d in rows if any(v is not None and (v<BOUNDS[i,0]-1e-9 or v>BOUNDS[i,1]+1e-9) for i,v in enumerate(d['c']))])
if __name__=='__main__':main()
