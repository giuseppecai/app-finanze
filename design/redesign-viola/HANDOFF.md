# Handoff · Redesign "Viola" dell'App Finanze

Specifiche per implementare il nuovo look nella PWA (Vite + React, CSS semplice con variabili, icone Lucide, nessuna libreria UI). **Struttura, testi e flussi restano quelli di oggi**: cambia il linguaggio visivo, più quattro novità funzionali (sezione 9).

Le misure sono in px CSS a 390 × 844 (iPhone). Ogni valore ha il suo token in `tokens.css`: nel codice usa il token, non il numero.

---

## 1 · Fondamenta

### Colori principali
| Token | Valore | Uso |
|---|---|---|
| `--bg` | #F5F2FC | sfondo di tutte le schermate |
| `--surface` | #FFFFFF | card, righe, tasti chiari |
| `--surface-ink` | #5B32D6 | **card principale** (viola acceso, non più scura) |
| `--surface-ink-2` | #4A27BE | riquadri dentro la card principale |
| `--surface-toast` | #1C1433 | toast, pillola del tipo in Nuovo, filtro "Tutte" attivo |
| `--accent` / `--accent-press` | #5B32D6 / #4424A8 | azioni, pulsante primario, scheda attiva |
| `--accent-soft` / `--accent-text` | #E9E2FB / #4A2BB8 | selezione, chip, segmented, stepper |
| `--spark` | #C9F26B | **solo sopra il viola**: barra della card principale, curva dello Storico, check e "Annulla" del toast |
| `--text` / `--text-muted` / `--text-faint` | #1C1433 / #5E5677 / #6F6888 | testo, etichette, segnaposto |
| `--line` / `--line-soft` / `--track` | #DCD3F3 / #EFEAF9 / #E6E0F5 | bordi, filetti, binario delle barre |
| `--state-over` / `-text` / `-soft` | #E0571F / #A3360B / #FFF1EB | **solo** "sopra la stima" |
| `--state-low` / `-text` / `-soft` | #C27A00 / #875400 / #FFF1D2 | "da registrare", D'impulso, consigli |
| `--money-in` / `-bar` / `-soft` | #1C7A4D / #2F9461 / #E4F4EA | entrate, obiettivi, risparmio |
| `--type-inevitabili` / `-rate` / `-abbonamenti` | #2E62C9 / #C27A00 / #A57BEA | tipi di spesa fissa |
| `--pal-*` (10 colori × 3) | vedi `tokens.css` | **colore della busta** (sezione 9.1) |

### Tipografia
Due font self-hosted, entrambi SIL OFL, in `fonts/` (con `fonts.css` già pronto). **Geist si toglie.**

| Ruolo | Font | Misura / peso | Note |
|---|---|---|---|
| Importo grande (card principale) | Space Grotesk | 48–52 / 700, `letter-spacing: -0.035em` | centesimi al 55%, `font-variant-numeric: tabular-nums` |
| Importo del tastierino | Space Grotesk | 72 / 700, `-0.045em` | "€" 40/600 `--text-faint`, centesimi al 50% |
| Titolo di schermata | Space Grotesk | 32 / 700, `-0.03em`, line-height 1.05 | 28 nei pannelli e nel titolo di Com'è andata |
| Titolo di sezione | Space Grotesk | 19 / 600 | rientro di 4 px rispetto alle card |
| Importo di riga | Space Grotesk | 16 / 700 | mai a capo (`white-space: nowrap`) |
| Testo di riga | Inter | 15 / 600 | una riga sola, con i puntini se troppo lungo |
| Sottotitolo, etichetta | Inter | 12–13 / 500–600 | `--text-muted` |
| Tasti | Space Grotesk | 28 / 500 | |

Formato degli importi: `€ 12,40`, `− € 8` (meno tipografico U+2212 e spazio non separabile dopo €), `+ € 1,12`. Interi senza ",00" nelle righe di sintesi; in Movimenti sempre con i centesimi.

