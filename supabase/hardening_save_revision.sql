-- ============================================================
-- Juro Living: Pengerasan Save Revision & Keamanan RLS
-- Jalankan di Supabase Dashboard -> SQL Editor -> Run (opsional, idempoten)
-- ============================================================

-- 1. Pastikan RLS aktif di seluruh tabel pemain
alter table public.profiles enable row level security;
alter table public.player_saves enable row level security;
alter table public.diamond_wallets enable row level security;
alter table public.topup_transactions enable row level security;

-- 2. Tambah kolom save_revision monotonik di player_saves agar write lama tidak pernah menimpa write baru
alter table public.player_saves
  add column if not exists save_revision bigint not null default 0;

-- 3. Sinkronkan nilai save_revision dari preferences JSONB bila tersedia
update public.player_saves
set save_revision = greatest(
  save_revision,
  coalesce((preferences ->> 'saveRevision')::bigint, 0)
)
where preferences ? 'saveRevision'
  and (preferences ->> 'saveRevision') ~ '^[0-9]+$';

-- 4. Index untuk audit cepat per pemain
create index if not exists idx_player_saves_updated_at
  on public.player_saves (updated_at desc);
