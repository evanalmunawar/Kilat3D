// Boneka dari matematika. Jalankan: cargo run --release --features v8 -- render contoh/boneka.js
const kulit = "#f2c3a7", baju = "#4a6fd1", celana = "#2f3550", rambut = "#4a2f22";

const kepala = lebur(0.02,
  bola([0, 1.42, 0], 0.17, { warna: kulit }),
  bola([0, 1.47, -0.025], 0.175, { warna: rambut }),
);
const mata = [-0.06, 0.06].map((x) => bola([x, 1.42, 0.162], 0.022, { warna: "#222233" }));
const badan = lebur(0.05,
  kapsul([0, 0.82, 0], [0, 1.12, 0], 0.14, { r2: 0.12, warna: baju }),
  ...[-1, 1].map((s) => kapsul([s * 0.13, 1.14, 0], [s * 0.34, 0.82, 0], 0.055, { r2: 0.04, warna: kulit })),
);
const kaki = lebur(0.04,
  ...[-1, 1].map((s) => kapsul([s * 0.08, 0.76, 0], [s * 0.1, 0.07, 0], 0.075, { r2: 0.055, warna: celana })),
  ...[-1, 1].map((s) => kotak([s * 0.1, 0.045, 0.04], [0.12, 0.09, 0.2], { bulat: 0.04, warna: "#8a3b2f" })),
);

// bagian kecil yang harus tajam dibuat terpisah, supaya voxelnya lebih halus
export default [gabung(lebur(0.03, kepala, badan), kaki), ...mata];
