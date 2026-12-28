# Kilat3D

Runtime game 3D yang menjalankan JavaScript (V8) dan WebGPU tanpa browser. three.js 0.187.0 (WebGPURenderer) ditanam di binary. Adegannya di `js/game.js`.

- Linux (V8): `cargo run --release --features v8`
- Android: jalankan workflow `v8-cepat`, unduh artifact `kilat3d-v8-android-arm64`.
- Semua hasil dan error tampil di layar.
- Model dari matematika dan render ke PNG (PC): lihat `BENTUK.md`.
