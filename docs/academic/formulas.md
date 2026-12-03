# Formula dan invariant

- Perpindahan: v=P₂−P₁. Norma: √(v·v). Normalisasi memerlukan v≠0.
- Dot: u·v=Σuᵢvᵢ. Dot nol memberi sudut siku-siku jika kedua vektor bukan nol.
- Cross: (u₂v₃−u₃v₂, u₃v₁−u₁v₃, u₁v₂−u₂v₁). (u×v)·u=(u×v)·v=0.
- Face: n=(P₂−P₁)×(P₃−P₁). n=0 berarti normal satuan tidak terdefinisi.
- Transform: x′=Ax+t. Komposisi A_total=A₂A₁, t_total=A₂t₁+t₂. Translasi bukan nol adalah afin.
- Rotasi mempertahankan dot/norma; matriks singular tetap valid untuk transformasi maju.
- Centroid C=(P₁+P₂+P₃)/3. Point light l=L−C; l=0 tidak dapat dinormalisasi.
- Diffuse D=max(0,n̂·l̂); raw dot negatif tetap tersedia. Model I=1/5+(4/5)D.
- Kamera: F=G−E, R=F×b, U=R×F. Normalisasi ketiganya membentuk basis ortonormal. M_cam berbaris r,u_c,f.
- Dunia ke kamera: x_cam=M_cam(x−E), pemetaan afin terhadap koordinat dunia.
- Ortografis XY/XZ/YZ mempertahankan dua komponen yang dinamai. Proyeksi bidang 3D mengisi komponen yang dibuang dengan nol.
- Perspektif: (dx_c/z_c,dy_c/z_c), d>0, z_c≠0. Titik depan mempunyai z_c>0. Secara umum T(2x)≠2T(x).

Invariant di atas diuji dengan exact equality, bukan pembulatan floating-point. Rujukan per modul, delapan tes contoh PDF, dan perbedaan adaptasi 3D dijelaskan dalam source map.
