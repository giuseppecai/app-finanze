# Redesign "Viola" · pacchetto per Claude Code

Ciao Claude Code. Questo pacchetto contiene il nuovo look dell'App Finanze (PWA personale di budget a buste, Vite + React, CSS semplice con variabili, icone Lucide, nessuna libreria UI). Il compito è **applicarlo all'app esistente senza cambiare dati, regole né flussi**, più quattro novità descritte in `HANDOFF.md`, sezione 9.

## Cosa c'è

| Percorso | Contenuto |
|---|---|
| `HANDOFF.md` | **Le specifiche**: token, componenti con stati, schermate, interazioni, movimento, casi limite, accessibilità, novità |
| `tokens.css` | Sostituisce `design-system/tokens.css`. Stessi nomi; in fondo ci sono gli alias dei nomi vecchi, quindi i componenti continuano a funzionare anche prima di essere ritoccati |
| `fonts/` | Inter e Space Grotesk (variabili, SIL OFL, sottoinsieme latin) con `fonts.css` e le licenze. Al posto di Geist |
| `schermate/*.png` | Le schermate @2x, numerate come le schermate di oggi (`01-home-intera.png`, …) più `00-componenti.png` |
| `mockup/*.dc.html` | I sorgenti delle schermate: HTML con gli stili in linea, utile per leggere i valori esatti. Le parti tra `{{ }}`, `<sc-if>` e `<sc-for>` sono la logica dei mockup interattivi (in fondo a ogni file, nella classe `Component`): non vanno copiate, servono solo a capire il comportamento |
| `NOTE.md` | Le scelte di design e il loro perché |

## Ordine di lavoro consigliato

1. **Token e font**: sostituisci `tokens.css`, aggiungi `fonts/` e `fonts.css`, togli Geist. Controlla che l'app si avvii e che nulla si rompa (gli alias coprono i nomi vecchi).
2. **Componenti base** (`HANDOFF.md` §2): HeroCard, EnvelopeRow, Tile, Row, Chip, Button, Segmented, Keypad, Sheet, Toast, TabBar. A ogni passo confronta con `schermate/00-componenti.png`.
3. **Colore della busta** (§9.1): campo `colore` sulla busta con migrazione dei default, variabili `--busta*` sulle righe, ColorPicker nel pannello della busta in Imposta.
4. **Schermate**, nell'ordine: Home → Nuovo (§9.2, la più cambiata) → Movimenti (§9.3) → Storico (§9.4) → Imposta → Spese fisse → Prestiti → Obiettivi → Com'è andata → Inizia il mese → le altre.
5. **Verifica finale**: confronta ogni schermata con il suo PNG a 390 × 844, prova "Riduci movimento", controlla che nessun importo vada a capo e che i testi siano quelli di `testi/it.ts`.

## Regole da non rompere

- **Testi**: quelli di `testi/it.ts`. L'unico testo nuovo proposto è segnato in `HANDOFF.md` §6.
- **Arancione** solo per "sopra la stima". **Lime** solo sopra il viola.
- **Importi**: `€ 12,40`, `− € 8` (meno tipografico e spazio non separabile), cifre tabellari, mai a capo, centesimi piccoli nell'importo grande.
- **Un solo rientro**: 20 px per le card, 24 per i titoli di sezione.
- Aree di tocco ≥ 44 px, testo ≥ 4,5:1, il colore non porta mai l'informazione da solo.
- Le misure nei mockup sono a 390 px di larghezza; l'app deve funzionare anche a 375.

## Canvas di riferimento

Le schermate interattive (tastierino, filtri, menu del tipo, scelta del colore, prestiti) si possono provare nel canvas di design: https://claude.ai/artifact/Cn6u1whzhH8oSCFmSok1tx
