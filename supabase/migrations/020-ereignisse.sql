-- =============================================================================
-- 020: Ereignisse – minimales, datensparsames Tracking
--
-- Ziel (Backlog H1): die wenigen Schritte zaehlen, die den Weg durch die App
-- beschreiben – Registrierung, erste beantwortete Karte, Lernrunde, Import,
-- Podcast, Export, Serverfehler. Kein Inhalt, keine IP, kein User-Agent,
-- keine Sitzungs-ID. Eine Zeile sagt: dieses Konto hat dieses Ereignis zu
-- dieser Zeit ausgeloest. Mehr nicht.
--
-- Warum keine externe Analytik: kein Drittanbieter, keine
-- Auftragsverarbeitung, kein Consent-Banner fuer etwas, das die App selbst
-- zaehlen kann. Die Auswertung laeuft ueber die Management-API
-- (`npm run funnel`).
--
-- Die beiden Ereignisse, die genau einmal je Konto zaehlen, entstehen in der
-- Datenbank (Trigger), nicht im Client: so zaehlt auch eine Registrierung,
-- die nie eine Sitzung im Browser bekommt (Bestaetigungsmail), und die
-- Aktivierung ist die erste Zeile in karten_fortschritt – nicht der erste
-- Klick auf einen Knopf, der auch danebengehen kann.
-- =============================================================================

create table if not exists public.ereignisse (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  name       text not null check (name in (
               'registrierung',
               'aktivierung',
               'lernrunde',
               'import',
               'podcast',
               'export',
               'fehler'
             )),
  created_at timestamptz not null default now()
);

comment on table public.ereignisse is
  'Datensparsames Produkt-Tracking: Ereignisname, Konto, Zeit. Keine Inhalte, keine IP, kein User-Agent.';

create index if not exists ereignisse_name_zeit_idx
  on public.ereignisse (name, created_at desc);

create index if not exists ereignisse_user_name_idx
  on public.ereignisse (user_id, name);

-- Einmal-Ereignisse: doppelte Registrierung/Aktivierung desselben Kontos
-- sollen nicht zaehlen. Der Teilindex macht das in der Datenbank wahr, nicht
-- nur in der Anwendung.
create unique index if not exists ereignisse_einmalig_idx
  on public.ereignisse (user_id, name)
  where name in ('registrierung', 'aktivierung');

alter table public.ereignisse enable row level security;

drop policy if exists "eigene ereignisse lesen" on public.ereignisse;
create policy "eigene ereignisse lesen"
  on public.ereignisse for select
  using (user_id = auth.uid());

drop policy if exists "eigene ereignisse schreiben" on public.ereignisse;
create policy "eigene ereignisse schreiben"
  on public.ereignisse for insert
  with check (user_id = auth.uid());

revoke all on public.ereignisse from anon;
grant select, insert on public.ereignisse to authenticated;
grant usage on sequence public.ereignisse_id_seq to authenticated;

-- Registrierung: entsteht beim Anlegen des Kontos, unabhaengig davon, ob der
-- Browser danach eine Sitzung hat.
create or replace function public.ereignis_registrierung()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.ereignisse (user_id, name)
  values (new.id, 'registrierung')
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_ereignis on auth.users;
create trigger on_auth_user_ereignis
  after insert on auth.users
  for each row execute function public.ereignis_registrierung();

-- Aktivierung: die erste Fortschrittszeile heisst "erste Karte beantwortet".
-- Rueckgaengig loescht hoechstens die letzte Zeile; der Teilindex verhindert,
-- dass daraus ein zweites Aktivierungs-Ereignis wird.
create or replace function public.ereignis_aktivierung()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.ereignisse (user_id, name)
  values (new.user_id, 'aktivierung')
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_karten_fortschritt_aktivierung on public.karten_fortschritt;
create trigger on_karten_fortschritt_aktivierung
  after insert on public.karten_fortschritt
  for each row execute function public.ereignis_aktivierung();

-- Auswertung fuer den Betrieb. Bewusst NICHT an anon/authenticated
-- freigegeben: die View laeuft mit den Rechten ihres Eigentuemers und wuerde
-- sonst alle Konten zeigen. Gelesen wird sie ueber die Management-API.
create or replace view public.ereignis_uebersicht as
select
  name,
  count(*) filter (where created_at >= now() - interval '7 days')  as letzte_7_tage,
  count(*) filter (where created_at >= now() - interval '30 days') as letzte_30_tage,
  count(*)                                                        as gesamt,
  count(distinct user_id)                                         as konten
from public.ereignisse
group by name;

revoke all on public.ereignis_uebersicht from anon, authenticated;
