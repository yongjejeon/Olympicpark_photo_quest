import sys, numpy as np
sys.path.insert(0, 'server'); sys.path.insert(0, sys.argv[1])
from judge_core import layout_similarity_many
from pairs import POS, NEG
z = np.load('server/data/references.npz', allow_pickle=True)
ids = list(z['ids']); idx = {k: i for i, k in enumerate(ids)}
emb, lay = z['emb'], z['layout']
D = np.load(sys.argv[1] + '/depth64.npy')
def prep(d, g):
    d = d.reshape(g, d.shape[0] // g, g, d.shape[1] // g).mean((1, 3))
    r = d.ravel().argsort().argsort().astype(np.float32).reshape(g, g)
    return (r - r.mean()) / (r.std() + 1e-6)
def corr_shift(a, b, shift):
    g = a.shape[0]; best = -1
    for dy in range(-shift, shift + 1):
        for dx in range(-shift, shift + 1):
            A = a[max(0, dy):g + min(0, dy), max(0, dx):g + min(0, dx)].ravel()
            B = b[max(0, -dy):g + min(0, -dy), max(0, -dx):g + min(0, -dx)].ravel()
            best = max(best, float(np.corrcoef(A, B)[0, 1]))
    return best
def evaluate(label, g, shift, residual):
    P = np.stack([prep(d, g) for d in D])
    if residual: P = P - P.mean(0)
    pos = [corr_shift(P[idx[q]], P[idx[t]], shift) for q, t in POS]
    neg = [corr_shift(P[idx[q]], P[idx[t]], shift) for q, t in NEG]
    # 기준값 하나로 나눌 때 가장 많이 맞는 경우
    best = max(((sum(p >= th for p in pos) + sum(n < th for n in neg)), th) for th in sorted(pos + neg))
    print(f"{label:28s} 통과해야 {np.round(sorted(pos),2)}\n{'':28s} 실패해야 {np.round(sorted(neg),2)}\n{'':28s} 최선 기준 {best[1]:.2f} → {best[0]}/20 맞음")
for g in (16, 32):
    for shift in (1, 2):
        evaluate(f"깊이 잔차 {g}칸 ±{shift}", g, shift, True)
# 비교: 지금 판정 점수(c), 배치만
pos = []; neg = []
for want, pairs, acc in ((1, POS, pos), (0, NEG, neg)):
    for q, t in pairs:
        qi = idx[q]; acc.append(float((emb[qi] @ emb[idx[t]] + layout_similarity_many(lay[qi], lay[[idx[t]]])[0]) / 2))
best = max(((sum(p >= th for p in pos) + sum(n < th for n in neg)), th) for th in sorted(pos + neg))
print(f"{'지금 닮음점수 c (참고)':28s} 통과해야 {np.round(sorted(pos),2)}\n{'':28s} 실패해야 {np.round(sorted(neg),2)}\n{'':28s} 최선 기준 {best[1]:.2f} → {best[0]}/20 맞음")
