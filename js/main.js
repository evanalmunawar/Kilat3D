// Uji beban: 1000 perkalian matriks 4x4, mirip updateMatrixWorld di three.js
function bench() {
  const a = new Float32Array(16).fill(0.5), out = new Float32Array(16);
  const start = Date.now();
  for (let f = 0; f < 60; f++)
    for (let n = 0; n < 1000; n++)
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 4; j++)
          out[i * 4 + j] = a[i * 4] * a[j] + a[i * 4 + 1] * a[4 + j]
            + a[i * 4 + 2] * a[8 + j] + a[i * 4 + 3] * a[12 + j];
  return (Date.now() - start) / 60; // ms per frame
}

// Dipanggil tiap frame: [sudut, merah, hijau, biru]
function frame(t) {
  return [t, 0.05, 0.05, 0.1 + 0.05 * Math.sin(t)];
}
