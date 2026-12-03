# Lumen

Workbench desktop Aljabar Linier dengan perhitungan eksak, derivasi bertahap, dan viewport 3D. Spesifikasi utama: [PRD.md](PRD.md). Bahasa antarmuka: Indonesia.

## Menjalankan

Prasyarat pengembangan: Node.js yang kompatibel dengan Vite 8, pnpm, Rust MSVC, Microsoft C++ Build Tools, dan WebView2. Pengguna installer tidak memerlukan Node, Rust, Python, internet, akun, atau API key untuk menjalankan modul inti.

```powershell
pnpm install --frozen-lockfile
# Jika Cargo belum berada pada PATH shell:
$env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"
pnpm tauri dev
```

`pnpm dev` menjalankan adapter browser pada localhost:1420 untuk pengembangan. Adapter browser menggunakan file picker/download; adapter desktop menggunakan dialog dan penulisan file native.

```powershell
pnpm tauri build
```

Executable: `src-tauri/target/release/lumen.exe`. Installer: `src-tauri/target/release/bundle/nsis/Lumen_0.1.0_x64-setup.exe`. Installer menyertakan WebView2 offline sehingga lebih besar daripada executable. Proses build awal perlu internet untuk dependency dan runtime installer; aplikasi hasil build memakai aset lokal.

## Menggunakan aplikasi

Pilih salah satu dari tepat enam modul: Titik & Vektor, Transformasi, Cross Product, Dot Product, Basis Kamera, dan Proyeksi. Tekan **Terapkan contoh kelas** di Properti untuk mengganti input secara eksplisit. Pergantian modul mempertahankan scene.

Input menerima integer dan pecahan seperti `-3` atau `1/2`. Enter/keluar dari sel menerapkan, Escape membatalkan draft. Matriks mendukung paste 3 × 3 dan navigasi panah. Input tidak valid mempertahankan hasil sebelumnya.

Learn menyajikan proses bertahap; Explore menampilkan hasil langsung; Analysis memudahkan pemeriksaan. Previous, Next, Play/Pause, Replay, Reset, timeline seek, speed, dan semua langkah tersedia pada Calculation Inspector. Salin LaTeX/teks atau ekspor Markdown menggunakan hasil yang sama.

Orbit memakai middle drag atau Alt+left; pan Shift+middle atau Alt+right; zoom memakai scroll. F membingkai selection, Home mereset view, Numpad 1/3/7 memberi arah utama, Ctrl membalik arah, Numpad 5 mengganti proyeksi. Menu juga menyediakan kontrol tanpa numpad. Kamera navigasi tidak mengubah learning camera.

Pilih vertex untuk transformasi titik atau face untuk normal/pencahayaan. Lima objek tersedia melalui tombol +. Impor OBJ mempertahankan koordinat sumber dan stable IDs. Project `.lumen` menyimpan input eksak, transform stack, kamera, dan cahaya; derived calculation dibangun ulang saat dibuka.

## Pengujian

```powershell
pnpm lint
pnpm test
pnpm test:coverage
pnpm test:e2e
pnpm build
cargo test --manifest-path src-tauri/Cargo.toml --lib
pnpm test:native
# Uji installer terisolasi; menolak mengganti instalasi Lumen yang sudah ada:
powershell -NoProfile -File tests/native/installer-smoke.ps1
```

Playwright memerlukan browser lokal (`pnpm exec playwright install chromium` jika belum tersedia). Native test Windows memerlukan tauri-driver dan msedgedriver yang cocok dengan WebView2; set `LUMEN_TAURI_DRIVER`, `LUMEN_EDGE_DRIVER`, atau `LUMEN_EXE` untuk lokasi lain. Test dialog hanya mengakses file di `test-results/`. Jalankan test native ketika kontrol desktop dapat dipakai untuk pengujian.

Playwright memakai `test-results/playwright/` agar pembersihan hasil browser tidak menghapus file uji native atau ekstraksi referensi. `node tests/native/performance.mjs` menjalankan dua orbit 30 detik dan sesi manipulasi 30 menit pada executable release; hasilnya disimpan ke `docs/testing/performance-results.json`.

Oracle independen:

```powershell
python -m venv .venv
.venv/Scripts/python.exe -m pip install sympy==1.14.0
pnpm test:reference
```

Seed fixture 20261203. SymPy adalah dependency pengembangan, bukan runtime. `pnpm run licenses` menghasilkan inventory dan license notices dari dependency terpasang. `pnpm format:check` memeriksa format source yang dikerjakan.

## Dokumentasi dan status

- [Arsitektur](docs/architecture/overview.md), [mesin matematika](docs/architecture/mathematical-engine.md), [rendering](docs/architecture/rendering-system.md).
- [Design system](DESIGN.md), [interaksi](docs/design/interaction-guidelines.md).
- [Sumber akademis](docs/academic/source-map.md), [formula](docs/academic/formulas.md), [ADR](docs/adr/0001-foundation.md).
- [Hasil verifikasi dan batas validasi](docs/testing/verification.md).
- [Pengukuran performa native dan sesi 30 menit](docs/testing/performance.md).
- [Pemeriksaan dependensi](docs/testing/dependencies.md).
- [Lisensi pihak ketiga](docs/licenses/THIRD_PARTY_LICENSES.txt).

PDF kuliah (317 halaman) dan prototipe Forma telah diperiksa dari lokasi yang diberikan pengguna. Delapan tes contoh PDF membedakan contoh asli dari adaptasi 3D. Hasil benchmark, sesi panjang, dan batas sign-off perangkat/usability dicatat dalam laporan verifikasi; build/test otomatis tidak disamakan dengan sign-off seluruh Definition of Done PRD.
