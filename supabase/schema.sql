-- شغّل الملف ده كله مرة واحدة في Supabase > SQL Editor
create table couples(id uuid primary key default gen_random_uuid(), code text unique not null);
create table profiles(id uuid primary key references auth.users on delete cascade, name text not null default '', couple_id uuid references couples(id));
create table entries(user_id uuid not null references auth.users on delete cascade, day date not null, data jsonb not null, updated_at timestamptz default now(), primary key(user_id, day));
create table nudges(id bigserial primary key, from_user uuid not null references auth.users on delete cascade, to_user uuid not null references auth.users on delete cascade, item text not null, created_at timestamptz default now());
create table push_subs(endpoint text primary key, user_id uuid not null references auth.users on delete cascade, sub jsonb not null);

alter table couples enable row level security;
alter table profiles enable row level security;
alter table entries enable row level security;
alter table nudges enable row level security;
alter table push_subs enable row level security;

create function my_couple() returns uuid language sql security definer stable set search_path=public as $$ select couple_id from profiles where id=auth.uid() $$;
create function partner_id() returns uuid language sql security definer stable set search_path=public as $$
  select id from profiles where couple_id=(select couple_id from profiles where id=auth.uid()) and id<>auth.uid() limit 1 $$;

create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id,name) values(new.id, coalesce(new.raw_user_meta_data->>'name','')); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

create function create_couple() returns text language plpgsql security definer set search_path=public as $$
declare c text; cid uuid;
begin
  if (select couple_id from profiles where id=auth.uid()) is not null then raise exception 'already paired'; end if;
  c := upper(substr(md5(random()::text||clock_timestamp()::text),1,6));
  insert into couples(code) values(c) returning id into cid;
  update profiles set couple_id=cid where id=auth.uid();
  return c;
end $$;
create function join_couple(c text) returns void language plpgsql security definer set search_path=public as $$
declare cid uuid;
begin
  if (select couple_id from profiles where id=auth.uid()) is not null then raise exception 'already paired'; end if;
  select id into cid from couples where code=upper(trim(c));
  if cid is null then raise exception 'bad code'; end if;
  if (select count(*) from profiles where couple_id=cid)>=2 then raise exception 'couple full'; end if;
  update profiles set couple_id=cid where id=auth.uid();
end $$;
create function my_code() returns text language sql security definer stable set search_path=public as $$ select code from couples where id=my_couple() $$;

revoke update on profiles from anon, authenticated;
grant update(name) on profiles to authenticated;

create policy p_sel on profiles for select using (id=auth.uid() or (couple_id is not null and couple_id=my_couple()));
create policy p_upd on profiles for update using (id=auth.uid());
create policy e_sel on entries for select using (user_id=auth.uid() or user_id=partner_id());
create policy e_ins on entries for insert with check (user_id=auth.uid());
create policy e_upd on entries for update using (user_id=auth.uid());
create policy e_del on entries for delete using (user_id=auth.uid());
create policy n_ins on nudges for insert with check (from_user=auth.uid() and to_user=partner_id());
create policy n_sel on nudges for select using (to_user=auth.uid() or from_user=auth.uid());
create policy s_all on push_subs for all using (user_id=auth.uid()) with check (user_id=auth.uid());

alter publication supabase_realtime add table entries, nudges;
