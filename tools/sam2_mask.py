r"""Détourage par SAM2 via l'API ComfyUI (serveur sur 127.0.0.1:8188).

Usage :
  python tools/sam2_mask.py IMAGE.png --pos 200,1200 300,1600 --neg 700,1200 --out public/pov/rocher.png [--keep rgba|mask]

- IMAGE : chemin d'une image (copiée dans le dossier input de ComfyUI).
- --pos / --neg : points (pixels de l'image) sur l'objet à garder / à exclure.
- Sortie : PNG RGBA (l'image découpée) ou le masque seul.
"""
import argparse, json, os, shutil, sys, time, urllib.request
import numpy as np
from PIL import Image, ImageFilter

HOST = "http://127.0.0.1:8188"
SHARED = r"C:\Users\Shadow\AppData\Local\Comfy-Desktop\ComfyUI-Shared"


def pts(lst):
    return json.dumps([{"x": int(p.split(",")[0]), "y": int(p.split(",")[1])} for p in lst])


def run(wf):
    body = json.dumps({"prompt": wf, "client_id": "sam2_mask"}).encode()
    try:
        pid = json.load(urllib.request.urlopen(urllib.request.Request(HOST + "/prompt", body, {"Content-Type": "application/json"}), timeout=60))["prompt_id"]
    except urllib.error.HTTPError as e:
        print("ERREUR HTTP", e.code, e.read().decode()[:1500]); sys.exit(1)
    while True:
        time.sleep(1)
        h = json.load(urllib.request.urlopen(HOST + "/history/" + pid, timeout=30))
        if pid in h:
            st = h[pid]["status"]
            if st.get("status_str") != "success":
                print("ECHEC", json.dumps(st)[:1500]); sys.exit(1)
            return [i["filename"] for o in h[pid]["outputs"].values() for i in o.get("images", [])]


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("image")
    ap.add_argument("--pos", nargs="+", required=True)
    ap.add_argument("--neg", nargs="*", default=[])
    ap.add_argument("--out", required=True)
    ap.add_argument("--keep", default="rgba", choices=["rgba", "mask"])
    ap.add_argument("--feather", type=float, default=1.2)
    a = ap.parse_args()

    name = "sam_" + os.path.basename(a.image)
    shutil.copy(a.image, os.path.join(SHARED, "input", name))
    prefix = "sam_mask_" + os.path.splitext(os.path.basename(a.out))[0]
    wf = {
        "load": {"class_type": "LoadImage", "inputs": {"image": name}},
        "model": {"class_type": "DownloadAndLoadSAM2Model", "inputs": {"model": "sam2_hiera_base_plus.safetensors", "segmentor": "single_image", "device": "cuda", "precision": "fp16"}},
        "seg": {"class_type": "Sam2Segmentation", "inputs": {"sam2_model": ["model", 0], "image": ["load", 0], "keep_model_loaded": False,
                                                            "coordinates_positive": pts(a.pos), "coordinates_negative": pts(a.neg) if a.neg else "", "individual_objects": False}},
        "img": {"class_type": "MaskToImage", "inputs": {"mask": ["seg", 0]}},
        "save": {"class_type": "SaveImage", "inputs": {"images": ["img", 0], "filename_prefix": prefix}},
    }
    files = run(wf)
    mask = Image.open(os.path.join(SHARED, "output", files[0])).convert("L")
    src = Image.open(a.image).convert("RGB")
    if mask.size != src.size:
        mask = mask.resize(src.size, Image.LANCZOS)
    m = np.array(mask.filter(ImageFilter.GaussianBlur(a.feather)))
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    if a.keep == "mask":
        Image.fromarray(m).save(a.out)
    else:
        rgba = np.dstack([np.array(src), m])
        ys, xs = np.where(m > 10)
        print(f"bbox objet : x {xs.min()}-{xs.max()}  y {ys.min()}-{ys.max()}  (image {src.size[0]}x{src.size[1]})")
        Image.fromarray(rgba, "RGBA").save(a.out)
    print("ok ->", os.path.abspath(a.out))
