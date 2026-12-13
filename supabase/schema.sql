-- Perfiles de usuario: Simone activa a quien le paga.
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  activo boolean not null default false,
  plan text not null default 'prueba',
  vence date,
  es_admin boolean not null default false,
  creado timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.soy_admin() returns boolean
language sql security definer set search_path = public stable as
$$ select coalesce((select es_admin from public.profiles where id = auth.uid()), false) $$;

drop policy if exists "ver mi perfil" on public.profiles;
create policy "ver mi perfil" on public.profiles for select using (id = auth.uid() or public.soy_admin());
drop policy if exists "admin edita" on public.profiles;
create policy "admin edita" on public.profiles for update using (public.soy_admin());

create or replace function public.nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as
$$ begin
  insert into public.profiles (id, email, es_admin, activo)
  values (new.id, new.email, not exists (select 1 from public.profiles), not exists (select 1 from public.profiles));
  return new;
end $$;
drop trigger if exists al_registrarse on auth.users;
create trigger al_registrarse after insert on auth.users for each row execute function public.nuevo_usuario();

-- Usuarios que ya existían antes de este script (el primero queda como admin).
insert into public.profiles (id, email, es_admin, activo)
select u.id, u.email, row_number() over (order by u.created_at) = 1, row_number() over (order by u.created_at) = 1
from auth.users u on conflict (id) do nothing;
