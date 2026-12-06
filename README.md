# Playroom — booking private room / rental PS

Aplikasi booking untuk satu private space (TV 55", PS5, karaoke, board games). Tiga sisi dalam satu app:

- **Pelanggan** (`/`): pilih paket, tanggal, dan jam kosong, isi nama + WhatsApp, dapat kode booking. Bayar di kasir. Cek dan batal booking di `/cek`.
- **Kasir** (`/kasir`, layout tablet): jadwal harian, mulai/selesai sesi, walk-in, bayar (tunai/QRIS/debit/transfer + diskon), tambah waktu, catatan, booking online baru muncul otomatis (polling 15 detik, bunyi opsional).
- **Admin** (`/admin`): ringkasan pemasukan dan keterisian, daftar booking, paket dan ruangan, pengaturan (jam buka, libur, aturan booking), staf, unduh CSV.

Next.js 15 (App Router) + Tailwind 3 + Supabase (hanya lewat server, service role).

## Coba cepat tanpa database (mode demo)

```bash
npm install
cp .env.example .env.local   # isi SESSION_SECRET, lalu aktifkan ALLOW_DEMO_STORE=1
npm run dev
```

Login demo: `admin` / `admin123` dan `kasir` / `kasir123`. Data hilang tiap server restart.

## Pasang untuk produksi

1. Buat project Supabase (atau pakai yang sudah ada, tabelnya berawalan `pr_` jadi tidak bentrok).
2. SQL Editor → jalankan seluruh isi `supabase/playroom.sql`.
3. Isi environment variable (Vercel → Settings → Environment Variables):

| Variabel | Isi |
| --- | --- |
| `SUPABASE_URL` | URL project Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | service role key (rahasia, jangan diawali `NEXT_PUBLIC_`) |
| `SESSION_SECRET` | teks acak minimal 32 karakter |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | akun admin pertama; dibuat otomatis saat login pertama kali, lalu ganti/tambah staf di menu Staf |

4. Deploy. Buka `/admin/pengaturan` untuk mengisi nama tempat, alamat, nomor WhatsApp, jam buka, dan `/admin/paket` untuk harga paket.

## Cara kerja jadwal

- Tanggal `YYYY-MM-DD` dan jam dalam menit sejak tengah malam, mengikuti zona waktu tempat (default `Asia/Jakarta`).
- Double booking dicegah dua lapis: pengecekan di server dan exclusion constraint di database.
- Pelanggan bisa membatalkan sendiri sampai N menit sebelum mulai (default 60), diatur di Pengaturan.

## Struktur

```
app/            halaman: / , /cek, /login, /kasir, /admin/*
app/actions/    server actions (public, staff, admin)
components/     UI pelanggan dan komponen bersama
lib/            tipe, logika slot (lib/slots.ts), format, store (memori & Supabase)
supabase/       playroom.sql
```

## Catatan

- Nama "Playroom", harga paket, dan jam buka bawaan hanyalah contoh. Ubah di admin.
- Ikon PWA di `public/icon-*.png` adalah logo bawaan, ganti dengan logo tempatmu.
