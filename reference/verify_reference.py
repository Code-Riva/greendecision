"""Verify reproducibility of the original Python oracle; does not test a web app."""
import csv, json, math
from pathlib import Path
import Simulasi_AHP_SAW as s
ROOT=Path(__file__).resolve().parent

def read(path):
    with open(path, encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))
def near(a,b):
    assert math.isclose(float(a),float(b),rel_tol=1e-12,abs_tol=1e-8),(a,b)
def same_csv(a,b):
    assert len(a)==len(b)
    for x,y in zip(a,b):
        assert x.keys()==y.keys()
        for k in x:
            if k in ('ID','flags') or x[k]=='' or y[k]=='':
                assert x[k]==y[k],(k,x[k],y[k]);continue
            try: fx,fy=float(x[k]),float(y[k])
            except ValueError: assert x[k]==y[k],(k,x[k],y[k]);continue
            near(fx,fy)
rows=s.calculate(); assert len(rows)==20
expected=json.loads((ROOT/'expected_baseline.json').read_text())
for profile,(indices,matrix) in s.PROFILES.items():
    w,l,ci,cr=s.ahp(matrix); scores,order,ranks=s.ranking(rows,profile,w); e=expected[profile]
    assert len(order)==e['eligibleCount']==15 and order==e['orderedIds'] and ranks==e['ranks']
    for a,b in zip(w,e['weights']):near(a,b)
    for a,b in [(l,e['lambdaMax']),(ci,e['CI']),(cr,e['CR'])]:near(a,b)
    for k,v in scores.items():near(v,e['scores'][k])
    print(f'{profile}: {len(order)} eligible, top {order[0]}, score {scores[order[0]]:.12f}, CR={cr:.12f}')
# Directly compare current oracle calculations against the immutable original root dataset.
original=read(ROOT.parent/'Dataset_Simulasi_20_Laundry.csv')
assert len(original)==20
for raw,calc in zip(original,rows):
    assert raw['ID']==calc['ID'] and raw['flags']==calc['flags']
    for j in range(7):near(raw[f'C{j+1}'],calc['c'][j]);near(raw[f'R{j+1}'],calc['r'][j])
    for k in ['kg','e0','e1','w0','w1','invest','own','om','cfads0','existing','tech','energy_saved_kwh','water_saved_l','net','loan','ds','cfads1']:near(raw[k],calc[k])
    for p,e in expected.items():
        assert raw[p+'_eligible']==str(calc[p+'_eligible']) and raw[p+'_reason']==calc[p+'_reason']
        if calc[p+'_eligible']:near(raw[p+'_score'],e['scores'][calc['ID']]);assert int(raw[p+'_rank'])==e['ranks'][calc['ID']]
        else:assert raw[p+'_score']==raw[p+'_rank']==''
same_csv(original,read(ROOT/'Dataset_Simulasi_20_Laundry.csv'))
res,detail=s.sensitivity(rows)
for name,actual in [('Sensitivitas_AHP_SAW.csv',res),('Sensitivitas_Detail_AHP_SAW.csv',detail)]:
    ref=read(ROOT/name); assert len(ref)==len(actual)
    keys=list(ref[0]); same_csv(ref,[dict(zip(keys,map(str,r))) for r in actual])
assert len(res)==26 and len(detail)==390
print('PASS: 20 raw/derived rows, 30 baseline ranked rows, 26 sensitivity scenarios, 390 scenario results.')
