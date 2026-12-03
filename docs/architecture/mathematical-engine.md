# Mesin matematika

FR-MTH-01–14; PRD §11–21. Operasi pusat berada di `src/domain/`.

Rasional memakai BigInt, GCD, penyebut positif, dan nol kanonis 0/1. Input manual dibatasi sesuai PRD; token desimal OBJ diubah langsung menjadi rasional sumber. Angka JavaScript yang tidak merupakan safe integer ditolak sebagai input eksak.

Rotasi menggunakan field `Q(√2,√3)` dengan basis 1, √2, √3, √6. Perkalian menggunakan hubungan √2²=2 dan √3²=3. Invers memakai konjugasi; keputusan tanda memakai perbandingan kuadrat rasional bertingkat, tanpa epsilon. Vektor dan matriks menggunakan vektor kolom.

Akar lain, penjumlahan, perkalian, pembagian, dan simbol direpresentasikan sebagai discriminated expression tree. Penyederhanaan dasar mempertahankan nilai. Keputusan tanda akar campuran yang tidak dapat dibuktikan menghasilkan `OUTSIDE_SUPPORTED_DOMAIN`, bukan pembulatan. Engine tidak menjanjikan canonical simplification untuk seluruh ekspresi simbolik.

Budget awal: total representasi numerator dan denominator 4096 digit; ekstraksi faktor kuadrat mencoba faktor sampai 10.000, lalu menyimpan sisa akar secara eksak; 32 transformasi; 1000 sebagai penyebut input manual. Batas ini bukan batas denominator hasil perhitungan.

Trace menyimpan formula, operand references, partial result, target geometri, sumber, durasi, dan prerequisite. Angka trace berasal dari operasi eksak yang sama. Konversi desimal berada pada adapter GPU atau tampilan tambahan yang diberi konteks.

Uji: fixture PRD, property tests seed 20261203, dan 80 fixture independen SymPy. Coverage gate domain: 95% line, 90% branch.
