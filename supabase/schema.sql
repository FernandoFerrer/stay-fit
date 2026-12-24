begin;
create table public.stayfit_members (
 profile text primary key check (profile in ('fer','maribel')),
 email text not null unique,
 activation_hash text unique check (activation_hash is null or length(activation_hash)=64),
 auth_user_id uuid unique references auth.users(id) on delete set null,
 activated_at timestamptz
);
create table public.fer_strength (
 id bigint generated always as identity primary key,
 date date not null, exercise text not null, sets integer not null check(sets>0),
 reps numeric check(reps>=0), seconds numeric check(seconds>=0), load_kg numeric check(load_kg>=0),
 load_basis text, rir numeric check(rir>=0), main_muscle text, secondary_1 text, secondary_2 text, notes text
);
create table public.fer_sessions (
 id bigint generated always as identity primary key,
 date date not null, type text not null, minutes numeric check(minutes>=0), distance_km numeric check(distance_km>=0),
 rpe numeric check(rpe between 1 and 10), notes text
);
create table public.fer_profile (field text primary key, value jsonb not null);
create table public.fer_nutrition (
 id bigint generated always as identity primary key, date date not null, meal text, food text not null, quantity numeric, unit text, notes text
);
create table public.maribel_movements (
 name text primary key check (length(btrim(name)) between 1 and 65),
 sort_order integer not null default 0
);
create table public.maribel_blocks (
 id text primary key check (length(id) between 1 and 128),
 date date not null, movement text not null references public.maribel_movements(name),
 sets integer not null check(sets between 1 and 999),
 reps integer not null check(reps between 1 and 9999),
 weight_kg numeric not null check(weight_kg>0 and weight_kg<=2000)
);
create index maribel_blocks_movement_idx on public.maribel_blocks(movement);
create index fer_strength_date_idx on public.fer_strength(date);
create index fer_sessions_date_idx on public.fer_sessions(date);
create index fer_nutrition_date_idx on public.fer_nutrition(date);
create table public.sheet_archive (
 tab_name text primary key, source_modified_at timestamptz, cells jsonb not null, formulas jsonb not null, imported_at timestamptz not null default now()
);
alter table public.stayfit_members enable row level security;
revoke all on public.stayfit_members from public, anon, authenticated;
grant select(profile,auth_user_id) on public.stayfit_members to authenticated;
grant select,update on public.stayfit_members to service_role;
create policy own_membership on public.stayfit_members for select to authenticated using (auth_user_id=(select auth.uid()));
alter table public.sheet_archive enable row level security;
revoke all on public.sheet_archive from public, anon, authenticated;
alter table public.fer_strength enable row level security;
revoke all on public.fer_strength from public, anon, authenticated;
grant select,insert,update,delete on public.fer_strength to authenticated;
create policy household_access on public.fer_strength for all to authenticated
using (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())))
with check (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())));
alter table public.fer_sessions enable row level security;
revoke all on public.fer_sessions from public, anon, authenticated;
grant select,insert,update,delete on public.fer_sessions to authenticated;
create policy household_access on public.fer_sessions for all to authenticated
using (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())))
with check (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())));
alter table public.fer_profile enable row level security;
revoke all on public.fer_profile from public, anon, authenticated;
grant select,insert,update,delete on public.fer_profile to authenticated;
create policy household_access on public.fer_profile for all to authenticated
using (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())))
with check (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())));
alter table public.fer_nutrition enable row level security;
revoke all on public.fer_nutrition from public, anon, authenticated;
grant select,insert,update,delete on public.fer_nutrition to authenticated;
create policy household_access on public.fer_nutrition for all to authenticated
using (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())))
with check (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())));
alter table public.maribel_movements enable row level security;
revoke all on public.maribel_movements from public, anon, authenticated;
grant select,insert,update,delete on public.maribel_movements to authenticated;
create policy household_access on public.maribel_movements for all to authenticated
using (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())))
with check (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())));
alter table public.maribel_blocks enable row level security;
revoke all on public.maribel_blocks from public, anon, authenticated;
grant select,insert,update,delete on public.maribel_blocks to authenticated;
create policy household_access on public.maribel_blocks for all to authenticated
using (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())))
with check (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())));
grant usage,select on sequence public.fer_strength_id_seq, public.fer_sessions_id_seq, public.fer_nutrition_id_seq to authenticated;
create function public.stayfit_maribel_read() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare snapshot jsonb;
begin
 if not exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())) then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 select jsonb_build_object(
 'moves',coalesce((select jsonb_agg(name order by sort_order,name) from public.maribel_movements),'[]'::jsonb),
 'rows',coalesce((select jsonb_agg(jsonb_build_object('id',id,'d',date,'m',movement,'s',sets,'r',reps,'k',weight_kg) order by date,id) from public.maribel_blocks),'[]'::jsonb)
 ) into snapshot;
 return snapshot || jsonb_build_object('version',md5(snapshot::text));
