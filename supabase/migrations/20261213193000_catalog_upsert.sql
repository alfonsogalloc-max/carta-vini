-- Trova o crea in un colpo solo produttore, vino e bottiglia (annata + formato)
-- nel catalogo globale, con deduplicazione sui nomi normalizzati.

create function public.upsert_catalog_item(
  p_producer text, p_region text, p_wine text, p_vintage smallint, p_format_ml integer
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_producer uuid; v_wine uuid; v_item uuid;
  v_region text := nullif(trim(coalesce(p_region, '')), '');
begin
  if auth.uid() is null then raise exception 'login richiesto'; end if;
  if trim(coalesce(p_producer, '')) = '' or trim(coalesce(p_wine, '')) = '' then
    raise exception 'produttore e vino sono obbligatori';
  end if;

  select id into v_producer from public.producers
   where name_normalized = lower(regexp_replace(trim(p_producer), '\s+', ' ', 'g'))
     and region is not distinct from v_region
   limit 1;
  if v_producer is null then
    insert into public.producers (name, region) values (trim(p_producer), v_region) returning id into v_producer;
  end if;

  select id into v_wine from public.wines
   where producer_id = v_producer
     and name_normalized = lower(regexp_replace(trim(p_wine), '\s+', ' ', 'g'))
   limit 1;
  if v_wine is null then
    insert into public.wines (producer_id, name) values (v_producer, trim(p_wine)) returning id into v_wine;
  end if;

  select id into v_item from public.catalog_items
   where wine_id = v_wine and coalesce(vintage, 0) = coalesce(p_vintage, 0) and format_ml = p_format_ml
   limit 1;
  if v_item is null then
    insert into public.catalog_items (wine_id, vintage, format_ml) values (v_wine, p_vintage, p_format_ml)
    returning id into v_item;
  end if;

  return v_item;
end $$;

revoke all on function public.upsert_catalog_item(text, text, text, smallint, integer) from public, anon;
grant execute on function public.upsert_catalog_item(text, text, text, smallint, integer) to authenticated;

-- Lo slug di un locale è pubblico (serve alla carta): verifica disponibilità senza login.
create function public.slug_available(p_slug text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.tenants where slug = p_slug);
$$;
grant execute on function public.slug_available(text) to anon, authenticated;
