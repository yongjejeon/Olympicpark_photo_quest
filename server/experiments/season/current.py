import sys
from pathlib import Path
import numpy as np
sys.path.insert(0, 'server')
from judge_core import decide, layout_similarity_many
sys.path.insert(0, sys.argv[1]); from pairs import POS, NEG
z = np.load('server/data/references.npz', allow_pickle=True)
ids = list(z['ids']); idx = {k: i for i, k in enumerate(ids)}
emb, lay, nd = z['emb'], z['layout'], z['near_dup']
def run(q, t):
    qi, ti = idx[q], idx[t]
    sims = emb @ emb[qi]
    lays = layout_similarity_many(lay[qi], lay)
    sims[qi] = lays[qi] = -1          # 같은 원본 자신은 경쟁에서 뺀다 (사용자 사진에는 없음)
    return decide(sims, lays, ti, nd[ti])
for name, pairs, want in (("통과해야 함", POS, True), ("실패해야 함", NEG, False)):
    ok = 0
    print(f"--- {name}")
    for q, t in pairs:
        r = run(q, t); ok += r['passed'] == want
        print(f"{q}->{t}  score {r['score']:3d}  sim {r['similarity']:.3f}  layout {r['layout']:.3f}  {'통과' if r['passed'] else '실패'} {'✅' if r['passed']==want else '❌'}")
    print(f"=> {ok}/{len(pairs)} 맞음")