end $$;
create function public.stayfit_maribel_save(expected_version text, next_moves jsonb, next_rows jsonb) returns jsonb
language plpgsql volatile security invoker set search_path = '' as $$
declare before_state jsonb;
begin
 if not exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())) then raise exception 'Acceso no autorizado' using errcode='42501'; end if;
 if jsonb_typeof(next_moves) is distinct from 'array' or jsonb_typeof(next_rows) is distinct from 'array' or jsonb_array_length(next_moves) = 0 then raise exception 'Formato no válido'; end if;
 lock table public.maribel_movements, public.maribel_blocks in share row exclusive mode;
 before_state := public.stayfit_maribel_read();
 if expected_version is distinct from (before_state->>'version') then raise exception 'Los registros han cambiado. Actualiza y vuelve a intentarlo.'; end if;
 if (select count(distinct lower(btrim(value))) from jsonb_array_elements_text(next_moves)) <> jsonb_array_length(next_moves) then raise exception 'Movimientos duplicados'; end if;
 if (select count(distinct x.id) from jsonb_to_recordset(next_rows) as x(id text)) <> jsonb_array_length(next_rows) then raise exception 'Identificadores duplicados o vacíos'; end if;
 if exists(select 1 from jsonb_to_recordset(next_rows) as x(m text) where not (next_moves ? x.m) or x.m is null) then raise exception 'Movimiento no válido'; end if;
 insert into public.maribel_movements(name,sort_order) select value,ordinality::integer from jsonb_array_elements_text(next_moves) with ordinality
 on conflict(name) do update set sort_order=excluded.sort_order;
 insert into public.maribel_blocks(id,date,movement,sets,reps,weight_kg)
 select x.id,x.d,x.m,x.s,x.r,x.k from jsonb_to_recordset(next_rows) as x(id text,d date,m text,s integer,r integer,k numeric)
 on conflict(id) do update set date=excluded.date,movement=excluded.movement,sets=excluded.sets,reps=excluded.reps,weight_kg=excluded.weight_kg;
 delete from public.maribel_blocks b where not exists(select 1 from jsonb_to_recordset(next_rows) as x(id text) where x.id=b.id);
 delete from public.maribel_movements m where not (next_moves ? m.name);
 return public.stayfit_maribel_read();
end $$;
revoke all on function public.stayfit_maribel_read(), public.stayfit_maribel_save(text,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.stayfit_maribel_read(), public.stayfit_maribel_save(text,jsonb,jsonb) to authenticated;
create table public.stayfit_daily (
  profile text not null references public.stayfit_members(profile),
  day date not null check(day between date '1900-01-01' and (now() at time zone 'Europe/Madrid')::date),
  weight_kg numeric(5,2) check(weight_kg > 0 and weight_kg <= 500),
  sleep_minutes integer check(sleep_minutes between 0 and 1440),
  energy integer check(energy between 1 and 10),
  revision uuid not null default gen_random_uuid(),
  primary key (profile,day),
  check (num_nonnulls(weight_kg,sleep_minutes,energy) > 0)
);
alter table public.stayfit_daily enable row level security;
revoke all on public.stayfit_daily from public, anon, authenticated;
grant select,insert,delete on public.stayfit_daily to authenticated;
grant update(weight_kg,sleep_minutes,energy,revision) on public.stayfit_daily to authenticated;
create policy household_access on public.stayfit_daily for all to authenticated
using (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())))
with check (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())));
create table public.stayfit_portraits (
  profile text primary key references public.stayfit_members(profile),
  webp_base64 text not null check (
    length(webp_base64) between 32 and 400000 and
    substring(decode(webp_base64,'base64') from 1 for 4) = 'RIFF'::bytea and
    substring(decode(webp_base64,'base64') from 9 for 4) = 'WEBP'::bytea
  )
);
alter table public.stayfit_portraits enable row level security;
revoke all on public.stayfit_portraits from public, anon, authenticated;
grant select on public.stayfit_portraits to authenticated;
create policy household_read on public.stayfit_portraits for select to authenticated
using (exists(select 1 from public.stayfit_members where auth_user_id=(select auth.uid())));
commit;
