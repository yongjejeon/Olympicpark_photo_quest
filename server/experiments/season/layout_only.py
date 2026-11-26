"""배치(layout)만으로 판정하는 규칙 후보 평가 (2026-11-26 사용자 결정: 계절·세월 차이 때문에 장면 유사도는 판정에 쓰지 않는다).
사례: 계절 쌍(원본끼리) + server/field 현장·집 앞 사진 — sweep.py와 같은 사례를 만든다.
  server/.venv/Scripts/python.exe server/experiments/season/layout_only.py server/experiments/season
"""
import sys, json, itertools, numpy as np
src = open(sys.argv[1] + '/sweep.py', encoding='utf-8').read().split('\ndef decide(')[0]
exec(src)   # cases, names, ids … (sweep.py 앞부분)
def decide(s, l, t, nd, w, cmin, lmin, smin, rel=0.02, near=0.65):   # 지금 판정 (sweep.py와 같음)
    c = w * s + (1 - w) * l
    rivals = (np.arange(len(c)) != t) & (nd < near) & (s > -9)
    best = c[rivals].max() if rivals.any() else -1
    return bool(l[t] >= lmin and c[t] >= cmin and s[t] >= smin and c[t] >= best - rel)

LM = {x['id']: (x['landmark'] or x['id']) for x in json.load(open('data/missions.json', encoding='utf-8'))}
land = np.array([LM.get(n, n) for n in names])

def decide_layout(s, l, t, nd, lmin, rel, same_place_out, use_rel=True):
    """① 배치 ≥ lmin  ② (선택) 상대: 미션 원본의 배치가 다른 원본 중 최고 배치 - rel 이상"""
    if l[t] < lmin: return False
    if not use_rel: return True
    rivals = (np.arange(len(l)) != t) & (s > -9)
    if same_place_out: rivals &= land[:len(l)] != land[t]
    return bool(not rivals.any() or l[t] >= l[rivals].max() - rel)

def summary(f):
    res = {}
    for name, s, l, t, nd, want, grp in cases:
        res.setdefault((grp, want), []).append(f(s, l, t, nd) == want)
    fp = sum(len(v) - sum(v) for (g, w), v in res.items() if not w)
    other_pass = sum(sum(v) for (g, w), v in res.items() if w and g != '계절'); other_n = sum(len(v) for (g, w), v in res.items() if w and g != '계절')
    return sum(res[('계절', True)]), fp, other_pass, other_n, res

print(f'사례 {len(cases)}개 (통과해야 {sum(c[5] for c in cases)}, 실패해야 {sum(not c[5] for c in cases)})\n')
s0 = summary(lambda s, l, t, nd: decide(s, l, t, nd, 0.5, 0.58, 0.48, -1))
print(f'지금 판정: 계절 통과 {s0[0]}/11 | 잘못 통과 {s0[1]}/89 | 현장·집앞 정답 {s0[2]}/{s0[3]}\n')
rows = []
for lmin, rel, same, use_rel in itertools.product(np.arange(0.44, 0.60, 0.01), (0.0, 0.02, 0.04), (True, False), (True, False)):
    if not use_rel and (rel or not same): continue
    sp, fp, op, on, _ = summary(lambda s, l, t, nd: decide_layout(s, l, t, nd, lmin, rel, same, use_rel))
    rows.append((sp, -fp, op, round(lmin, 2), rel, same, use_rel, fp))
print('배치만 (기준별):')
print(' 배치≥   상대비교            계절통과  잘못통과  현장·집앞정답')
for sp, _, op, lmin, rel, same, use_rel, fp in sorted(rows, key=lambda r: (r[3], not r[6], r[4], not r[5])):
    if lmin in (0.46, 0.48, 0.5, 0.52, 0.54):
        rule = f"있음(여유 {rel}, 같은 장소 {'뺌' if same else '포함'})" if use_rel else '없음'
        print(f'  {lmin:.2f}  {rule:22s}  {sp:2d}/11   {fp:2d}/89    {op}/10')
# 배치 분포
pos = [l[t] for n, s, l, t, nd, w, g in cases if w]; neg = [l[t] for n, s, l, t, nd, w, g in cases if not w]
print('\n배치 값: 통과해야', np.round(sorted(pos), 3))
print('        실패해야 상위', np.round(sorted(neg)[-15:], 3))

print('\n잘못 통과하는 것 (A: 배치≥0.50만 / B: + 상대 여유 0.04, 같은 장소 뺌):')
for name, s, l, t, nd, want, grp in cases:
    if want: continue
    a = decide_layout(s, l, t, nd, 0.50, 0, True, False); b = decide_layout(s, l, t, nd, 0.50, 0.04, True, True)
    if a or b: print(f"  [{grp}] {name:38s} 배치 {l[t]:.3f}  A {'통과' if a else '-'}  B {'통과' if b else '-'}")
print('\n떨어지는 정답 (A):')
for name, s, l, t, nd, want, grp in cases:
    if want and not decide_layout(s, l, t, nd, 0.50, 0, True, False): print(f"  [{grp}] {name} 배치 {l[t]:.3f}")
