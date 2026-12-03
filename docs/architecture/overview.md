# Arsitektur Lumen

Otoritas produk dan lingkup: PRD v1.0.0. Aplikasi menggunakan modular monolith dengan frontend React/TypeScript dan layanan native Tauri/Rust.

`UI → application commands → exact operations → calculation snapshot → equation/geometry adapters`.

- `src/domain/`: aritmetika, vektor, matriks, transformasi, kamera, pencahayaan, proyeksi, kontrak trace, dan serializer.
- `src/features/laboratory/`: tepat enam pembangun sesi pembelajaran. Semuanya memakai operasi domain yang sama, tanpa perhitungan numerik alternatif.
- `src/application/`: command history, revision, selection, orkestrasi modul, dan preferensi.
- `src/visualization/`: Three.js, navigasi, picking, overlay, label, resource disposal, dan timeline visual.
- `src/infrastructure/`: persistence schema, adapter browser/native, worker OBJ, dan worker pencahayaan mesh besar.
- `src-tauri/src/files.rs`: dialog lokal, izin path yang dipilih pengguna, pembacaan terbatas, dan atomic replacement.

Domain tidak mengimpor React, Three.js, GSAP, Tauri, atau DOM. Kamera navigasi dan interpolasi visual menggunakan floating-point; masukan dan hasil pembelajaran tetap eksak. Frontend dapat berjalan tanpa Tauri melalui adapter pengembangan browser.

Tidak ada server, akun, telemetry, API key, atau dependency AI saat aplikasi berjalan. Python/SymPy hanya untuk pengujian.
