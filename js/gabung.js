// Menggabungkan mesh sebuah karakter bertulang supaya perintah gambarnya sedikit.
// Panggil pada model yang baru dimuat (belum dianimasikan). Mesh yang digabung tidak bisa lagi
// disembunyikan satu per satu; tandai userData.janganGabung = true pada yang perlu tetap terpisah.
import * as THREE from "three";
import { attribute } from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

export function gabung(model, clips = []) {
  model.updateMatrixWorld(true);
  const semua = [];
  model.traverseVisible((o) => o.isMesh && semua.push(o));
  const badan = semua.find((m) => m.isSkinnedMesh);
  if (!badan) return;
  const tulang = badan.skeleton.bones;
  const wadah = badan.parent; // badan sendiri ikut digabung, jadi induknya dicatat dulu
  const trek = (m) => clips.flatMap((c) => c.tracks).find((t) => t.name === `${m.name}.morphTargetInfluences`);

  // kelompok = mesh yang boleh digambar sekaligus
  const kelompok = new Map();
  for (const m of semua) {
    const mat = m.material;
    let induk = m;
    while (induk && !induk.isBone) induk = induk.parent;
    const nomorTulang = m.isSkinnedMesh ? 0 : tulang.indexOf(induk);
    const uv = m.geometry.attributes.uv;
    const bertekstur = !!mat.map?.image?.data;
    if (m.userData.janganGabung || Array.isArray(mat) || !mat.isMeshStandardMaterial || nomorTulang < 0) continue;
    if ((m.isSkinnedMesh && m.skeleton.bones[0] !== tulang[0]) || (mat.map && !bertekstur)) continue;
    if (bertekstur && uv.array.some((v) => v < -0.001 || v > 1.001)) continue; // tekstur berulang
    const morph = m.geometry.morphAttributes.position?.length ?? 0;
    const kunci = [bertekstur, mat.transparent, mat.side, morph, morph ? String(trek(m)?.values) : ""].join("|");
    (kelompok.get(kunci) ?? kelompok.set(kunci, []).get(kunci)).push({ m, nomorTulang });
  }

  let urut = 0;
  for (const isi of kelompok.values()) {
    if (isi.length < 2) continue;
    const bertekstur = !!isi[0].m.material.map;
    const atlas = bertekstur ? buatAtlas(isi.map((x) => x.m.material.map)) : null;
    const morph = isi[0].m.geometry.morphAttributes.position?.length ?? 0;
    const geometri = mergeGeometries(isi.map((x) => siapkan(x, badan, atlas, morph)));
    geometri.morphTargetsRelative = true;

    const contoh = isi[0].m.material;
    const bahan = new THREE.MeshStandardNodeMaterial({
      vertexColors: true, map: atlas?.tekstur ?? null, side: contoh.side,
      transparent: contoh.transparent, depthWrite: contoh.depthWrite, alphaTest: contoh.alphaTest,
    });
    const kilap = attribute("kilap", "vec2");
    bahan.roughnessNode = kilap.x;
    bahan.metalnessNode = kilap.y;
    bahan.emissiveNode = attribute("pijar", "vec3");

    const hasil = new THREE.SkinnedMesh(geometri, bahan);
    hasil.name = `gabungan${urut++}`;
    hasil.frustumCulled = false;
    hasil.position.copy(badan.position);
    hasil.quaternion.copy(badan.quaternion);
    hasil.scale.copy(badan.scale);
    wadah.add(hasil);
    hasil.updateMatrixWorld(true);
    hasil.bind(badan.skeleton, badan.bindMatrix);

    // animasi morph (mis. kedip) dipindah ke mesh gabungan
    const lama = morph ? trek(isi[0].m) : null;
    for (const c of clips) {
      const nama = new Set(isi.map((x) => `${x.m.name}.morphTargetInfluences`));
      const ada = c.tracks.some((t) => nama.has(t.name));
      c.tracks = c.tracks.filter((t) => !nama.has(t.name));
      if (ada && lama) c.tracks.push(new THREE.NumberKeyframeTrack(`${hasil.name}.morphTargetInfluences`, lama.times, lama.values));
    }
    for (const { m } of isi) m.removeFromParent();
  }
}

