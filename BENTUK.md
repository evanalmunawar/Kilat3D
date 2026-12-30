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
| `elips(pusat, [rx,ry,rz], {warna})` | elips pejal: kepala, pipi, buah |
| `pipa([[x,y,z,jari], ...], {warna})` | pipa lengkung lewat titik-titik: lengan, jari, rambut, gagang |
| `loft([[y, rx, rz, z?], ...], {warna, x, z})` | penampang elips bertumpuk, `y` naik: badan, pinggul |
| `bubut([[jari, y], ...], {warna, pusat, tajam})` | profil diputar di sumbu `y`: vas, botol, gelas |
| `kerut(s, {dalam, ukuran})` | benjolan atau serat di permukaan |
| `corak(s, warna2, {ukuran, kuat})` | bercak warna kedua; `ukuran` lonjong `[x,y,z]` = serat kayu |
| `bahan(s, {kasar, logam})` | kilap dan logam; pasang paling luar, per anggota `export default` |
| `gabung(a, b, ...)` | satukan, sambungan tajam: untuk benda buatan (perabot, alat) |
| `lebur(k, a, b, ...)` | satukan dengan sambungan melebur selebar `k`: untuk benda organik |
| `potong(a, b)` | lubangi `a` dengan `b` |
| `geser(s, [x,y,z])` | pindahkan |
| `putar(s, [rx,ry,rz], poros)` | putar dalam derajat; poros bawaan = tengah bentuk |
| `cermin(s, "x")` | bentuk plus bayangannya (`"x"` kiri-kanan, `"z"` depan-belakang) |
| `ulang(s, n, [x,y,z])` | `n` salinan berjarak tetap |
| `elips(pusat, [rx,ry,rz], {warna})` | bola lonjong: kepala, buah, batu |
| `pipa([[x,y,z,jari], ...], {warna})` | pipa lengkung lewat semua titik, tebal bisa berubah: lengan, ekor, ranting, gagang |
| `loft([[y, rx, rz, z?], ...], {warna, x, z})` | irisan elips bertumpuk (`y` naik; `rx`, `rz` = setengah lebar dan dalam): badan, pinggul, botol gepeng |
| `bubut([[jari, y], ...], {warna, pusat, tajam})` | profil diputar di sumbu y: vas, gelas, pion; `tajam: true` = garis lurus |
| `kerut(s, {dalam, ukuran})` | benjolan di permukaan; `ukuran` `[x,y,z]` lonjong jadi alur |
| `corak(s, warna2, {ukuran, kuat})` | bercak warna kedua; `ukuran` lonjong jadi serat kayu |
| `bahan(s, {kasar, logam})` | kilap dan logam, 0..1 |

`bahan` berlaku untuk satu mesh: pasang paling luar, pada anggota daftar `export default`
(hilang kalau sesudahnya digabung atau digeser). Pakai `kerut` sesudah `tempel`.
Benjolan dan bercak yang lebih kecil dari `--detail` tidak akan terlihat jelas.

## Supaya terlihat nyata

- Pakai ukuran asli (orang dewasa ±1,7 m, kepala ±0,22 m, meja ±0,75 m).
- Benda organik: `pipa` dan `loft` yang disatukan dengan `lebur`, jangan tumpukan bola dan kapsul.
- Beri tiap bahan `bahan()` sendiri: kulit 0.55, kain 0.85, keramik 0.2, logam `kasar 0.25, logam 0.8`.
- Lakukan `tempel` sebelum `kerut`.
- Contoh: `contoh/orang.js`, `contoh/vas.js`.

## Manusia

    const orang = manusia({ umur: 30, tinggi: 170, berat: 65, gender: "pria" });
    export default orang;
    export const kamera = orang.kamera.badan; // atau .wajah, .mata

Wajib: `umur` (tahun), `tinggi` (cm), `berat` (kg), `gender` (`"pria"`/`"wanita"`).
Sisanya opsional. Angka ukuran: 1 = normal. Salah nama akan ditolak berikut daftar yang benar.

