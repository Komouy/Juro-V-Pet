-- ============================================================
-- Juro Living: Nama Pemain Unik (Case-Insensitive) + Auto Anonymous Placeholder
-- Jalankan di Supabase Dashboard -> SQL Editor -> Run
-- Aman dijalankan ulang (idempoten).
-- ============================================================

-- 1. Tambah kolom penanda apakah pemain sudah memilih nama unik
alter table public.profiles
  add column if not exists display_name_claimed boolean not null default false;

-- 2. Rapikan baris lama yang masih memakai nama default 'Pengasuh' agar tidak bentrok
update public.profiles
set display_name = 'Pengasuh-' || lower(left(replace(id::text, '-', ''), 6)),
    display_name_claimed = false
where lower(btrim(display_name)) = 'pengasuh';

-- 3. Jika ada duplikat lain, tambahkan sufiks pendek unik
with ranked as (
  select
    id,
    display_name,
    row_number() over (partition by lower(btrim(display_name)) order by created_at asc, id asc) as rn
  from public.profiles
)
update public.profiles p
set display_name = left(btrim(r.display_name), 13) || '-' || lower(left(replace(r.id::text, '-', ''), 6))
from ranked r
where p.id = r.id and r.rn > 1;

-- 4. Index unik case-insensitive agar dua pemain TIDAK BISA memakai nama yang sama
create unique index if not exists idx_profiles_display_name_unique_ci
  on public.profiles (lower(btrim(display_name)));

-- 5. Perbarui trigger user baru agar setiap akun anonymous mendapat nama unik otomatis
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  raw_meta_name text;
  fallback_name text;
begin
  fallback_name := 'Pengasuh-' || lower(left(replace(new.id::text, '-', ''), 6));
  raw_meta_name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');

  -- Jika nama metadata tidak ada atau sudah dipakai, gunakan placeholder unik
  if raw_meta_name is null
     or lower(raw_meta_name) = 'pengasuh'
     or exists (
       select 1 from public.profiles
       where lower(btrim(display_name)) = lower(raw_meta_name)
     ) then
    insert into public.profiles (id, display_name, display_name_claimed)
    values (new.id, fallback_name, false)
    on conflict (id) do nothing;
  else
    insert into public.profiles (id, display_name, display_name_claimed)
    values (new.id, left(raw_meta_name, 20), true)
    on conflict (id) do nothing;
  end if;

  insert into public.diamond_wallets (user_id, balance)
  values (new.id, 0)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

-- 6. Cek ketersediaan nama tanpa mengekspos data user lain
create or replace function public.is_display_name_available(check_name text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  normalized text := btrim(coalesce(check_name, ''));
begin
  if char_length(normalized) < 3 or char_length(normalized) > 20 then
    return false;
  end if;
  if normalized !~ '^[A-Za-z0-9._ -]+$' then
    return false;
  end if;
  return not exists (
    select 1 from public.profiles
    where lower(btrim(display_name)) = lower(normalized)
      and id <> auth.uid()
  );
end;
$$;

grant execute on function public.is_display_name_available(text) to authenticated;

-- 7. Simpan nama pemain unik secara atomik (aman terhadap race condition)
create or replace function public.claim_display_name(new_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  normalized text := btrim(coalesce(new_name, ''));
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'code', 'unauthorized');
  end if;

  if char_length(normalized) < 3 or char_length(normalized) > 20 then
    return jsonb_build_object('ok', false, 'code', 'invalid_length');
  end if;

  if normalized !~ '^[A-Za-z0-9._ -]+$' then
    return jsonb_build_object('ok', false, 'code', 'invalid_chars');
  end if;

  if lower(normalized) = 'pengasuh' then
    return jsonb_build_object('ok', false, 'code', 'reserved_name');
  end if;

  begin
    update public.profiles
    set display_name = normalized,
        display_name_claimed = true,
        updated_at = now()
    where id = uid;

    return jsonb_build_object('ok', true, 'display_name', normalized);
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'code', 'name_taken');
  end;
end;
$$;

grant execute on function public.claim_display_name(text) to authenticated;
