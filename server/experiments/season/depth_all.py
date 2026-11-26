import sys, time, numpy as np, torch
from pathlib import Path
from PIL import Image, ImageOps
from transformers import AutoImageProcessor, AutoModelForDepthEstimation
z = np.load('server/data/references.npz', allow_pickle=True)
ids = list(z['ids'])
name = 'depth-anything/Depth-Anything-V2-Small-hf'
proc = AutoImageProcessor.from_pretrained(name); model = AutoModelForDepthEstimation.from_pretrained(name).eval()
G = 64
out = np.zeros((len(ids), G, G), np.float32)
t0 = time.time()
with torch.inference_mode():
    for i, k in enumerate(ids):
        im = ImageOps.exif_transpose(Image.open(f'public/photos/{k}.jpg')).convert('RGB')
        d = model(**proc(images=im, return_tensors='pt')).predicted_depth[0]       # 상대 깊이 (가까울수록 큼)
        d = torch.nn.functional.interpolate(d[None, None], size=(G, G), mode='area')[0, 0]   # 배치 비교처럼 정사각형으로
        out[i] = d.numpy()
        if i % 25 == 0: print(i, k, round(time.time() - t0), 's', flush=True)
np.save(sys.argv[1] + '/depth64.npy', out)
print('done', round(time.time() - t0), 's')
