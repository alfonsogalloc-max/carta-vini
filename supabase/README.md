# Database (Supabase)

## Schema
`migrations/20261213190000_init.sql` crea:
- **catalogo globale** condiviso (produttori, vini, annate e formati), senza prezzi né costi;
- **dati privati per locale** (vini del locale, costi, storico prezzi, documenti, righe da confermare, log);
- **Row Level Security** su ogni tabella: un utente vede e modifica solo i locali di cui è membro;
- `public_wine_list(slug)`: la carta pubblica, che espone solo i prezzi pubblicati, mai costi o fornitori.

## Prova locale dell'isolamento tra locali
Con un Postgres 16 locale:
```bash
psql -f supabase/tests/stub_supabase.sql -f supabase/migrations/20261213190000_init.sql
psql -f supabase/tests/rls_test.sql   # stampa "TUTTI I CONTROLLI RLS SUPERATI"
```

## Attivazione sul progetto Supabase (una volta sola)
1. **SQL Editor** → incolla ed esegui, in ordine, `migrations/20261213190000_init.sql` e `migrations/20261213193000_catalog_upsert.sql`.
   In alternativa con la CLI: `supabase link --project-ref <ref>` e poi `supabase db push`.
2. **Authentication → URL Configuration**: Site URL = `https://carta-vini-three.vercel.app`;
   in Redirect URLs aggiungi anche `http://localhost:3000` per lo sviluppo.
3. **Authentication → Sign In / Providers → Email**: attivo (è il default).

La chiave publishable e l'URL del progetto sono in `src/lib/supabase.ts` (si possono sovrascrivere con
`NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). Non mettere mai nel codice la service role key.
