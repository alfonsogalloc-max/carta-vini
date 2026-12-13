-- Schema iniziale: catalogo globale condiviso (solo anagrafica, nessun prezzo)
-- e dati privati per locale (tenant), isolati con Row Level Security.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Locali, membri, amministratori di piattaforma
-- ---------------------------------------------------------------------------

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,62}$'),
  -- regole di prezzo del locale (stessa forma di PricingProfile in src/lib/pricing.ts)
  pricing_profile jsonb not null default '{}'::jsonb,
  -- aspetto della carta (nome, colori, font…)
  theme jsonb not null default '{}'::jsonb,
  vat_rate numeric(5,4) not null default 0.10,
  modules jsonb not null default '{"warehouse": false, "observatory": false}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.memberships (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  created_at timestamptz not null default now(),
  primary key (tenant_id, user_id)
);
create index on public.memberships (user_id);

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- Funzioni di controllo usate dalle policy. security definer evita la ricorsione
-- delle policy su memberships; search_path fissato per sicurezza.
create function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create function public.is_member(t uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships where tenant_id = t and user_id = auth.uid());
$$;

create function public.is_owner(t uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships where tenant_id = t and user_id = auth.uid() and role = 'owner');
$$;

-- Crea un locale e ne rende proprietario chi lo crea.
create function public.create_tenant(p_name text, p_slug text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare t uuid;
begin
  if auth.uid() is null then raise exception 'login richiesto'; end if;
  insert into public.tenants (name, slug) values (p_name, p_slug) returning id into t;
  insert into public.memberships (tenant_id, user_id, role) values (t, auth.uid(), 'owner');
  return t;
end $$;

-- ---------------------------------------------------------------------------
-- Catalogo globale (condiviso tra tutti i locali, senza prezzi né costi)
-- ---------------------------------------------------------------------------

create table public.producers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_normalized text generated always as (lower(regexp_replace(trim(name), '\s+', ' ', 'g'))) stored,
  country text not null default 'IT',
  region text,
  created_at timestamptz not null default now(),
  unique (name_normalized, region)
);

create table public.wines (
  id uuid primary key default gen_random_uuid(),
  producer_id uuid not null references public.producers(id),
  name text not null,
  name_normalized text generated always as (lower(regexp_replace(trim(name), '\s+', ' ', 'g'))) stored,
  wine_type text check (wine_type in ('rosso','bianco','rosato','spumante','dolce','fortificato')),
  appellation text,
  grapes text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (producer_id, name_normalized)
);

create table public.formats (
  ml integer primary key,
  label text not null
);
insert into public.formats (ml, label) values
  (375, '0,375 l'), (750, '0,75 l'), (1500, 'Magnum 1,5 l'), (3000, 'Jeroboam 3 l');

-- La "bottiglia" globale: etichetta + annata (null = senza annata) + formato.
create table public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  wine_id uuid not null references public.wines(id),
  vintage smallint check (vintage between 1900 and 2100),
  format_ml integer not null references public.formats(ml),
  gtin text,
  created_at timestamptz not null default now()
);
create unique index catalog_items_unique on public.catalog_items (wine_id, coalesce(vintage, 0), format_ml);

-- Varianti di nome viste su fatture e foto, per migliorare gli abbinamenti.
create table public.catalog_aliases (
  id uuid primary key default gen_random_uuid(),
  wine_id uuid not null references public.wines(id) on delete cascade,
  alias text not null,
  created_at timestamptz not null default now(),
  unique (wine_id, alias)
);

-- ---------------------------------------------------------------------------
-- Dati privati del locale
-- ---------------------------------------------------------------------------

create table public.tenant_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  catalog_item_id uuid not null references public.catalog_items(id),
  category text not null,
  region text,
  cost numeric(10,2) not null check (cost >= 0),
  supplier text,
  by_the_glass boolean not null default false,
  visible boolean not null default true,
  override_price numeric(10,2),
  override_reason text,
  -- prezzi approvati e mostrati nella carta pubblica (il calcolo propone, la persona pubblica)
  published_price numeric(10,2),
  published_glass_price numeric(10,2),
  sort_order integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, catalog_item_id)
);

