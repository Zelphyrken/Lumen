# Pemeriksaan dependensi

Tanggal pemeriksaan: 2026-12-03. Laporan mentah tersedia dalam `npm-audit.json` dan `cargo-audit.json` di folder ini. Tidak ada advisory yang diabaikan melalui flag pengecualian.

| Pemeriksaan | Hasil |
|---|---|
| `pnpm audit --prod --json` | 0 info/low/moderate/high/critical; exit 0 |
| cargo-audit 0.23.0 terhadap `src-tauri/Cargo.lock` | 0 vulnerability yang tercatat di RustSec; exit 0 |
| Informasi maintenance Rust | `chrono` 0.4.45 diberi peringatan `unmaintained` |

Peringatan Chrono berasal dari [RUSTSEC-2026-0543](https://rustsec.org/advisories/RUSTSEC-2026-0543.html), yang diklasifikasikan sebagai informasi maintenance dan tidak menyediakan versi yang sudah dipatch. Pemeriksaan `cargo tree --target x86_64-pc-windows-msvc --invert chrono --edges normal,build` tidak menemukan Chrono dalam graph normal/build target Windows yang dirilis. Lockfile tetap mencakup resolusi platform lain; peringatan ini dipertahankan dalam laporan, bukan disembunyikan.

```powershell
pnpm audit --prod --json
cargo audit --file src-tauri/Cargo.lock --format json
cargo tree --manifest-path src-tauri/Cargo.toml --target x86_64-pc-windows-msvc --invert chrono --edges normal,build
```

Inventory produksi Windows dan teks lisensi terdapat di `docs/licenses/`. Pemeriksaan advisory mengukur status yang diketahui pada tanggal tersebut; laporan ini tidak mengklaim audit keamanan menyeluruh terhadap seluruh kode aplikasi.
