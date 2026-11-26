"""각도 중심 판정 후보를 계절 쌍(원본끼리) + 현장 사진(server/field)에서 같이 평가한다. 서버 코드는 바꾸지 않는다."""
import sys, itertools, numpy as np
from pathlib import Path
sys.path.insert(0, 'server'); sys.path.insert(0, sys.argv[1])
import field_test as ft
from judge_core import Embedder, layout_similarity_many, load_image
from pairs import POS, NEG

z = np.load('server/data/references.npz', allow_pickle=True)
ids = [str(i) for i in z['ids']]; E, L = z['emb'], z['layout'].astype(np.float32)
cases = []   # (이름, sims, lays, t, nd_row, 기대, 묶음)
nd_orig = lambda t, E, L: (E @ E[t] + layout_similarity_many(L[t], L)) / 2
# 1) 계절 쌍: 찍은 사진 역할 원본은 경쟁에서 뺀다
for want, pairs in ((True, POS), (False, NEG)):
    for q, t in pairs:
        qi, ti = ids.index(q), ids.index(t)
        s = E @ E[qi]; l = layout_similarity_many(L[qi], L); s[qi] = l[qi] = -9
        cases.append((f'{q}->{t}', s, l, ti, z['near_dup'][ti], want, '계절'))
# 2) 현장 사진: field_test와 같은 방식 (미션 + 가장 닮은 다른 미션 2개, free 묶음)
emb = Embedder(); feat = lambda p: (lambda im: (emb([im])[0], emb.layout([im])[0].astype(np.float32)))(load_image(p))
park, free = ft.photos(ft.FIELD / 'park'), ft.photos(ft.FIELD / 'free')
groups = {}
for p in free:
    g, _, tag = p.stem.partition('_'); groups.setdefault(g, {'ref': None, 'shots': []})
    (groups[g].__setitem__('ref', p) if tag.lower() == 'ref' else groups[g]['shots'].append(p))
gref = {g: v['ref'] for g, v in groups.items() if v['ref']}
names = ids + [f'{g}_ref' for g in gref]
extra = [feat(p) for p in gref.values()]
E2 = np.vstack([E] + [e[None] for e, _ in extra]); L2 = np.concatenate([L] + [l[None] for _, l in extra])
fails = lambda p: any(w in p.stem.lower() for w in ft.FAIL_WORDS)
for p in park:
    t = ids.index(p.stem.split('_')[0]); shot = feat(p)
    s = E2 @ shot[0]; l = layout_similarity_many(shot[1], L2); nd = nd_orig(t, E2, L2)
    cases.append((f'{p.stem}->{names[t]}', s, l, t, nd, not fails(p), '현장'))
    for k in [k for k in np.argsort(-(E @ shot[0])) if k != t and nd[k] < 0.65][:2]:
        cases.append((f'{p.stem}->{names[k]}', s, l, int(k), nd_orig(int(k), E2, L2), False, '현장'))
for g, v in groups.items():
    for p in v['shots']:
        shot = feat(p); s = E2 @ shot[0]; l = layout_similarity_many(shot[1], L2)
        for rg in gref:
            t = names.index(f'{rg}_ref'); cases.append((f'{p.stem}->{rg}', s, l, t, nd_orig(t, E2, L2), rg == g and not fails(p), '집앞'))

def decide(s, l, t, nd, w, cmin, lmin, smin, rel=0.02, near=0.65):
    c = w * s + (1 - w) * l
    rivals = (np.arange(len(c)) != t) & (nd < near) & (s > -9)
    best = c[rivals].max() if rivals.any() else -1
    return bool(l[t] >= lmin and c[t] >= cmin and s[t] >= smin and c[t] >= best - rel)

def report(label, **kw):
    res = {}
    for name, s, l, t, nd, want, grp in cases:
        ok = decide(s, l, t, nd, **kw) == want
        res.setdefault((grp, want), []).append(ok)
    parts = [f"{g}{'통과' if w else '실패'}해야 {sum(v)}/{len(v)}" for (g, w), v in sorted(res.items())]
    total = sum(sum(v) for v in res.values()); n = sum(len(v) for v in res.values())
    print(f"{label:44s} 전체 {total}/{n} | " + '  '.join(parts))
    return total

print(f'사례 {len(cases)}개\n')
report('지금 (w=0.5, c≥0.58, 배치≥0.48)', w=0.5, cmin=0.58, lmin=0.48, smin=-1)
import json; LM = {x["id"]: (x["landmark"] or x["id"]) for x in json.load(open("data/missions.json", encoding="utf-8"))}
land = np.array([LM.get(n, n) for n in names])

