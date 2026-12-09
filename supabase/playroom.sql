-- Playroom booking: skema database. Jalankan SEKALI di Supabase > SQL Editor (aman di project yang sudah dipakai app lain, karena semua tabel berawalan pr_).
-- Semua tabel memakai prefix pr_ dan dikunci dengan RLS (tanpa policy): hanya server (service role) yang bisa membaca/menulis.

create extension if not exists btree_gist;
create extension if not exists pgcrypto;

create table if not exists pr_settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb
);

create table if not exists pr_rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  features text[] not null default '{}',
  capacity int not null default 10,
  is_active boolean not null default true,
  sort int not null default 1
);

create table if not exists pr_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  duration_mins int not null check (duration_mins > 0 and duration_mins <= 720),
  price int not null check (price >= 0),
  is_active boolean not null default true,
  online_bookable boolean not null default true,
  sort int not null default 1,
  room_id uuid references pr_rooms(id) on delete cascade -- kosong = berlaku di semua ruangan
);

create table if not exists pr_bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  room_id uuid not null references pr_rooms(id),
  package_id uuid references pr_packages(id) on delete set null,
  package_name text not null,
  customer_name text not null,
  phone text not null,
  pax int not null default 1 check (pax > 0),
  date date not null,
  start_min int not null check (start_min >= 0 and start_min < 1440),
  end_min int not null check (end_min > start_min and end_min <= 1440),
  status text not null default 'booked' check (status in ('booked','playing','done','cancelled','no_show')),
  source text not null default 'online' check (source in ('online','walkin')),
  price int not null default 0,
  extra_mins int not null default 0,
  extra_price int not null default 0,
  discount int not null default 0,
  paid boolean not null default false,
  pay_method text check (pay_method in ('cash','qris','debit','transfer')),
  paid_amount int not null default 0,
  paid_at timestamptz,
  notes text not null default '',
  cancel_reason text not null default '',
  created_at timestamptz not null default now(),
  -- Satu ruangan tidak boleh dobel pada jam yang beririsan (hanya booking yang masih aktif).
  constraint pr_no_overlap exclude using gist (
    room_id with =,
    date with =,
    int4range(start_min, end_min) with &&
  ) where (status in ('booked','playing'))
);
create index if not exists pr_bookings_date_idx on pr_bookings (date, start_min);
create index if not exists pr_bookings_phone_idx on pr_bookings (phone, date);

create table if not exists pr_staff (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  name text not null,
  role text not null check (role in ('admin','cashier')),
  password_hash text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table pr_settings enable row level security;
alter table pr_rooms enable row level security;
alter table pr_packages enable row level security;
alter table pr_bookings enable row level security;
alter table pr_staff enable row level security;
-- Sengaja tanpa policy: anon/authenticated tidak bisa akses apa pun. Server memakai service role key.

-- Database lama (dibuat sebelum ada paket per ruangan): jalankan baris ini sekali. Aman diulang.
alter table pr_packages add column if not exists room_id uuid references pr_rooms(id) on delete cascade;

-- ───────────── Jam paket ─────────────
-- Paket yang hanya bisa dipesan di jam tertentu (mis. Happy Hour 10:00–15:00). Yang dihitung jam mulai sesi. Kosong = sepanjang hari.
alter table pr_packages add column if not exists time_from text;
alter table pr_packages add column if not exists time_to text;

-- ───────────── Promo berjadwal ─────────────
-- Jalankan sekali (aman diulang). Array kosong (days, room_ids, package_ids) = berlaku untuk semua.
create table if not exists pr_promos (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  discount_type text not null default 'percent' check (discount_type in ('percent','fixed')),
  discount_value int not null check (discount_value > 0),
  max_discount int check (max_discount is null or max_discount > 0),
  days int[] not null default '{}',
  time_from text,
  time_to text,
  start_date date,
  end_date date,
  room_ids uuid[] not null default '{}',
  package_ids uuid[] not null default '{}',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table pr_promos enable row level security;
-- Potongan rupiah dihitung per jam main (true) atau sekali per booking (false).
alter table pr_promos add column if not exists per_hour boolean not null default false;
-- Catatan promo yang berlaku saat booking dibuat. price = harga setelah promo.
alter table pr_bookings add column if not exists promo_name text not null default '';
alter table pr_bookings add column if not exists promo_discount int not null default 0;