| Isian | Pilihan |
|---|---|
| `kulit` | warna |
| `kepala` | `ukuran`, `lebar`, `dalam` |
| `wajah` | `bentuk` (`oval`, `bulat`, `kotak`, `hati`, `panjang`), atau atur `dahi`, `pipi`, `rahang`, `dagu` |
| `mata` | `jarak`, `naik` (-1..1), `lebar`, `buka`, `miring` (derajat), `iris`, `warna`, `kelopak` (0 = tanpa) |
| `alis` | `tebal`, `naik`, `lengkung`, `miring`, `warna` |
| `hidung` | `panjang`, `lebar`, `mancung` |
| `mulut` | `lebar`, `tebal`, `senyum` (-1..1), `warna` |
| `telinga`, `tangan` | `ukuran` |
| `leher` | `panjang`, `tebal` |
| `bahu`, `pinggang`, `pinggul` | `lebar` |
| `dada` | `ukuran` (wanita 18 tahun ke atas) |
| `lengan` | `panjang`, `tebal`, `angkat` (derajat) |
| `kaki` | `tebal`, `renggang` |
| `rambut` | `gaya` (`botak`, `pendek`, `panjang`, `sanggul`), `warna` |
| `baju`, `celana`, `sepatu` | `warna` |

Bentuk sendiri untuk satu bagian, pakai fungsi bentuk apa saja:

    ganti: { rambut: (u, asli) => gabung(asli, bola([0, u.H, 0], 0.05, { warna: "#24170f" })) }

`u` berisi ukuran dalam meter (`H`, `tk` = tinggi kepala, `dagu`, `bahuY`, `mata` = tinggi mata,
`muka` = z permukaan wajah, `W` = setengah lebar kepala).

### Debug

- `export default bagian(orang, "mata", "kelopak");` menampilkan bagian itu saja.
- `debug: true` memberi tiap bagian warna berbeda.
- Nama bagian: `kepala`, `mata`, `kelopak`, `alis`, `mulut`, `rambut`, `lengan`, `baju`, `celana`, `sepatu`.

## Manusia realistis

    const orang = manusiaNyata({ umur: 28, tinggi: 170, berat: 62, gender: "pria" });
    export default orang;
    export const kamera = orang.kamera.wajah; // atau .badan, .mata

Wajib sama dengan `manusia()`. Anatominya dari mesh dasar + morph MakeHuman (aset CC0).
Opsional (1 = normal):

| Isian | Pilihan |
|---|---|
| `kulit`, `otot` (0..1) | |
| `etnis` | `asia`, `kaukasia`, `afrika` (bobot campuran) |
| `kepala` | `lebar`, `dalam`, `tinggi` |
| `wajah` | `bentuk` (`oval`, `bulat`, `kotak`, `hati`, `segitiga`), `dagu`, `rahang`, `pipi` |
| `mata` | `jarak`, `naik` (-1..1), `lebar`, `buka`, `miring` (derajat), `warna` |
| `alis` | `tebal`, `naik`, `warna` |
| `hidung` | `panjang`, `lebar`, `mancung` |
| `mulut` | `lebar`, `tebal`, `senyum` (-1..1), `warna` |
| `telinga` | `ukuran` |
| `leher` | `panjang`, `tebal` |
| `bahu`, `pinggang`, `pinggul` | `lebar` |
| `dada` | `ukuran` (wanita 18 tahun ke atas) |
| `lengan` | `angkat` (derajat) |
| `rambut` | `gaya` (`botak`, `pendek`, `panjang`, `sanggul`), `warna` |
| `baju`, `celana`, `sepatu` | `warna` |
| `morph` | `{ "nose-hump-incr": 0.6 }` (nama morph langsung) |
| `debug` | `true` = tiap bagian badan beda warna |

Belum ada: `ganti`, `mata.kelopak`, `alis.lengkung` (masih khusus `manusia()`).
Kalau laporan menulis PERHATIKAN, berat yang diminta tidak tercapai.

## Kulit kenyal

    const k = kulitKenyal(orang);                       // kekakuan, rambat, redaman bisa diatur
    k.tekan(orang.titik.pipiKiri, [-0.008, 0, -0.008]); // tahan tekanan
    k.lepas();                                          // lepaskan, kulit memantul kembali
    k.langkah(dt);                                      // panggil tiap frame

Titik: `pipiKiri`, `pipiKanan`, `hidung`, `dahi`, `dagu`. Berlaku untuk mesh `kulit` saja
(wajah, leher, tangan). Mata dan alis belum ikut bergerak.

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
