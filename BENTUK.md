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
| `silinder(a, b, r, {bulat, warna})` | tabung berujung rata |
| `torus(pusat, r, tebal, {sumbu, warna})` | cincin; `sumbu` = arah lubang |
| `gabung(a, b, ...)` | satukan, sambungan tajam: untuk benda buatan (perabot, alat) |
| `lebur(k, a, b, ...)` | satukan dengan sambungan melebur selebar `k`: untuk benda organik |
| `potong(a, b)` | lubangi `a` dengan `b` |
| `geser(s, [x,y,z])` | pindahkan |
| `putar(s, [rx,ry,rz], poros)` | putar dalam derajat; poros bawaan = tengah bentuk |
| `cermin(s, "x")` | bentuk plus bayangannya (`"x"` kiri-kanan, `"z"` depan-belakang) |
| `ulang(s, n, [x,y,z])` | `n` salinan berjarak tetap |

## Menyambung tanpa menghitung posisi

Jangan menghitung koordinat sambungan sendiri, pakai `tempel`:

    const gagang = tempel(torus([0,0,0], 0.028, 0.007, { sumbu: "z" }), "kanan", badan);

`tempel(benda, sisi, ke, {geser, masuk})` memindahkan `benda` sampai menempel pada sisi `ke`
(`atas`, `bawah`, `kiri`, `kanan`, `depan`, `belakang`), mengikuti permukaannya walau lengkung.
Di dua arah lain benda diletakkan di tengah, lalu digeser `geser`. `masuk` = kedalaman tertanam.
Posisi awal `benda` tidak penting. `titik(s, sisi)` memberi koordinat tengah sebuah sisi.

## Periksa hasilnya

Laporan di terminal menyebut bagian yang `TERPISAH` (melayang), berikut ukuran dan letaknya.
Perbaiki sampai tertulis "semua bagian menempel", lalu periksa tiap sambungan dengan zoom.

`export default` berisi satu bentuk atau daftar bentuk. Tiap anggota daftar menjadi mesh sendiri
dengan voxel sesuai ukurannya, jadi taruh bagian kecil yang harus tajam (mata) terpisah.

Kamera sendiri:

    export const kamera = [{ nama: "wajah", dari: [0.3, 1.5, 0.6], lihat: [0, 1.4, 0], fov: 30 }];

Dari terminal: `--dari x,y,z --lihat x,y,z --fov 30 --ukuran 512 --detail 0.01 --keluar hasil.png`.
`--detail` adalah ukuran voxel: makin kecil makin halus, makin banyak segitiga dan makin lama.

Contoh: `contoh/boneka.js`, `contoh/mangkuk.js`, `contoh/cangkir.js` (tempel pada permukaan lengkung),
`contoh/meja.js` (cermin, dan contoh laporan bagian melayang).