// Ubah satu mesh menjadi geometri bertulang dengan susunan atribut yang seragam
function siapkan({ m, nomorTulang }, badan, atlas, morph) {
  const asal = m.geometry, mat = m.material, n = asal.attributes.position.count;
  const ke = m.isSkinnedMesh ? new THREE.Matrix4()
    : badan.matrixWorld.clone().invert().multiply(m.matrixWorld);
  const linear = new THREE.Matrix3().setFromMatrix4(ke);
  const normalKe = new THREE.Matrix3().getNormalMatrix(ke);
  const v = new THREE.Vector3(), warna = new THREE.Color();
  const g = new THREE.BufferGeometry();
  const isi = (nama, ukuran, f, Jenis = Float32Array) => {
    const a = new Jenis(n * ukuran);
    for (let i = 0; i < n; i++) a.set(f(i), i * ukuran);
    g.setAttribute(nama, new THREE.BufferAttribute(a, ukuran));
  };
  const vektor = (a, i) => v.fromBufferAttribute(a, i);
  isi("position", 3, (i) => vektor(asal.attributes.position, i).applyMatrix4(ke).toArray());
  isi("normal", 3, (i) => vektor(asal.attributes.normal, i).applyMatrix3(normalKe).normalize().toArray());
  const titik = mat.vertexColors ? asal.attributes.color : null;
  isi("color", 3, (i) => {
    warna.copy(mat.color);
    if (titik) warna.multiply(new THREE.Color().fromBufferAttribute(titik, i));
    return warna.toArray();
  });
  const pijar = mat.emissive.clone().multiplyScalar(mat.emissiveIntensity).toArray();
  isi("pijar", 3, () => pijar);
  isi("kilap", 2, () => [mat.roughness, mat.metalness]);
  if (m.isSkinnedMesh) {
    const s = asal.attributes.skinIndex, w = asal.attributes.skinWeight;
    isi("skinIndex", 4, (i) => [0, 1, 2, 3].map((k) => s.getComponent(i, k)), Uint16Array);
    isi("skinWeight", 4, (i) => [0, 1, 2, 3].map((k) => w.getComponent(i, k)));
  } else {
    isi("skinIndex", 4, () => [nomorTulang, 0, 0, 0], Uint16Array);
    isi("skinWeight", 4, () => [1, 0, 0, 0]);
  }
  if (atlas) {
    const [x, y, lx, ly] = atlas.petak.get(mat.map);
    const uv = asal.attributes.uv;
    isi("uv", 2, (i) => [x + uv.getX(i) * lx, y + uv.getY(i) * ly]);
  }
  for (const nama of morph ? ["position", "normal"] : []) {
    const daftar = asal.morphAttributes[nama];
    if (!daftar) continue;
    g.morphAttributes[nama] = daftar.map((a) => {
      const hasil = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) vektor(a, i).applyMatrix3(nama === "position" ? linear : normalKe).toArray(hasil, i * 3);
      return new THREE.BufferAttribute(hasil, 3);
    });
  }
  const indeks = Array.from(asal.index ? asal.index.array : { length: n }, (x, i) => x ?? i);
  if (ke.determinant() < 0) for (let i = 0; i < indeks.length; i += 3) [indeks[i + 1], indeks[i + 2]] = [indeks[i + 2], indeks[i + 1]];
  g.setIndex(indeks);
  return g;
}

// Satukan beberapa tekstur RGBA menjadi satu lembar
function buatAtlas(daftar) {
  const unik = [...new Set(daftar)];
  const sel = Math.max(...unik.map((t) => Math.max(t.image.width, t.image.height))) + 4;
  const kolom = Math.ceil(Math.sqrt(unik.length)), baris = Math.ceil(unik.length / kolom);
  const lebar = kolom * sel, tinggi = baris * sel;
  const data = new Uint8Array(lebar * tinggi * 4), petak = new Map();
  unik.forEach((t, i) => {
    const { data: asal, width, height } = t.image;
    const x = (i % kolom) * sel + 2, y = Math.floor(i / kolom) * sel + 2;
    for (let r = 0; r < height; r++) data.set(asal.subarray(r * width * 4, (r + 1) * width * 4), ((y + r) * lebar + x) * 4);
    petak.set(t, [x / lebar, y / tinggi, width / lebar, height / tinggi]);
  });
  const tekstur = new THREE.DataTexture(data, lebar, tinggi);
  tekstur.colorSpace = unik[0].colorSpace;
  tekstur.magFilter = THREE.LinearFilter;
  tekstur.minFilter = THREE.LinearMipmapLinearFilter;
  tekstur.generateMipmaps = true;
  tekstur.anisotropy = 4;
  tekstur.needsUpdate = true;
  return { tekstur, petak };
}

// Salinan karakter yang semua meshnya memakai SATU kerangka, jadi tulang cukup dihitung sekali
export function salin(model) {
  const hasil = clone(model);
  let kerangka = null;
  hasil.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    kerangka ??= o.skeleton;
    if (o.skeleton.bones[0] === kerangka.bones[0]) o.skeleton = kerangka;
  });
  return hasil;
}
