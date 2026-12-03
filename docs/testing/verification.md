# Verifikasi implementasi

Tanggal: 2026-12-03. Konteks: repository lokal Windows, Node 26.14.0, pnpm 12.25.1, Cargo 1.100.1; versi dependency sebenarnya mengikuti lockfile dan inventory lisensi.

## Pengujian yang dijalankan

| Metode | Hasil |
|---|---|
| TypeScript strict / `pnpm lint` | Lulus |
| Vitest unit + integrasi | 64 tes lulus |
| Coverage domain V8 | 98,56% line; 94,85% branch; gate 95%/90% lulus |
| fast-check | Seed 20261203; 120 run per properti, termasuk dot/cross, linearity, komposisi, rotasi |
| SymPy 1.14.0 | 80 fixture eksak dari seed tetap; tiga reference test lulus |
| Referensi PDF asli | Delapan tes contoh hlm. 214–216, 268, 271, 279, 280, 285 lulus; teks dan halaman render diperiksa |
| Playwright Chromium | 12 skenario E2E lulus |
| axe WCAG 2 A/AA dan 2.1 AA | Default workspace lulus tanpa violation pada pengujian otomatis |
| Rust native I/O | Dua unit test atomic replacement/failure lulus |
| Cargo Clippy | `--lib -- -D warnings` lulus |
| Production frontend | Build lulus; warning ukuran chunk Three.js/main tersisa |
| Tauri/NSIS | Executable dan installer Windows berhasil dihasilkan |
| Windows WebView2 WebDriver | Window/viewport, enam modul, matrix playback, native save/open, OBJ worker, PNG, resource lokal, close/cancel, dan save-before-exit diuji |
| NSIS install / uninstall | Instalasi terisolasi dan sepuluh pemeriksaan native lulus; executable uji dan registrasi instalasi terverifikasi dihapus |
| Native orbit 2×30 detik | Classroom dan mesh 10.000 segitiga: median interval 6,9 ms; P95 7,1/7,2 ms; metode/batas canvas di `performance.md` |
| Native sesi panjang | 1801,843 detik, 494 siklus; tanpa crash/error yang tercatat; 17 sampel scene identik tanpa pertambahan alokasi live WebGL |
| pnpm production audit | Tidak ada advisory yang diketahui pada dependency produksi Node saat pemeriksaan |
| Cargo advisory audit | 0 vulnerability; satu peringatan maintenance Chrono pada lockfile; tidak ditemukan pada graph normal/build Windows |

Coverage di atas mengukur `src/domain/`, bukan seluruh UI. Delapan contoh PDF ditranskripsi setelah teks dan halaman render diperiksa; adaptasi 3D dicatat terpisah di source map. Axe otomatis bukan sertifikasi aksesibilitas menyeluruh. E2E browser memakai SwiftShader; pengukuran perangkat native dicatat secara terpisah.

## Alur dan regresi

E2E mencakup matrix edit dan draft invalid, manual/play/pause/seek/reset, shared scene antarmodul, undo, degenerate cross product, diffuse pecahan, invalid camera, orbit yang tidak mengubah basis, perspektif, OBJ decimal-to-rational, project download/open, PNG, overlay, splitter keyboard, resolusi 1280×720/1920×1080/narrow, dan kalkulasi setelah koneksi browser dimatikan.

Lima temuan finish review terpisah ditutup: blank workspace setelah expanded inspector ditutup, label saved pada project baru, highlight operand, reduced motion OS, dan Settings di 390px. Reviewer memberi verdict **ship untuk lima perbaikan tersebut** setelah verifikasi kode, screenshot, dan interaksi. Save failure yang sebelumnya berpotensi meneruskan aksi dengan draft invalid juga diberi regression test. Worker pencahayaan diuji menggunakan mesh 2101 face.

Screenshot berada di `docs/testing/screenshots/`. Native evidence berada di `native-results.json` dan `installed-native-results.json`; hasil installer berada di `installer-results.json`. Script mengakses file uji hanya di `test-results/`. Binary diuji terpisah dari dev server; resource timing diperiksa agar tidak memuat resource runtime eksternal. Penutupan melalui pesan WM_CLOSE memunculkan konfirmasi; Batal mempertahankan viewport, dan Simpan mempertahankan mesh rasional sebelum proses keluar. Ukuran dan SHA-256 binary/installer dicatat di `artifacts.json`.

## Pemetaan requirement

| Requirement | Implementasi / bukti |
|---|---|
| FR-APP-01–08 | Project command store, native/browser adapter, schema validation, history, layout/preferences |
| FR-SCN-01–08,10 | Lima primitive, selection mode, stable source indices, manual points, original/transformed |
| FR-SCN-09,11 | OBJ validation/ear clipping worker; native/browser PNG |
| FR-MTH-01–14 | Rational/algebraic expression domain, operasi bersama, domain errors, matrix editor |
| FR-LRN-01–14 | Enam lesson builder, trace, playback/seek/speed, legenda dan semantic operand references |
| FR-LRN-15 | Ghost/source dan geometri hasil dari komposit yang sama |
| FR-VPT-01–18 | WebGL 2, navigation controller, presets/gizmo, frame, grid, overlay, render modes, label collision/occlusion dan preferences |
| PRD §31,36 | Versioned `.lumen`, atomic replacement, izin path pilihan pengguna, CSP, local assets |
| PRD §44 | README, arsitektur, sumber/notasi/formula, desain/interaksi, ADR, laporan pengujian |

Pemetaan menunjukkan jalur implementasi, bukan pernyataan bahwa seluruh detail visual, target performa, atau acceptance manual sudah memperoleh sign-off.

## Batas validasi dan sign-off yang masih terbuka

1. PDF asli dan Forma sudah diperiksa pada bagian yang relevan; review ini tidak diklaim sebagai audit seluruh materi 317 halaman. Prototipe awal Gemini tidak disediakan dan tidak diklaim telah dibaca langsung.
2. Cadence render RTX 4050 diukur dengan canvas CSS 1920×1080/drawing buffer 2400×1350 yang sebagian terpotong oleh jendela host; ini bukan acceptance full-screen atau GPU timestamp profiling. Model iGPU/perangkat kelas bawah final belum tersedia.
3. Sesi 30 menit sudah diuji. Baseline classroom 514,12 MiB jumlah working set melewati sasaran awal 500 MiB dengan metode atribusi yang digunakan; private bytes baseline 476,68 MiB. Beban OBJ mendekati 100.000 vertex/face dan buffer reuse pada perubahan snapshot besar masih memerlukan profiling.
4. Native WebView2, dialog, serta close/cancel/save-before-exit diuji pada host. Instalasi mesin bersih tanpa WebView2, Windows DPI 150% asli, dan kompatibilitas driver lain masih perlu acceptance perangkat.
5. Usability lima mahasiswa memerlukan peserta nyata; tidak ada data peserta buatan.
6. Advanced helpers seperti collision label penuh, custom pivot, full docking, tema terang, specular, recovery, dan PDF export mengikuti prioritas P2 PRD dan belum diklaim tersedia.
7. Audit Node/Cargo telah dijalankan; warning maintenance dan graph target dicatat di `dependencies.md`. Review source adversarial menyeluruh masih merupakan sign-off terpisah.

PRD tidak diubah atau ditandai selesai secara otomatis. Status rilis akademis penuh mengikuti Definition of Done §42 setelah evidence manual/perangkat/sumber di atas tersedia.
