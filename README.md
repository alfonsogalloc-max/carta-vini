# Carta Vini – MVP (prima interfaccia)

Web app mobile-first per prezzi del vino spiegabili e carta dei vini. Next.js + TypeScript + Tailwind.

## Avvio
```bash
npm install
npm run dev     # http://localhost:3000
npm test        # test del motore di pricing
```

## Stato
- Motore di pricing in `src/lib/pricing.ts` (funzione pura, testata): tabella del pilota, regola "mai sotto la fascia precedente", IVA, arrotondamento, calice, override.
- Schermate: Home, Vini, Dettaglio con "Perché questo prezzo?", Aggiungi (foto, fattura XML, a mano), Da confermare, Regole di prezzo, Carta e QR, Carta pubblica con stampa/PDF.
- Fatture elettroniche XML (FatturaPA) lette senza AI in `src/lib/fattura-xml.ts`.
- Dati su Supabase con login via email e isolamento tra locali (RLS). Attivazione: vedi `supabase/README.md`.
- Carta pubblica su `/c/<indirizzo-del-locale>`: mostra solo i prezzi pubblicati.

## Ipotesi da confermare
IVA inclusa nel moltiplicatore (ora sì), arrotondamento (ora 1 € per eccesso), calice (ora bottiglia ÷ 5).

## Lettura AI (foto, fatture PDF, DDT)
L'endpoint `src/app/api/estrai/route.ts` legge foto e PDF con Claude e restituisce righe da confermare.
Su Vercel → Settings → Environment Variables:
- `ANTHROPIC_API_KEY` (obbligatoria, dalla Console Anthropic: console.anthropic.com → API Keys). Solo lato server.
- `ANTHROPIC_MODEL` (facoltativa, predefinito `claude-opus-5-5`; `claude-haiku-5-5` costa molto meno, da provare sui documenti reali).
Le fatture elettroniche XML non usano l'AI.
