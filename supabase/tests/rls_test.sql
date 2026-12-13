-- Prova dell'isolamento tra locali. Esegui dopo stub_supabase.sql e la migrazione.
\set ON_ERROR_STOP on
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');

-- Utente A crea il suo locale e un vino
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select public.create_tenant('Locale A', 'locale-a') as tenant_a \gset
insert into public.producers (name, region) values ('Cantina Prova', 'Toscana') returning id as prod \gset
insert into public.wines (producer_id, name) values (:'prod', 'Rosso Prova') returning id as wine \gset
insert into public.catalog_items (wine_id, vintage, format_ml) values (:'wine', 2021, 750) returning id as item \gset
insert into public.tenant_items (tenant_id, catalog_item_id, category, cost, published_price)
  values (:'tenant_a', :'item', 'Rossi', 12.40, 34);
select count(*) = 1 as a_vede_il_suo_vino from public.tenant_items \gset
\if :a_vede_il_suo_vino \else \echo 'ERRORE: A non vede il suo vino' \q \endif

-- Utente B: non vede il locale né i costi di A, e non può scriverci
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select count(*) = 0 as b_isolato from public.tenant_items \gset
\if :b_isolato \else \echo 'ERRORE: B vede i vini di A' \q \endif
select count(*) = 0 as b_no_tenant from public.tenants \gset
\if :b_no_tenant \else \echo 'ERRORE: B vede il locale A' \q \endif
select count(*) = 1 as b_vede_catalogo from public.catalog_items \gset
\if :b_vede_catalogo \else \echo 'ERRORE: B non vede il catalogo globale' \q \endif
update public.tenant_items set cost = 0;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
select cost = 12.40 as costo_intatto from public.tenant_items \gset
\if :costo_intatto \else \echo 'ERRORE: B ha modificato il costo di A' \q \endif

-- B non può aggiungersi come membro di A
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
\set ON_ERROR_STOP off
insert into public.memberships values (:'tenant_a', '00000000-0000-0000-0000-00000000000b', 'owner');
\set ON_ERROR_STOP on

-- Carta pubblica senza login: prezzi sì, costi no
reset role; set role anon;
select set_config('request.jwt.claim.sub', '', false);
select count(*) = 1 as pubblica_ok from public.public_wine_list('locale-a') \gset
\if :pubblica_ok \else \echo 'ERRORE: carta pubblica vuota' \q \endif
\set ON_ERROR_STOP off
select cost from public.tenant_items;
\set ON_ERROR_STOP on
reset role;
select count(*) = 1 as membri_a from public.memberships \gset
\if :membri_a \else \echo 'ERRORE: membership estranea inserita' \q \endif
-- upsert_catalog_item: deduplica nomi con maiuscole e spazi diversi
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
select public.upsert_catalog_item('cantina  prova', 'Toscana', 'ROSSO prova', 2021::smallint, 750) = :'item' as dedup_ok \gset
\if :dedup_ok \else \echo 'ERRORE: upsert_catalog_item ha creato un doppione' \q \endif
select public.upsert_catalog_item('Cantina Prova', 'Toscana', 'Rosso Prova', 2022::smallint, 750) <> :'item' as annata_distinta \gset
\if :annata_distinta \else \echo 'ERRORE: annate diverse non distinte' \q \endif
reset role; set role anon;
select public.slug_available('locale-a') = false as slug_ok \gset
\if :slug_ok \else \echo 'ERRORE: slug_available' \q \endif
reset role;
\echo 'TUTTI I CONTROLLI RLS SUPERATI'