### Spazi, raggi, ombre
- **Rientro unico**: 20 px dai bordi per card e contenuti, 24 px per i titoli di sezione. Spazio tra i blocchi: 14 px (12 in Nuovo, 8 nei gruppi di Imposta).
- Raggi: card principale 28, card 22, righe e campi 16, pulsanti 18, tasti 18, pannelli 30 (solo in alto), chip 999.
- Ombre: solo ＋ (`--shadow-fab`), pannelli (`--shadow-sheet`), toast (`--shadow-float`), elemento scelto del segmented (`--shadow-seg`). Le card non hanno ombra.

---

## 2 · Componenti

| Componente | Specifiche | Stati |
|---|---|---|
| **HeroCard** (card principale) | `--surface-ink`, r28, padding 20, gap 14. Due cerchi decorativi `#6A44E3` (180 px in alto a destra, 70 px al 55%). Etichetta 13 `--text-on-ink-muted`; importo grande; barra 10 px su `--track-on-ink` con riempimento `--spark` e tacca bianca; riga di stato con pallino 8 px; filetto `rgba(255,255,255,.18)` sopra la riga finale | — |
| **EnvelopeRow** (riga busta) | Tile 40 r12 nella tinta della busta, con il simbolo nel testo della busta. Nome 15/600 a sinistra; `€ 62` 16/700 + ` di € 100` 12 muted a destra. Barra 8 px: riempimento = speso/stima nel colore pieno della busta; tacca 2 × 14 px `--state-notch` alla posizione giorno/giorni del mese | **sopra la stima**: tile, importo e barra (100%) arancioni + riga "+ € 8 sopra la stima" 12/600 `--state-over-text`; il nome resta nero |
| **Tile** | 40 × 40 (36 negli elenchi densi, 52–56 nei pannelli), raggio 12, simbolo Lucide 20 px tratto 2 | colori della busta, o `--accent-soft`/`--accent-text` per Pocket e voci di sistema |
| **DateTile** | 40 × 40 r12, giorno 15/700 Space Grotesk + mese 10/600 maiuscolo. In Spese fisse ha la tinta del tipo | — |
| **Row** (riga generica) | altezza min 64, padding verticale 8, gap 12, filetto `--line-soft` tra le righe della stessa card; chevron 18 `--text-faint` | premuto: `--surface-press` |
| **Chip** | 28 px, padding 0 10, 12/600, icona 14 | accent, green (`in pari`, `scalato`), amber (`da registrare`), neutral (`tra 5 giorni`, `in pausa`) |
| **SmallChip** (stato di riga) | 22 px, 11/600 | come Chip |
| **Button** | altezza 56 (44–48 i secondari in riga), r18, 16/600 | primario `--accent`; premuto `--accent-press` + `scale(.98)`; disattivato `--track` con testo #8C84A3; secondario bianco con bordo `--line`, premuto `--surface-press`; ghost testo muted; soft `--accent-soft` |
| **Segmented** | contenitore `--accent-soft` r18 padding 4; opzioni 44 (36 piccole) | scelta: bianco, testo `--text` 600, `--shadow-seg`; altre: testo `--accent-text` 500 |
| **MiniSwitch** (Busta / Pocket, Presto io / Mi presta) | Segmented piccolo da 32 px sulla riga del titolo, a destra, larghezza automatica | come Segmented |
| **Toggle** | 52 × 32, pallino 26 | acceso `--accent`, spento `--track` |
| **Stepper** | − e + 44 px tondi con bordo `--line` (52 nel pannello della busta, fondo `--accent-soft`); valore 16/700 al centro | — |
| **AmountField** | 52 px r16, bordo 1 `--line`, "€" muted + valore Space Grotesk 17/600 | attivo: bordo 2 `--accent`; vuoto: valore `--text-faint` |
| **Radio** (Che tipo è?) | 60 px r16, cerchio 22, pallino 10 e quadratino del colore del tipo | scelto: bordo 2 `--accent`, fondo #F3EEFF |
| **Keypad** | griglia 3 × 4, gap 4, tasti 56 px **senza fondo** (premuto `--surface-press`), "," e ⌫ (Lucide `delete`) | — |
| **Sheet** (pannello dal basso) | bianco, r30 in alto, padding 10/20/34, maniglia 40 × 5 `--line`, velo `--scrim`. Intestazione: tile facoltativo + titolo 24/700 + sottotitolo 13 + X 44 px tonda su `--bg` | — |
| **Toast** | `--surface-toast`, r18, min 56, check `--spark`, "Annulla" `--spark` sottolineato; 100 px dal fondo | 8 s o fino all'azione successiva |
| **TabBar** | 84 px, bianco al 96% con filetto in alto, 4 schede (icona 22 + etichetta 11) e **＋ centrale**: quadrato 58 r20 `--accent`, rialzato di 26 px, anello 5 px del colore dello sfondo | scheda attiva `--accent` 600 |
| **TipCard** (consiglio) | card bianca, tile lampadina ambra, titolo 15/600, testo 13 muted, pulsanti 44 | — |
| **InfoBox** | `--surface-sunk` r18, icona `info` muted, 13 | — |