create table public.price_history (
  id bigint generated always as identity primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tenant_item_id uuid not null references public.tenant_items(id) on delete cascade,
  cost numeric(10,2) not null,
  suggested_price numeric(10,2),
  published_price numeric(10,2),
  overridden boolean not null default false,
  trace jsonb not null default '[]'::jsonb,  -- passaggi del calcolo ("Perché?")
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index on public.price_history (tenant_item_id, created_at desc);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  kind text not null check (kind in ('foto','parete','fattura_xml','fattura_pdf','ddt')),
  storage_path text,
  sha256 text,
  doc_number text,
  doc_date date,
  supplier text,
  status text not null default 'da_confermare' check (status in ('da_confermare','confermato','scartato')),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
-- lo stesso file caricato due volte viene riconosciuto
create unique index documents_dedup_file on public.documents (tenant_id, sha256) where sha256 is not null;

create table public.document_lines (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  raw_text text not null,
  quantity numeric(10,2),
  unit_price numeric(10,2),
  proposed jsonb not null default '{}'::jsonb,
  confidence numeric(3,2),
  uncertain text[] not null default '{}',
  match_tenant_item_id uuid references public.tenant_items(id),
  status text not null default 'da_confermare' check (status in ('da_confermare','confermata','scartata')),
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  tenant_id uuid references public.tenants(id) on delete cascade,
  user_id uuid references auth.users(id),
  action text not null,
  entity text not null,
  entity_id text,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.tenants enable row level security;
alter table public.memberships enable row level security;
alter table public.platform_admins enable row level security;
alter table public.producers enable row level security;
alter table public.wines enable row level security;
alter table public.formats enable row level security;
alter table public.catalog_items enable row level security;
alter table public.catalog_aliases enable row level security;
alter table public.tenant_items enable row level security;
alter table public.price_history enable row level security;
alter table public.documents enable row level security;
alter table public.document_lines enable row level security;
alter table public.audit_log enable row level security;

-- Locali: li vede chi ne è membro; li modifica solo il proprietario.
-- Il Super Admin vede l'elenco dei locali (nome, piano), non i loro dati commerciali.
create policy tenants_select on public.tenants for select to authenticated
  using (public.is_member(id) or public.is_platform_admin());
create policy tenants_update on public.tenants for update to authenticated
  using (public.is_owner(id)) with check (public.is_owner(id));

create policy memberships_select on public.memberships for select to authenticated
  using (public.is_member(tenant_id));
create policy memberships_owner_insert on public.memberships for insert to authenticated
  with check (public.is_owner(tenant_id));
create policy memberships_owner_update on public.memberships for update to authenticated
  using (public.is_owner(tenant_id)) with check (public.is_owner(tenant_id));
create policy memberships_owner_delete on public.memberships for delete to authenticated
  using (public.is_owner(tenant_id));

create policy platform_admins_self on public.platform_admins for select to authenticated
  using (user_id = auth.uid());

-- Catalogo globale: leggibile da tutti gli utenti, ampliabile da tutti,
-- correzioni e cancellazioni solo dal Super Admin (moderazione).
create policy formats_read on public.formats for select to authenticated using (true);
create policy producers_read on public.producers for select to authenticated using (true);
create policy producers_insert on public.producers for insert to authenticated with check (true);
create policy producers_admin on public.producers for update to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy wines_read on public.wines for select to authenticated using (true);
create policy wines_insert on public.wines for insert to authenticated with check (true);
create policy wines_admin on public.wines for update to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy catalog_items_read on public.catalog_items for select to authenticated using (true);
create policy catalog_items_insert on public.catalog_items for insert to authenticated with check (true);
create policy catalog_items_admin on public.catalog_items for update to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy catalog_aliases_read on public.catalog_aliases for select to authenticated using (true);
create policy catalog_aliases_insert on public.catalog_aliases for insert to authenticated with check (true);

-- Dati del locale: solo i suoi membri, in lettura e scrittura.
create policy tenant_items_all on public.tenant_items for all to authenticated
  using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));
create policy price_history_read on public.price_history for select to authenticated
  using (public.is_member(tenant_id));
create policy price_history_insert on public.price_history for insert to authenticated
  with check (public.is_member(tenant_id));
create policy documents_all on public.documents for all to authenticated
  using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));
create policy document_lines_all on public.document_lines for all to authenticated
  using (public.is_member(tenant_id)) with check (public.is_member(tenant_id));
create policy audit_log_read on public.audit_log for select to authenticated
  using (public.is_owner(tenant_id));
create policy audit_log_insert on public.audit_log for insert to authenticated
  with check (public.is_member(tenant_id) and user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Carta pubblica: espone solo nome, annata, formato e prezzi pubblicati.
-- Mai costi, fornitori o note. Accessibile anche senza login.
-- ---------------------------------------------------------------------------

create function public.public_wine_list(p_slug text)
returns table (
  venue_name text, theme jsonb, category text, producer text, wine text,
  vintage smallint, format_ml integer, region text, price numeric, glass_price numeric
)
language sql stable security definer set search_path = '' as $$
  select t.name, t.theme, ti.category, p.name, w.name, ci.vintage, ci.format_ml,
         coalesce(ti.region, p.region), ti.published_price,
         case when ti.by_the_glass then ti.published_glass_price end
  from public.tenants t
  join public.tenant_items ti on ti.tenant_id = t.id
  join public.catalog_items ci on ci.id = ti.catalog_item_id
  join public.wines w on w.id = ci.wine_id
  join public.producers p on p.id = w.producer_id
  where t.slug = p_slug and ti.visible and ti.published_price is not null
  order by ti.category, coalesce(ti.sort_order, 0), p.name, w.name, ci.format_ml, ci.vintage desc nulls last;
$$;

revoke all on function public.public_wine_list(text) from public;
grant execute on function public.public_wine_list(text) to anon, authenticated;
revoke all on function public.create_tenant(text, text) from public, anon;
grant execute on function public.create_tenant(text, text) to authenticated;

-- updated_at automatico
create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger tenant_items_touch before update on public.tenant_items
  for each row execute function public.touch_updated_at();
