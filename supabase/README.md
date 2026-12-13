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

## Applicarlo al progetto Supabase
Dalla dashboard: SQL Editor → incolla il file della migrazione → Run.
Oppure con la CLI: `supabase link --project-ref <ref>` e poi `supabase db push`.
