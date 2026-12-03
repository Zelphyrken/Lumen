# Pengukuran performa native

Tanggal: 2026-12-03. Binary yang diuji: `src-tauri/target/release/lumen.exe`, SHA-256 `4b458fec001e1f35f58d5c9e42fd21b8d7a6f3ba8623f4a5333180766c8c1a02`.

Host: Windows 11 Home Single Language build 26300, Intel i5-13450HX (10 core/16 thread), RTX 4050 Laptop GPU, driver Windows 32.0.16.2124, layar 144 Hz. Identitas WebGL diperiksa langsung: ANGLE/D3D11 pada NVIDIA RTX 4050. WebView2/Edge 158.0.4370.45; quality Standard, DPR aktual 1,25.

## Metode dan batas pengukuran

`tests/native/performance.mjs` menggerakkan orbit dengan WebDriver. Timestamp `gl.clear` dicatat sekali untuk setiap render, sehingga interval menunjukkan cadence pengiriman frame renderer. Ini bukan pengukuran waktu eksekusi shader dengan GPU timestamp query atau pengukuran frame present eksternal.

Canvas uji dipasang pada ukuran CSS 1920×1080, menghasilkan drawing buffer 2400×1350 karena DPR 1,25. Jendela host lebih kecil, sehingga sebagian canvas terpotong oleh batas jendela. Hasil ini tidak diklaim sebagai acceptance full-screen pada client area 1920×1080/DPI 150%. Proses pengembangan lain tetap terbuka pada host; pengukuran ini bukan sesi mesin benchmark yang sepenuhnya terisolasi.

## Orbit 30 detik dan idle

| Skenario | Frame tercatat | Durasi aksi | Median interval | P95 interval | Median cadence |
|---|---:|---:|---:|---:|---:|
| Cube, original + transformed, overlay, 11 label teralokasi | 4471 | 31,357 detik | 6,9 ms | 7,1 ms | ≈144,9 frame/detik |
| OBJ 10.000 segitiga, Solid, selection, label dibatasi | 4516 | 31,678 detik | 6,9 ms | 7,2 ms | ≈144,9 frame/detik |

Label yang teralokasi tidak selalu seluruhnya terlihat; collision dan occlusion masih berlaku. Mesh uji memiliki 5151 vertex dan 10.000 segitiga. Class scene memenuhi batas maksimal 20 label PRD; imported mesh memakai budget label renderer yang berlaku.

Setelah damping selesai, pemeriksaan idle lima detik mencatat **0 render baru**. Nilai median mengikuti cadence layar 144 Hz; tidak digunakan untuk menyatakan kapasitas maksimum GPU.

## Memori

Sampler menjumlahkan WorkingSet64 dan PrivateMemorySize64 proses Lumen uji beserta keturunannya. Daftar PID/proses setiap sampel disimpan dalam JSON. Shared runtime process di luar tree ini tidak dimasukkan; penjumlahan working set dapat menghitung shared pages lebih dari sekali. Angka tersebut bukan unique physical RAM yang diatribusikan secara proporsional.

Baseline scene kelas: **514,12 MiB** jumlah working set dan **476,68 MiB** private bytes. Sesudah impor mesh: **623,73 MiB** working set dan **500,01 MiB** private bytes. Sasaran awal 500 MiB untuk classroom belum terbukti terpenuhi dengan metode penjumlahan working set ini. Beban impor yang diukur masih di bawah sasaran 1 GiB; batas maksimal impor 100.000 vertex/face belum menjadi sign-off performa.

## Sesi 30 menit

Selesai selama **1801,843 detik** (30 menit 1,843 detik), dengan **494 siklus**, tanpa crash, error JavaScript yang tertangkap, atau event context loss yang tercatat.

Siklus mengganti lima model bawaan, berpindah enam modul, menerapkan preset, menjalankan Play/Pause, mengubah label overlay, dan melakukan orbit. Alokasi/dealokasi WebGL dipantau untuk resource yang dibuat sesudah instrumentation; scene pembanding yang identik diperiksa setiap 30 siklus.

Pada **17 sampel scene pembanding**, jumlah alokasi live tidak berubah: 11 buffer, 3 program, dan 7 vertex array; kategori texture/framebuffer/renderbuffer/shader terpantau bernilai 0. Angka ini menghitung resource yang dibuat setelah instrumentation, bukan seluruh resource internal driver.

Sebanyak 29 sampel memori selama manipulasi mencatat jumlah working set **679,37–732,62 MiB**, dengan sampel terakhir **703,32 MiB**; private bytes maksimum **651,73 MiB**, terakhir **610,21 MiB**. Penurunan di antara sampel terlihat setelah fase pemanasan. Tidak terdeteksi pertumbuhan resource WebGL pada scene pembanding selama sesi ini; hasil tersebut tidak digeneralisasi sebagai pembuktian bebas leak pada seluruh driver dan ukuran mesh.

## Evidence dan reproduksi

- `performance-results.json`: frame, resource, memori dan error.
- `performance-environment.json`: host dan metode atribusi.
- `artifacts.json`: ukuran serta hash binary/installer.
- `installed-native-results.json`: sepuluh pemeriksaan executable hasil instalasi, termasuk cancel/save ketika jendela native ditutup.

```powershell
node tests/native/performance.mjs
```

Default menjalankan dua orbit 30 detik dan manipulasi selama minimal 1800 detik. `LUMEN_SOAK_SECONDS`/`LUMEN_BENCH_SECONDS` tersedia untuk memeriksa harness dengan durasi singkat; hasil singkat tidak dianggap sebagai pengujian sesi panjang PRD. Preferensi yang diubah harness dipulihkan sebelum sesi ditutup.

Pengujian iGPU/perangkat kelas bawah, Windows DPI 150% asli, dan clean-machine installation tanpa WebView2 tetap memerlukan perangkat/lingkungan yang sesuai.
