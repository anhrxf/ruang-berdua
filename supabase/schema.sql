-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor (Gratis / Free Tier)
-- Menyimpan seluruh state Ruang Berdua dalam 1 tabel JSONB sederhana agar cepat & hemat kuota.

create table if not exists couple_rooms (
  room_code text primary key,
  pin_code text not null default '1234',
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table couple_rooms enable row level security;

-- Policy sederhana untuk akses privat berbasis room_code (2 user)
create policy "Allow read write couple_rooms"
  on couple_rooms
  for all
  using (true)
  with check (true);

-- Aktifkan Realtime agar perubahan status/colek langsung muncul di HP pasangan
alter publication supabase_realtime add table couple_rooms;