print('\n계절 통과 수별, 잘못 통과(실패해야 하는데 통과)가 가장 적은 후보:')
pareto = {}
for w, cmin, lmin, smin, rel in itertools.product((0.5, 0.4, 0.3, 0.2, 0.1), np.arange(0.44, 0.62, 0.02), (0.46, 0.48, 0.50, 0.52, 0.54), (-1, 0.35, 0.45), (0.02, 0.0)):
    res = {}
    for name, s, l, t, nd, want, grp in cases:
        res.setdefault((grp, want), []).append(decide(s, l, t, nd, w, cmin, lmin, smin, rel) == want)
    sp = sum(res[('계절', True)]); fp = sum(len(v) - sum(v) for (g, wt), v in res.items() if not wt)
    fn_other = sum(len(v) - sum(v) for (g, wt), v in res.items() if wt and g != '계절')
    key = (sp,)
    cand = (fp + fn_other, fp, fn_other, w, round(cmin, 2), lmin, smin, rel)
    if key not in pareto or cand < pareto[key]: pareto[key] = cand
for (sp,), c in sorted(pareto.items()):
    print(f'계절 통과 {sp:2d}/11 | 잘못 통과 {c[1]:2d}/89, 다른 통과해야 실패 {c[2]}/10 | w={c[3]} c≥{c[4]} 배치≥{c[5]} 유사도≥{c[6]} 상대여유 {c[7]}')

def decide2(s, l, t, nd, w, cmin, lmin, smin, rel=0.02, near=0.65):
    """같은 랜드마크(같은 장소) 원본은 상대 비교 경쟁에서 뺀다"""
    c = w * s + (1 - w) * l
    rivals = (np.arange(len(c)) != t) & (nd < near) & (s > -9) & (land[:len(c)] != land[t])
    best = c[rivals].max() if rivals.any() else -1
    return bool(l[t] >= lmin and c[t] >= cmin and s[t] >= smin and c[t] >= best - rel)

print('\n[같은 랜드마크 원본을 경쟁에서 뺌] 계절 통과 수별, 잘못 통과가 가장 적은 후보:')
pareto = {}
for w, cmin, lmin, smin in itertools.product((0.5, 0.4, 0.3, 0.2), np.arange(0.44, 0.62, 0.02), (0.46, 0.48, 0.50, 0.52), (-1, 0.35, 0.45)):
    res = {}
    for name, s, l, t, nd, want, grp in cases:
        res.setdefault((grp, want), []).append(decide2(s, l, t, nd, w, cmin, lmin, smin) == want)
    sp = sum(res[('계절', True)]); fp = sum(len(v) - sum(v) for (g, wt), v in res.items() if not wt)
    fn = sum(len(v) - sum(v) for (g, wt), v in res.items() if wt and g != '계절')
    cand = (fp + fn, fp, fn, w, round(cmin, 2), lmin, smin, {k: f'{sum(v)}/{len(v)}' for k, v in res.items()})
    if sp not in pareto or cand[:3] < pareto[sp][:3]: pareto[sp] = cand
for sp, c in sorted(pareto.items()):
    print(f'계절 통과 {sp:2d}/11 | 잘못 통과 {c[1]:2d}/89, 다른 통과해야 실패 {c[2]}/10 | w={c[3]} c≥{c[4]} 배치≥{c[5]} 유사도≥{c[6]}')

configs = {
    '지금': dict(f=decide, w=0.5, cmin=0.58, lmin=0.48, smin=-1),
    'A: 지금 + 같은 랜드마크 경쟁 제외': dict(f=decide2, w=0.5, cmin=0.58, lmin=0.48, smin=-1),
    'B: A + c≥0.60, 배치≥0.46': dict(f=decide2, w=0.5, cmin=0.60, lmin=0.46, smin=-1),
}
out = {}
for label, k in configs.items():
    f = k.pop('f'); out[label] = [f(s, l, t, nd, **k) for name, s, l, t, nd, want, grp in cases]
    res = {}
    for (name, s, l, t, nd, want, grp), p in zip(cases, out[label]): res.setdefault((grp, want), []).append(p == want)
    fp = sum(len(v) - sum(v) for (g, wt), v in res.items() if not wt)
    print(f"{label:34s} 계절 통과 {sum(res[('계절', True)])}/11 | 잘못 통과 {fp}/89 | 현장·집앞 통과해야 {sum(res[('현장', True)]) + sum(res[('집앞', True)])}/10")
print('\n지금과 결과가 달라지는 사례:')
for i, (name, s, l, t, nd, want, grp) in enumerate(cases):
    v = [out[k][i] for k in configs]
    if len(set(v)) > 1:
        print(f"  [{grp}] {name:40s} 기대 {'통과' if want else '실패'} | " + '  '.join(f"{k.split(':')[0]} {'통과' if x else '실패'}{'✅' if x == want else '❌'}" for k, x in zip(configs, v)) + f"  (sim {s[t]:.2f} layout {l[t]:.2f})")
