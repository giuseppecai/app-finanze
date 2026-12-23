# Design

**Riferimento attuale: [`redesign-viva/`](redesign-viva/)** (dicembre 2026, in corso): `DECISIONI.md` con le scelte e le tappe, `ISTRUZIONI.md`, `SCHERMATE.md`, `immagini/`. Il redesign "Viola" ([`redesign-viola/`](redesign-viola/)) vale per le schermate non ancora passate.

Redesign precedente: [`redesign-2026-11/`](redesign-2026-11/)** (Claude Design, novembre 2026). Apri `redesign-2026-11/index.html` nel browser per la galleria delle schermate e `componenti.html` per gli stati; `NOTE.md` spiega le scelte, i cambi di struttura e le interazioni. I token sono in `src/styles/tokens.css`.

`claude-design/` è il pacchetto (brief, screenshot dell'app di prima) dato a Claude Design per il redesign.

---

## Mockup originali (storici)


Le 9 schermate disegnate sul canvas di design, come riferimento visivo e di struttura.

**Per vederle interattive** (tasti, filtri, pannelli funzionano in modalità Play):
https://claude.ai/artifact/Q2Lt5Lew2HrzLWQsUsLWAw

I file `.dc.html` in `mockups/` sono il sorgente di quelle schermate. **Non si aprono da soli nel browser**: usano un runtime del canvas (`support.js`) che qui non c'è. Leggili come riferimento di markup e stile:

- la struttura è HTML normale con stili inline (colori, dimensioni, spaziature sono quelli da usare);
- `{{nome}}` è un valore calcolato nello script in fondo al file (`renderVals()`), `<sc-for>` è una lista, `<sc-if>` una condizione;
- i dati negli script sono **dati di esempio**, non logica da copiare: la logica vera è in `docs/02-regole-e-calcoli.md`.

| File | Schermata |
|---|---|
| `Main.dc.html` | Home (con pannello Confronta) |
| `NuovaSpesa.dc.html` | Inserimento rapido (Spesa / Rimborso / Prestito) |
| `Movimenti.dc.html` | Movimenti |
| `Storico.dc.html` | Storico |
| `ChiusuraMese.dc.html` | Chiusura del mese |
| `InizioMese.dc.html` | Inizio del mese |
| `ModificaBuste.dc.html` | Imposta / Modifica buste |
| `Prestiti.dc.html` | Prestiti |
| `Abbonamenti.dc.html` | Abbonamenti |

Differenze note tra mockup e regole (vincono le regole):
- Il pannello Confronta del mockup non include la **riserva delle carte** (R5).
- In Imposta mancano la sezione **Dati** (riserva, saldi salvadanai, backup) e l'onboarding.
- La tab "Imposta" nei mockup apre direttamente Modifica buste: va bene così.
- I mockup usano l'accento **verde** (`#0E6B5C`): l'app usa il **viola** di `docs/05-design-system.md` (`#6B3FA0` e tonalità collegate). Ovunque nei mockup c'è il verde, va letto come il token corrispondente.
