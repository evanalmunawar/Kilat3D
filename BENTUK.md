# Membuat model dari matematika

Tulis satu file `.js`, lalu lihat hasilnya:

    cargo run --release --features v8 -- render model.js

Keluar `model.png` (depan, samping, belakang, atas) dan laporan ukuran serta segitiga di terminal.
Semua fungsi di bawah tersedia tanpa `import`. 1 = 1 meter, `y` ke atas, depan model `+z`.

| Fungsi | Arti |
|---|---|
| `bola(pusat, r, {warna})` | bola |
| `kapsul(a, b, r, {r2, warna})` | batang berujung bulat dari titik `a` ke `b`; `r2` jari-jari di `b` |
| `kotak(pusat, [lebar, tinggi, dalam], {bulat, warna})` | kotak, `bulat` = jari-jari sudut |
| `gabung(a, b, ...)` | satukan |
| `lebur(k, a, b, ...)` | satukan dengan sambungan melebur selebar `k` |
| `potong(a, b)` | lubangi `a` dengan `b` |

`export default` berisi satu bentuk atau daftar bentuk. Tiap anggota daftar menjadi mesh sendiri
dengan voxel sesuai ukurannya, jadi taruh bagian kecil yang harus tajam (mata) terpisah.

Kamera sendiri:

    export const kamera = [{ nama: "wajah", dari: [0.3, 1.5, 0.6], lihat: [0, 1.4, 0], fov: 30 }];

Dari terminal: `--dari x,y,z --lihat x,y,z --fov 30 --ukuran 512 --detail 0.01 --keluar hasil.png`.
`--detail` adalah ukuran voxel: makin kecil makin halus, makin banyak segitiga dan makin lama.

Contoh: `contoh/boneka.js`, `contoh/mangkuk.js`.
