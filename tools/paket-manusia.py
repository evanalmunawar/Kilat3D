#!/usr/bin/env python3
"""Kemas mesh dasar + morph MakeHuman (aset CC0) menjadi aset/manusia.bin.
Pakai: python3 tools/paket-manusia.py <folder makehuman/data>
Format: u32 panjang JSON, JSON (diberi spasi sampai kelipatan 4), lalu data biner."""
import sys, json, struct, numpy as np
D = sys.argv[1]
V, F, G, joint = [], {}, None, {}
for l in open(f"{D}/3dobjs/base.obj"):
    a = l.split()
    if not a: continue
    if a[0] == "v": V.append([float(x) for x in a[1:4]])
    elif a[0] == "g": G = a[1]
    elif a[0] == "f":
        q = [int(x.split("/")[0]) - 1 for x in a[1:]]
        F.setdefault(G, []).append(q)
V = np.array(V)
for g, f in F.items():
    if g.startswith("joint-"): joint[g[6:]] = V[sorted({i for q in f for i in q})].mean(0)
# titik sendi ikut dikemas: posisinya berubah bersama morph (anak, tinggi, gemuk)
SENDI = [f"{s}-{n}" for s in "lr" for n in ("shoulder", "hand")]
pakai = sorted({i for g in ("body", "helper-l-eye", "helper-r-eye", *[f"joint-{n}" for n in SENDI]) for q in F[g] for i in q})
baru = {v: n for n, v in enumerate(pakai)}
P = V[pakai]
muka = np.array([[baru[i] for i in q] for q in F["body"]], np.uint16)
mata = {s: sorted({baru[i] for q in F[f"helper-{s}-eye"] for i in q}) for s in "lr"}

# bobot lengan (untuk pose) dan daerah pakaian, dihitung sekali pada bentuk dasar
bobot = json.load(open(f"{D}/rigs/default_weights.mhw"))["weights"]
def jumlah(awalan, sisi):
    w = np.zeros(len(V))
    for nama, isi in bobot.items():
        if nama.endswith(sisi) and nama.startswith(awalan):
            for i, x in isi: w[i] += x
    return w[pakai]
lengan = {s: jumlah(("upperarm", "lowerarm", "wrist", "finger", "metacarpal"), "." + s.upper()) for s in "lr"}
bawah = sum(jumlah(("lowerarm", "wrist", "finger", "metacarpal"), s) for s in (".L", ".R"))
semua = lengan["l"] + lengan["r"]
y = P[:, 1]
panggul, kaki = joint["pelvis"][1], joint["l-ankle"][1]
# kulit di atas pakaian = titik yang ikut tulang leher, kepala, atau wajah
atasan = np.zeros(len(V))
rangka = {"root", "spine", "pelvis", "clavicle", "shoulder", "breast", "upperarm", "lowerarm", "wrist", "finger",
          "metacarpal", "upperleg", "lowerleg", "foot", "toe"}
import re
for n, isi in bobot.items():
    if re.match(r"[a-z]+", n).group(0) not in rangka:
        for i, x in isi: atasan[i] += x
daerah = np.zeros(len(P), np.uint8)
daerah[y > panggul + 0.35] = 1
daerah[(y <= panggul + 0.35) & (y > kaki + 0.25)] = 2
daerah[y <= kaki + 0.25] = 3
daerah[semua > 0.5] = 1
daerah[bawah > 0.3] = 0
daerah[atasan[pakai] > 0.45] = 0

nama = []
for g in ("female", "male"):
    for u in ("baby", "child", "young", "old"):
        nama += [f"macrodetails/universal-{g}-{u}-averagemuscle-{b}weight" for b in ("min", "average", "max")]
        nama += [f"macrodetails/universal-{g}-{u}-maxmuscle-averageweight"]
        nama += [f"macrodetails/{e}-{g}-{u}" for e in ("caucasian", "asian", "african")]
        nama += [f"macrodetails/height/{g}-{u}-averagemuscle-averageweight-{t}height" for t in ("min", "max")]
def pasang(folder, *n):
    for x in n:
        for t in ("decr", "incr"): nama.append(f"{folder}/{x}-{t}")
def dua(folder, *n):
    nama.extend(f"{folder}/{x}" for x in n)
pasang("head", "head-scale-horiz", "head-scale-depth", "head-scale-vert")
dua("head", "head-oval", "head-round", "head-square", "head-triangular", "head-invertedtriangular")
pasang("chin", "chin-width", "chin-height", "chin-bones", "chin-prominent")
pasang("nose", "nose-scale-horiz", "nose-scale-vert", "nose-scale-depth", "nose-hump", "nose-volume")
pasang("mouth", "mouth-scale-horiz", "mouth-upperlip-volume", "mouth-lowerlip-volume")
dua("mouth", "mouth-angles-up", "mouth-angles-down")
pasang("measure", "measure-shoulder-dist", "measure-waist-circ", "measure-hips-circ", "measure-bust-circ",
       "measure-neck-circ", "measure-neck-height")
for s in "lr":
    pasang("eyes", f"{s}-eye-scale", f"{s}-eye-height2")
    dua("eyes", *[f"{s}-eye-{x}" for x in ("trans-in", "trans-out", "trans-up", "trans-down", "corner2-up", "corner2-down")])
    pasang("cheek", f"{s}-cheek-volume")
    pasang("ears", f"{s}-ear-scale")

biner, target = bytearray(), {}
def tulis(x):
    while len(biner) % 4: biner.append(0)
    a = len(biner); biner.extend(x.tobytes()); return [a, x.size]
for n in nama:
    idx, d = [], []
    for l in open(f"{D}/targets/{n}.target"):
        a = l.split()
        if len(a) == 4 and a[0] != "#" and int(a[0]) in baru:
            idx.append(baru[int(a[0])]); d.append([float(x) for x in a[1:]])
    target[n.split("/")[-1]] = [tulis(np.array(idx, np.uint16)), tulis(np.clip(np.round(np.array(d) * 1000), -32767, 32767).astype(np.int16))]
sendi = {n: sorted({baru[i] for q in F[f"joint-{n}"] for i in q}) for n in SENDI}
kepala = {"titik": tulis(P.astype(np.float32)), "muka": tulis(muka), "daerah": tulis(daerah),
          "lenganL": tulis(np.round(lengan["l"].clip(0, 1) * 255).astype(np.uint8)),
          "lenganR": tulis(np.round(lengan["r"].clip(0, 1) * 255).astype(np.uint8)),
          "mataL": mata["l"], "mataR": mata["r"], "sendi": sendi, "target": target}
j = json.dumps(kepala, separators=(",", ":")).encode()
j += b" " * (-(len(j)) % 4)
open("aset/manusia.bin", "wb").write(struct.pack("<I", len(j)) + j + bytes(biner))
print("titik", len(P), "muka", len(muka), "target", len(target), "byte", 4 + len(j) + len(biner))