### Componenti nuovi
| Componente | Dove | Specifiche |
|---|---|---|
| **TypeMenuPill** | Nuovo | pillola 44 `--surface-toast` "Spesa ▾"; menu bianco 180 px r18 con 3 voci da 44 (scelta: `--accent-soft`/`--accent-text` 700). `role="menu"` / `menuitem` |
| **EnvelopeChip** | Nuovo | 56 px r28, anello 38 px `conic-gradient(colore speso%, track)` con l'iniziale su un cerchio bianco da 28, nome 14/700 + "restano € X" 12. Scelta: fondo nel colore pieno della busta e testo bianco. La fila scorre orizzontalmente fino ai bordi (margine −20) |
| **EffectPill** | Nuovo | 32 px r16 14/600, fondo nella tinta della busta; arancione (`--state-over-soft` / `-text`) se sfori |
| **CalendarHeat** | Movimenti | griglia 7 × 5, celle 36 r10 gap 6, da lunedì. Intensità dello speso del giorno in 4 livelli (#E9E2FB, #C9B8F5, #9C80EC, #5B32D6; testo bianco sugli ultimi due); 0 = bianco con bordo `--line-soft`; giorni futuri tratteggiati; oggi con doppio anello (2 px `--bg` + 2 px `--text`). Con un filtro attivo: tinta e colore pieno della busta |
| **SplitBar** | Movimenti, Storico | barra 12–14 px a segmenti `flex: speso` nei colori delle buste, gap 3. In Movimenti ogni segmento è un pulsante che filtra; i segmenti non scelti vanno al 25% |
| **StatTile** | Movimenti (3 in fila), Storico (griglia 2 × 2) | bianco r18–20, padding 12–14, etichetta 11–12 con icona colorata, valore 17–22/700, nota 11–12 |
| **MonthStrip** | Storico | 6 colonne su `--accent-soft` r22; barra 22 × (speso/max × 64), linea tratteggiata della stima, valore solo per il mese sforato e quello in corso; mese scelto su bianco con `--shadow-seg` e barra a righe (in corso) |
| **PaceChart** | Storico | curva a gradini `--spark` 2,5 px + area al 20%, diagonale tratteggiata bianca al 55% (ritmo della stima), segmento tratteggiato tra il punto di oggi e il ritmo, etichetta lime "€ X sotto il ritmo" |
| **BulletRow** | Storico | binario lungo stima/200 (stessa scala per tutte) nella tinta della busta, riempimento = speso nel colore pieno, eccedenza arancione, tacca della stima |
| **ColorPicker** | Pannello della busta | griglia 5 × 2 di cerchi da 48 (gap riga 14). Scelto: anello (3 px bianco + 2 px colore) e spunta bianca. Nome del colore a destra del titolo "Colore". Anteprima di una EnvelopeRow sotto. `role="group"`, `aria-pressed` su ogni cerchio |

---

## 3 · Schermate

Le immagini sono in `schermate/`, i sorgenti in `mockup/`. Le pagine lunghe sono disegnate intere; nell'app la tab bar resta fissa in basso.

| # | File | Cosa cambia rispetto a oggi |
|---|---|---|
| 01 | `01-home-intera` | card principale viola con la barra lime e la tacca; righe delle buste nei colori della busta; righe Pocket con il sottotitolo su due righe ("Su Revolut € 1.240" verde, poi "novembre: …") |
| 31 | `31-home-dopo-salvataggio` | toast scuro con il check lime |
| 03–05 | `03-05-pannello-pocket` | Metti / Prendi / Correggi in un Segmented; motivi come chip da 40 px; elenco "Questo mese" con Annulla |
| 06 | `06-nuovo-spesa` | **nuova struttura**: vedi sezione 9.2 |
| 06b | `06b-nuovo-menu-tipo` | menu del tipo aperto |
| 07–11 | `07…11-nuovo-*` | Rimborso in busta / in Pocket, Presto io, Mi presta, appena aperto |
| 12 | `12-movimenti` | calendario, SplitBar con filtri, 3 StatTile, giorni con mini barra, quadratini con l'iniziale della busta nel suo colore, etichetta "impulso", icona `repeat` sugli automatici |
| 14 | `14-storico` | MonthStrip, PaceChart, griglia 2 × 2, BulletRow, stipendio con la linea della % di risparmio |
| 15 | `15-imposta` | gruppi in stile iOS; tile delle buste nei loro colori |
| 16 | `16-imposta-pannello-busta` | stepper del tetto + **ColorPicker** + anteprima; il pulsante diventa "Salva" |
| 17–18 | `17/18-spese-fisse-*` | card chiara della Pocket (invariata nello spirito), tile e DateTile colorati per tipo |
| 19 | `19-pannello-abbonamento` | radio con il quadratino del colore del tipo |
| 21–22 | `21/22-prestiti*` | card principale viola "Da riavere"; la card aperta ha il bordo `--accent` |
| 23–25 | `23/24/25-obiettivi*` | verde per obiettivi e risparmio |
| 26 | `26-com-e-andata` | barre divergenti (arancione sopra, verde sotto) |
| 27 | `27-inizia-il-mese` | stepper senza tile; "Vanno in Risparmi" nella card viola; giroconti da spuntare con "Giroconti fatti: N di M" |
| 28–30 | come funziona, backup, benvenuto | solo nuovo stile |
| — | `00-componenti` | tutti i componenti e gli stati |

---

## 4 · Stati e interazioni

| Elemento | Stato | Comportamento |
|---|---|---|
| Pulsante primario | premuto | `--accent-press`, `scale(.98)` in `--t-press` |
| Pulsante primario | disattivato | `--track`, testo #8C84A3, niente tocco |
| Righe e tasti | premuto | `--surface-press` |
| Salva in Nuovo | importo 0 | disattivato, "Scrivi un importo" |
| Salva in Nuovo | importo > 0 | colore pieno della busta (viola per i prestiti), testo da `testi/it.ts` |
| EnvelopeChip | tocco | diventa la busta scelta; pillola dell'effetto, cursore e Salva prendono il suo colore |
| TypeMenuPill | tocco | apre il menu; scegliere un tipo lo chiude e azzera la scelta della busta/persona |
| Filtri di Movimenti | tocco su un chip o su un segmento | filtra calendario ed elenco, compare "‹Busta›: speso € X di € Y · resta € Z" (arancione se sforata) e "Togli il filtro"; ritoccare lo stesso filtro lo toglie |
| Card di Prestiti | tocco sul nome | si apre sul posto con il bordo `--accent`; ne resta aperta una sola |
| ColorPicker | tocco su un cerchio | aggiorna subito tile e anteprima; si salva con Salva |

---

## 5 · Movimento

| Elemento | Quando | Animazione | Durata | Easing |
|---|---|---|---|---|
| Pannello | apertura / chiusura | sale / scende; si chiude trascinando giù | `--t-base` 220 ms | `--ease-out` / `--ease-in` |
| Schermate a tutto schermo | apertura | salgono dalle schede | 220 ms | `--ease-out` |
| Numeri e barre | dopo un salvataggio | scorrono al nuovo valore | 220 ms | `--ease-out` |
| Menu del tipo | apertura | dissolvenza + `translateY(-4px)` → 0 | `--t-fast` 150 ms | `--ease-out` |
| Chip scelta / cerchio del colore | tocco | transizione di colore e anello | 150 ms | `--ease-out` |

Con "Riduci movimento" tutte le durate valgono 0 (già nei token).

---

## 6 · Casi limite

- **Nomi lunghi** ("Nintendo Switch Online", "Regali & Imprevisti"): una riga con i puntini. Nella fila di Nuovo la chip si allarga e la fila scorre.
- **Importi grandi** (€ 6.834, € 1.252,50): mai a capo, cifre tabellari. L'importo del tastierino si ferma a 5 cifre intere (come oggi).
- **Busta sforata**: arancione solo su quella busta, sempre con la parola ("sopra la stima", "sfori di", "oltre di").
- **Filtro di Movimenti senza movimenti**: il calendario resta, l’elenco mostra "Nessun movimento in ‹Busta› questo mese" (stile `note`; testo proposto, da aggiungere a `testi/it.ts`).
- **Prestiti vuoti**: "Nessuno ti deve niente. Tutto in pari." al posto delle card.
- **Nessun obiettivo**: riga tratteggiata verde "Metti da parte per qualcosa".
- **Mese senza dati precedenti** (Storico): "—" nei riquadri e mesi senza barra nella striscia.
- **Più di 10 buste**: i colori si ripetono; una busta nuova prende il primo colore libero.

---

## 7 · Accessibilità

- Contrasti verificati: testo ≥ 4,5:1 ovunque (`--text-faint` su `--bg` 4,7:1); colore pieno delle buste ≥ 3:1 sul bianco; testo sulla tinta ≥ 4,5:1.
- Aree di tocco ≥ 44 px (cerchi colore 48, chip 56, tasti 56).
- `aria-label`: X ("Chiudi"), ⌫ ("Cancella"), − / + dello stepper ("Meno 5 euro" / "Più 5 euro"), cerchi del colore (nome del colore), ＋ ("Nuovo movimento"), segmenti della SplitBar ("Filtra ‹Busta›").
- `role="menu"` per il tipo, `role="switch"` per i toggle, `role="radiogroup"` per Che tipo è?, `aria-expanded` sulle card di Prestiti, `aria-pressed` sui filtri e sui cerchi del colore, `role="status"` sul toast.
- Grafici SVG con `role="img"` e `aria-label` che dice il dato ("Speso € 448,50 al giorno 24; il ritmo della stima sarebbe € 541,94").
- Il colore non porta mai l'informazione da solo: simbolo o iniziale, nome e parole restano sempre.

---

## 8 · Dati

I mockup usano i dati demo (novembre, giorno 24 di 31). Due valori sono **stimati**, da collegare ai dati veri: le altezze delle barre di giugno, agosto, settembre e ottobre nella MonthStrip.

---

## 9 · Novità funzionali

### 9.1 Colore della busta
- Nuovo campo sulla busta: `colore` (uno dei 10 nomi della tavolozza: Viola, Lilla, Blu, Azzurro, Verde acqua, Salvia, Rosa, Prugna, Ocra, Grafite). Default: Vita Viola, Rate Lilla, Casa Blu, Trasporti Verde acqua, Spesa Rosa, Shopping Ocra; una busta nuova prende il primo colore libero. Migrazione: assegna i default per nome, poi Viola.
- Ogni componente che mostra una busta imposta sulla radice `--busta`, `--busta-soft` e `--busta-text` da `--pal-<colore>` e usa solo quelle tre variabili.
- Si sceglie nel pannello della busta in Imposta (16).

### 9.2 Nuovo (＋), versione "Calcolatrice"
Dall'alto: X · TypeMenuPill · "Oggi"; importo; EffectPill; titolo della sezione (con MiniSwitch per Rimborso e Prestito); fila di EnvelopeChip (Pocket o persone + "+ Persona"); riga Nota + D'impulso (solo Spesa; acceso = ambra); Keypad; Salva. Testi da `testi/it.ts` come oggi. Le buste nella fila sono ordinate per uso (R12).

### 9.3 Movimenti
CalendarHeat + SplitBar/filtri + StatTile (al giorno, d'impulso, automatici). Il filtro arriva anche dalla Home (`/movimenti?busta=id`).

### 9.4 Storico
MonthStrip al posto del selettore e del grafico "Ultimi 6 mesi"; PaceChart con il ritmo della stima (stima × giorno / giorni del mese); griglia 2 × 2; BulletRow; la % di risparmio diventa una linea dentro "Tutto lo stipendio".
