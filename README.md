# Ruang Berdua — Private Couple App (Next.js + Tailwind + Supabase)

Satu aplikasi web privat (PWA) yang menggabungkan seluruh 10 fitur couple space dalam 5 tab bawah (**Home**, **Explore**, **Kenangan**, **Main**, **Rencana**). Gratis 100% untuk dijalankan di localhost dan di-deploy ke **Vercel**.

## Cara Jalanin di VS Code (Langsung Jalan)
1. Ekstrak folder `ruang-berdua` lalu buka di **VS Code**.
2. Buka terminal VS Code (`Ctrl + ~`), lalu jalankan:
   ```bash
   npm install
   npm run dev
   ```
3. Buka `http://localhost:3000` di browser.
4. Masukkan PIN default: **`1234`**.

## Cara Deploy Gratis ke Vercel
1. Push folder ini ke repository GitHub (boleh **Private Repo**).
2. Login ke [vercel.com](https://vercel.com) pakai GitHub → **Add New Project** → pilih repo `ruang-berdua` → klik **Deploy**.
3. Setelah link jadi, buka link Vercel dari HP kalian berdua lalu pilih **Add to Home Screen** biar tampil seperti aplikasi.

## (Opsional) Aktifkan Sync Real-Time 2 HP via Supabase Free Tier
Tanpa Supabase, aplikasi tetap jalan normal dengan `localStorage`. Kalau mau status, colek, swipe makanan, dan kenangan langsung sinkron real-time antara HP lo dan pasangan:
1. Buat project gratis di [supabase.com](https://supabase.com).
2. Buka menu **SQL Editor**, paste seluruh isi file `supabase/schema.sql`, lalu klik **Run**.
3. Salin `Project URL` dan `anon public key` dari **Project Settings → API**.
4. Salin `.env.example` menjadi `.env.local` (untuk lokal) dan masukkan juga di **Vercel → Settings → Environment Variables**.
