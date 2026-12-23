# 02 · Regole e calcoli

Questo è il documento di riferimento per la logica. **Ogni esempio numerico deve diventare un test Vitest** in `src/domain/__tests__/`. Se un mockup contraddice queste regole, vincono le regole.

---

# Buste come stime (dicembre 2026) · vale prima di tutto il resto

L'app non è più un secondo conto da far tornare al centesimo con Revolut: è il **quaderno delle spese con una stima per busta**. Revolut resta la banca. Dove le regole più sotto dicono altro, **vincono R29–R31**. Regole superate: R3 "Puoi ancora spendere" e residuo come soldi veri, R5 Confronta e riserva delle carte, R6 scelte sull'avanzo, R7 passi e lista dei giroconti da spuntare (resta il calcolo dei giroconti), R20 "Oggi puoi spendere", R21 "Prima metti da parte", R26 Assegna, R28 Copri da Risparmi; R4 per i prestiti e R27 per il legame con i Risparmi cambiano come scritto sotto. Restano com'erano: R1, R2, R8–R17 (Spese fisse con la loro Pocket, quote e accantonamenti), R19, R22–R25. I dati vecchi restano nel database e nel backup: semplicemente l'interfaccia non li usa più.

## R29 · Buste come stime

- **Stima** di una busta nel mese = `allocations[busta]` (il tetto scelto a "Inizia il mese"). Riporti, assegnati e coperti dei mesi vecchi non contano più.
- **Speso** = Σ spese − Σ rimborsi della busta nel periodo (come prima).
- **Scostamento** = speso − stima: positivo = **sopra la stima**, negativo = sotto. Ogni busta è indipendente: lo sforamento di una non tocca le altre.
- *(superato in Home da R36)* In Home una riga per busta: "€ speso **di** € stima" e, sopra la stima, "+ € scostamento" in arancione accanto alla barra (nella stessa riga), barra che **si riempie** con lo speso (larghezza `min(1, speso / stima)`; arancione `--state-over` se speso > stima). Nessuna tacca del giorno sulle barre: sembrava un limite di spesa. Il giorno si legge in alto, "Giorno N di M", con `N = diffDays(calendarStart, oggi) + 1` e `M = diffDays(calendarStart, calendarEnd) + 1`.
- *(superato in Home da R36, dicembre 2026)* In cima alla Home, al posto di "Puoi ancora spendere": **"Speso questo mese € Σ speso"** accanto a "stima € Σ stime" e, se ci sono buste sopra la stima, "Sopra la stima in N buste: nomi" (dalla più sopra).
- **Centesimi** come sempre (R1): gli importi si mostrano con i centesimi quando ci sono, ovunque.

**Com'è andata** (prende il posto della Chiusura): per ogni busta stima, speso e scostamento, ordinate dallo scostamento più alto al più basso. Riepilogo: "+ € Σ scostamenti rispetto alla stima" (o "− €" se sotto), "sopra in N buste (+ € Σ positivi), sotto in M (− € Σ negativi)". **Dove potevi spendere meno**: per ogni busta sopra la stima, dalla più sopra, le sue **2 spese più grandi** (a parità la più recente). Se nel mese hai preso soldi dai Risparmi per il Budget del mese (R30), "presi dai Risparmi € X". Il titolo dice lo scostamento totale; la card mostra lo speso e la percentuale della stima. Restano il proposito (R24) e i suggerimenti sul tetto (R6/R25). Nessuna scelta sull'avanzo: i soldi rimasti nel Budget del mese su Revolut li gestisci tu (con **Metti** in una Pocket se li sposti).

Esempio (dicembre di Giuseppe all'8 dicembre, giorno 12 di 30): stime Trasporti 80, Vita 200, Spesa 40, Shopping 90, Casa 30, Regali 60 = **500**; speso 62, 158,89, 43,51, 109,96, 14,41, 167,58 = **556,35** → in Home "Speso € 556,35 · stima € 500", "Sopra la stima in 3 buste: Regali, Shopping, Spesa". Com'è andata: Regali **+ 107,58**, Shopping **+ 19,96**, Spesa **+ 3,51**, Casa − 15,59, Trasporti − 18, Vita − 41,11; totale **+ 56,35**, sopra in 3 (+ 131,05), sotto in 3 (− 74,70). Dove potevi spendere meno: Regali 121,97 e 30,81; Shopping 44,99 e 30; Spesa 21,82 e 20.

**Inizia il mese** (una schermata): stipendio S (obbligatorio), Spese fisse del mese F = giroconto Pocket Spese fisse (R13/R16) + pagamenti (affitto) + abbonamenti da altri conti (R17), stime per busta (stepper, partono da quelle del mese prima; sotto ognuna "a ‹mese prima›: speso € X"), quote delle Pocket con quota (Viaggi…). `Risparmi = S − F − Σ stime − Σ quote Pocket`; se < 0, arancione "Le stime superano lo stipendio di € X". Sotto, i giroconti da fare su Revolut (stesso calcolo di R7/R17) **da spuntare**: l'app non li esegue; se ne mancano avvisa e lascia iniziare. Una spunta vale per quell'importo: se cambia, il giroconto torna da fare. Quello che scrivi qui e le risposte di Com'è andata restano in una **bozza** sul telefono (`localStorage`, fuori da database e backup, legata al mese da iniziare), cancellata quando il mese inizia. Poi il pulsante "Inizia ‹mese›": chiude il mese aperto (fotografa gli avanzi per lo Storico, nessun giroconto di chiusura, `closingSavings = 0`), crea il nuovo con le stime come `allocations`, e aggiorna le Pocket con un movimento "Messo a inizio mese" (R30). Esempio: S 1.753,31, F 963,76 (Spese fisse 381,76 + affitto 582), stime 540, Viaggi 50 → Risparmi **199,55**.

## R36 · Liberi da spendere e quanto al giorno (Home)

Sostituisce, solo in Home, "Speso questo mese" di R29. Le stime e lo scostamento di R29 non cambiano.

- **Liberi** = Σ stime − Σ speso − quanto resta nelle buste **impegnate** (`kind = committed`, es. Rate; mai sotto zero: se un'impegnata sfora, sono soldi veri usciti). Casa è una busta normale. Il livello dell'acqua è liberi / Σ stime delle buste da spendere, tra 0 e 1.
- **Al giorno** = `floor(max(0, liberi) / giorni)` in euro interi; i giorni vanno da oggi alla fine del mese, oggi compreso. L'ultimo giorno (e dopo): "Puoi spendere ancora € X".
- **Se continui così**: ritmo = speso delle buste da spendere nei giorni **già finiti** / giorni finiti; fine mese = `liberi − ritmo × giorni`. Sotto zero dice il giorno in cui finiscono: oggi + `floor(liberi / ritmo)`. Niente previsione con meno di 3 giorni finiti o a mese scaduto.
- **Etichetta**: "Finiti" se liberi ≤ 0, "Rallenta" se la previsione è negativa, altrimenti "In linea". **Seconda frase** del titolo: "Piano con ‹busta più sforata›", poi "Rallenta un po'", poi "Stai andando bene".
- **Copri da ‹busta›**: se la busta da spendere con più margine basta da sola, sposta lo sforamento da una stima all'altra **solo in questo mese** (`Period.allocations`). Il totale, i tetti di Imposta e Revolut non cambiano; "Annulla" rimette com'era. Com'è andata e lo Storico usano le stime spostate. Salvare Imposta lascia ferme le stime che non hai toccato.

Esempio (demo, 19 novembre): stime 700, speso 448,50, Rate da scalare 20,50 → liberi **€ 231**, 8 giorni → **€ 28 al giorno**. Nei 23 giorni finiti 313 → a fine mese circa **€ 122**. Spesa sfora di 8, Shopping ha 75 → "Copri da Shopping": Spesa 58, Shopping 112, liberi sempre 231. Con 500 di stime e 556,35 spesi: liberi − 56,35, **€ 0 al giorno**, "Finiti".

## R37 · Scrivi una spesa (Home)

"aperitivo 12,50" + Invio = spesa di oggi, con il messaggio e "Annulla".

- **Importo**: la parola con €; altrimenti l'ultima parola, poi la prima, poi l'ultimo numero. Solo numeri scritti per intero: "affitto 1.200" = € 1.200, "7up 2,50" = € 2,50, "12 pizza 4 formaggi" = € 12.
- **Busta proposta**: quella dell'ultima spesa con la stessa nota; poi con le stesse parole **intere** ("treno" ↔ "Treno Roma", ma "campane" non è "pane"); poi la busta con quel nome. Altrimenti la scegli tu. Senza importo o busta non salva e dice cosa manca.

## R30 · Pocket: Metti, Prendi, Correggi

Le Pocket (Risparmi, Viaggi…, e Spese fisse) restano con il loro saldo, ma **il saldo lo decide Revolut**: non c'è più un Confronta. Ogni Pocket ha tre azioni, e ognuna scrive un **movimento della Pocket** (`PotEvent`: data, importo con segno, tipo, nota):
- **Metti** + X (es. l'avanzo di fine mese);
- **Prendi** − X, con motivo proposto **"per il Budget del mese"** (gli altri: "per una spesa", nota libera). **Non si prende più di quello che c'è**: la Pocket non va sotto zero ("Qui ci sono solo € 180.");
- **Correggi**: si scrive il saldo di Revolut; l'evento vale `nuovo − vecchio`. Nessuna differenza da spiegare.
- **Inizia il mese** scrive "Messo a inizio mese" per Risparmi (anche negativo), per ogni Pocket con quota e per Spese fisse.

Le spese fisse continuano a muovere il saldo della Pocket Spese fisse da sole (R13–R16), senza movimenti della Pocket.

La pagina **Pocket** mostra il saldo di Revolut di ognuna e, per quella scelta, quanto è entrato e uscito nel mese aperto (somma dei movimenti per segno, correzioni escluse: "dicembre: + € 200 − € 100"). Tocco → pannello con Metti / Prendi / Correggi e i movimenti del mese; dopo ogni azione un messaggio dice cosa spostare su Revolut, con Annulla. Se lo speso del mese supera la somma delle stime, sotto il riepilogo in Home compare "Speso € X oltre la stima · Prendi dai Risparmi" che apre Prendi su Risparmi con importo proposto = sforamento all'euro per eccesso (modificabile).

Esempio: Risparmi 2.242,79 → Prendi 100 "per il Budget del mese" → **2.142,79**; dicembre "+ € 200 − € 100" (con i 199,55 di inizio mese); Com'è andata "presi dai Risparmi € 100".

## R31 · Prestiti e obiettivi, senza toccare i Risparmi

- **Prestiti** (R4, R9): sono un promemoria di chi ti deve quanto. Prestare, ricevere un prestito o una restituzione **non cambia nessuna Pocket** e nessuna busta. FIFO e saldi per persona restano come R9.
- **Risparmi con i prestiti**: il saldo di Risparmi nell'app è quello di **Revolut** (Correggi lo riscrive, R30). Il **totale con i prestiti** è `Revolut + prestiti da riavere` (R9, solo quelli che ti devono; i debiti non contano): quanto avresti se tutti ti restituissero i soldi. Con la grafica Viva il **numero grande** è quello di Revolut, uguale in Home e nella pagina Pocket; il totale con i prestiti sta sotto, nella pagina Pocket (**"€ X con i prestiti da riavere"**), solo se ci sono prestiti aperti. I soldi presi dai Risparmi (Prendi, R30) non si riaggiungono: sono spesi, e si vedono nei movimenti del mese ("dicembre: − € 200"). Quando un prestito ti torna e lo rimetti in Risparmi, correggi con il nuovo saldo di Revolut: il saldo sale, i prestiti scendono, il totale con i prestiti resta uguale. Dopo una restituzione registrata in Prestiti l'app mostra il promemoria **"Rimetti in Risparmi"** con **Metti in Risparmi** (un Metti di quell'importo su Risparmi, nota "Restituito da ‹persona›", annullabile) e **Non ora**. Non si sposta niente da solo: si tocca quando i soldi sono davvero su Revolut. Solo per i prestiti fatti da te, non per i debiti pagati. Esempio: su Revolut 1.975,21, prestiti da riavere 594,03 → grande **€ 1.975,21**, sotto **"€ 2.569,24 con i prestiti da riavere"**.
- **Obiettivi**: vedi R34 (Pocket a parte).

## R32 · Spese fisse per tipo

Ogni spesa fissa ha un **tipo**: **Inevitabile** (casa, bollette, trasporti, telefono: non puoi farne a meno), **Rata** (un acquisto pagato a pezzi, prima o poi finisce) o **Abbonamento** (lo disdici quando vuoi).
- Bollette (R13) e pagamenti come l'affitto sono sempre **Inevitabili**.
- Gli abbonamenti (R8) hanno `Recurring.kind`; se manca, il tipo si **indovina dal nome** (in minuscolo, senza accenti): contiene "rata", "rate ", "finanziament" o "fire emblem" → Rata; contiene "mobile", "telefon", "sim", "metro", "atac", "treno", "bus", "assicuraz", "luce", "gas", "acqua", "internet", "wifi", "fibra", "affitto", "condominio" → Inevitabile; altrimenti Abbonamento. Nel pannello della voce "Che tipo è?" lo cambia con un tocco.
- Una **Rata** può avere l'**ultima rata** (`Recurring.lastDue`, mese di calendario 'YYYY-MM' dell'ultimo addebito). Dopo quel mese non ci sono più addebiti né quote (R8, R16). **Rate mancanti** = addebiti con data ≥ oggi fino all'ultima rata compresa; "quanto manca" = rate mancanti × importo.

Totali per tipo: `al mese` = costo di un mese normale (importo × 12 / frequenza / 12; bollette con la tua quota prevista; pagamenti; una rata finita conta 0); `in un anno` come R23 (importo × 12 / frequenza), ma per una rata con ultima rata importo × min(12, rate mancanti), cioè quanto pagherai davvero.

La schermata Spese fisse ha **Mese / Anno**:
- **Mese**: quanto esce ancora dalla Pocket Spese fisse e se i soldi bastano ("Bastano" / "Mancano € X"); **Da pagare** con la tua parte di ogni bolletta da registrare (mensili, arretrate R33, periodiche attese ora o prima) e gli addebiti in arrivo, che non hanno spunta perché si scalano da soli; poi i tre gruppi **Inevitabili, Rate, Abbonamenti** con il costo **di un mese normale**, dalla voce più cara. Per i non mensili si leggono anche importo vero, mese e accantonamento; per le rate quante ne mancano.
- **Anno**: gli stessi gruppi con il costo di un anno, la media al mese e la sua parte sullo stipendio del mese aperto.
- **Pausa / Riattiva** sugli abbonamenti direttamente dalla lista, con Annulla. Una voce in pausa resta in fondo al gruppo e non conta; "In pausa risparmi € X" = costo di un anno degli abbonamenti in pausa.

Esempio (spese fisse di Giuseppe): Inevitabili = affitto 582 + luce 22,50 + WiFi 13 + gas 21/2 + acqua 300/12 + auto 18,87 + Fastweb Mobile 9,95 + metro 250/12 = **702,65** al mese; Rate = Rata iPhone 68,24 + Fire Emblem 16 = **84,24**; Abbonamenti = Claude 21,96 + Spotify 8,50 + Disney+ 3,99 + iCloud 0,99 + Prime 49,90/12 + Nintendo 19,99/12 = **41,26**; in tutto **828,16**. Con Fire Emblem fino ad aprile, Rate resta **84,24 al mese** ma in un anno fa 68,24 × 12 + 16 × 5 = **898,88**. All'anno: abbonamenti **495,17**, Claude da solo **263,52**. Fire Emblem con ultima rata aprile 2027, oggi 8 dicembre 2026 (addebito il 16): mancano dicembre, gennaio, febbraio, marzo, aprile = **5 rate · € 80**.

---

## R1 · Soldi e formattazione

- Tutti gli importi sono **interi in centesimi**. `1240` = € 12,40.
- `formatEuro(cents)`:
  - locale `it-IT`, simbolo davanti con spazio: `€ 12,40`, `€ 1.240`;
  - se i centesimi sono zero, niente decimali nelle liste (`€ 57`); con decimali se presenti (`€ 20,50`);
  - opzione `{ decimals: 'always' }` per tastierino, confronto e importi appena digitati (`€ 4,80`, `€ 12,00`);
  - negativi con il segno meno tipografico U+2212 e spazio: `− € 8`.
- Il tastierino funziona **come Revolut**: le cifre sono euro interi, i decimali solo dopo la virgola. `5`,`0`,`0`,`0` → **€ 5.000** (non € 50,00); `1`,`2`,`,`,`5` → **€ 12,50**. Tasti 1–9, virgola, 0, cancella. La virgola si vede appena premuta (`12,`) e vale come intero; virgola per prima → `0,`; una sola virgola, al massimo 2 decimali, al massimo 6 cifre intere (€ 999.999); gli zeri iniziali non si ripetono. Cancella toglie l'ultimo carattere, virgola compresa. Un importo già pronto (modifica, Confronta) si mostra come `12` o `12,40` e il primo tasto lo sostituisce. Il parametro `?importo=` dell'indirizzo resta in centesimi.

## R2 · Periodi (mese da stipendio a stipendio)

Impostazione `periodStartDay` (default **27**, modificabile in "Imposta").

Per una data `d` il periodo "di calendario" è:
- se `giorno(d) >= startDay`: dal `startDay` del mese di `d` al `startDay − 1` del mese successivo;
- altrimenti: dal `startDay` del mese precedente al `startDay − 1` del mese di `d`.

Il periodo prende **il nome e l'id del mese in cui finisce**: id `YYYY-MM`, nome "Novembre".
Se `startDay` supera i giorni del mese, si usa l'ultimo giorno del mese.

Test:
| Data | Periodo | Intervallo |
|---|---|---|
| 2026-11-19 | `2026-11` Novembre | 27 ott 2026 – 26 nov 2026 |
| 2026-11-27 | `2026-12` Dicembre | 27 nov 2026 – 26 dic 2026 |
| 2026-12-27 | `2027-01` Gennaio | 27 dic 2026 – 26 gen 2027 |
| 2026-02-26 | `2026-02` Febbraio | 27 gen 2026 – 26 feb 2026 |

**Periodo reale**: un periodo inizia davvero quando l'utente completa "Inizio del mese" (salva `startedAt`), anche se è un giorno prima del 27. Il **periodo corrente** è l'ultimo iniziato e non chiuso. I movimenti appartengono al periodo corrente al momento dell'inserimento (campo `periodId` salvato sul movimento, non ricalcolato dalla data).

**Stipendio in anticipo**: lo stipendio può arrivare prima del giorno prestabilito. Se "Inizia il mese" si fa prima dell'inizio di calendario del periodo nuovo, il periodo nuovo **comincia oggi** (`calendarStart = startedAt`) e il periodo che si chiude **finisce ieri** (`calendarEnd = oggi − 1`); se però quel giorno hai già scritto dei movimenti nel mese vecchio (prima di iniziare il nuovo), il mese vecchio finisce **oggi** e i due periodi condividono il giorno dello stipendio (ogni movimento resta nel suo `periodId`). Gli addebiti automatici tra oggi e il vecchio 26 **non si considerano pagati** alla chiusura: si generano nel periodo nuovo quando arriva il loro giorno (R8). Il periodo nuovo può quindi avere **due addebiti** dello stesso abbonamento mensile (es. il 20 dic e il 20 gen). Il primo è già nel fondo della Pocket Spese fisse (l'ha messo il mese prima), quindi il giroconto → Spese fisse resta di un importo: `quota = importo × addebiti nel periodo − fondo` (R16). Le uscite e gli abbonamenti pagati da altri conti (R17) si contano sul mese di calendario (27 dic – 26 gen): il pezzo in anticipo l'aveva già lasciato il mese prima. Dal 27 in poi non cambia niente: il periodo parte dal 27.

Esempio: periodo Dicembre (27 nov – 26 dic), stipendio il **18 dic**, Spotify 8,50 il 20 (fondo 8,50 messo a inizio dicembre), rata iPhone 70 il 5 → Dicembre finisce il **17 dic**, Gennaio va dal **18 dic al 26 gen**; Spotify si addebita il 20 dic e il 20 gen, entrambi a Gennaio; giroconto Spese fisse: Spotify **8,50** (17 − 8,50), iPhone **70**.

I dati salvati prima di questa regola si correggono da soli all'aggiornamento (periodo aperto iniziato prima del 27 → parte da `startedAt`; gli addebiti automatici del mese prima con data da `startedAt` in poi passano al periodo aperto).

Se `today()` è oltre la fine di calendario del periodo corrente, oppure è il giorno `startDay − 1` o successivo, la Home mostra il link "Stipendio arrivato? Chiudi il mese →".

## R3 · Residuo di una busta *(superata da R29)*

```
residuo(busta, periodo) = assegnato + riportato − Σ spese + Σ rimborsi
```
dove `assegnato` è il tetto fotografato all'inizio del periodo e `riportato` è l'avanzo portato dal mese prima (solo con l'opzione "Lascia nel Budget del mese", R6).

Esempio di riferimento (periodo Novembre, oggi 19 nov), da usare come fixture:

| Busta | Tipo | Tetto | Speso | Residuo |
|---|---|---|---|---|
| Trasporti | da spendere | 100 | 62 | **38** |
| Vita | da spendere | 200 | 131 | **69** |
| Spesa alimentare | da spendere | 50 | 58 | **− 8** |
| Shopping | da spendere | 120 | 45 | **75** |
| Casa & Servizi | da spendere | 120 | 63 | **57** |
| Rate & Abbonamenti | impegnata | 110 | 89,50 | **20,50** |

- **Puoi ancora spendere** = Σ residui delle buste *da spendere* + `daAssegnare` = 38 + 69 − 8 + 75 + 57 + 0 = **€ 231**. I residui negativi riducono il totale.
- **Rate & Abbonamenti rimasti** = **€ 20,50** (busta `committed`: in Home sta nell'elenco delle buste, ma non conta in "Puoi ancora spendere").

(Casa & Servizi è *da spendere* dalla v4: le bollette hanno la loro Pocket, la busta resta per detersivi e piccole spese di casa.)
- Totale buste = **€ 251,50**.

Barra (dal redesign di novembre 2026): **mostra quanto resta**, `larghezza = max(0, residuo / messo)`, e si svuota spendendo come un serbatoio (Trasporti 38 su 100 → 38%). Vale anche per le impegnate e per Bollette in Home. Colore:
- residuo < 0 → **barra tutta arancione** `--state-over`, testo importo arancione, etichetta "oltre il tetto";
- residuo esattamente 0 (con qualcosa messo) → barra vuota, nome e importo grigi: la busta è svuotata (vale anche per le impegnate);
- residuo / tetto < 20% → ambra `--warning`;
- busta impegnata → grigio `--committed`;
- altrimenti → viola profondo `--state-ok`.

## R4 · Tipi di movimento

| Tipo | Effetto sulle buste | Effetto sui salvadanai (app) | Note |
|---|---|---|---|
| `expense` (spesa) | − importo sulla busta | — | anche quelle generate dagli abbonamenti (`source: 'recurring'`) |
| `refund` (rimborso) | + importo sulla busta | — | reso, cashback, soldi restituiti da un negozio |
| `refund` in una Pocket | nessuno | quella Pocket + importo | un regalo o soldi da mettere da parte (`potId`, `envelopeId: null`) |
| `income` (entrata) | + importo su `daAssegnare` del periodo | — | tipicamente interessi trovati col Confronta; si mette in una busta con R26 |
| `loan` (prestito) | nessuno | Risparmi − importo | l'app ricorda di spostare l'importo da Risparmi alla carta |
| `loanRepayment` (restituzione) | nessuno | Risparmi + importo | l'app ricorda di rimettere l'importo in Risparmi |
| `debt` (debito, R9-bis) | nessuno | Risparmi + importo | soldi tuoi che spettano a un'altra persona |
| `debtRepayment` (paghi un debito) | nessuno | Risparmi − importo | l'app ricorda di spostare l'importo da Risparmi |

**Rimborso in una Pocket.** In modalità Rimborso si sceglie "In una busta" (default) o "In una Pocket": tutte quelle di "Messi da parte" tranne Spese fisse (che è solo per bollette e abbonamenti). Il rimborso in una Pocket non è una spesa al contrario: non tocca buste, "speso", totale del giorno in Movimenti, ritmo, ricerca né Storico; alza solo il saldo della Pocket nell'app (su Revolut l'utente sposta i soldi in quella Pocket, così il Confronta torna). Modificarlo sposta la differenza; eliminarlo toglie l'importo dalla Pocket (se è stata tolta da Imposta non si tocca niente).
Esempio: Viaggi € 180, regalo di compleanno € 50 → rimborso in Pocket Viaggi → Viaggi **€ 230**, nessuna busta cambia; portato a € 60 → Viaggi € 240; eliminato → Viaggi € 180.

Le bollette (R13) generano questi stessi movimenti; la spesa di una bolletta periodica è un `expense` senza busta, pagato dal salvadanaio Bollette.

Le **ricariche delle carte** dal Budget del mese **non sono movimenti** e non si registrano.
I **buoni pasto** non si registrano.

## R5 · Confronta con Revolut *(superata da R29–R30: tolto)*

L'utente ricopia **tutti i saldi** di Revolut: Pocket **Budget del mese**, carta **Quotidiano**, carta **Extra** e **ogni Pocket di "Messi da parte"** (Risparmi, Viaggi, Regali & Imprevisti, Spese fisse, e qualsiasi altra). L'elenco delle Pocket è quello di Home: una Pocket aggiunta compare nel Confronta, una tolta sparisce. Sotto ogni Pocket c'è "nell'app € X" (il suo saldo nell'app), per vedere subito quale non torna.

```
reale    = budgetDelMese + quotidiano + extra + Σ Pocket ricopiate
atteso   = Σ residui di TUTTE le buste + daAssegnare + riservaCarte + Σ Pocket nell'app
diff     = reale − atteso
```
Si confronta il **totale**: così un abbonamento addebitato sulla carta Extra ma pagato nell'app dalla Pocket Spese fisse (R16) non crea differenze (la carta scende su Revolut, la Pocket scende nell'app).

`riservaCarte` (in `Settings`) è la parte dei soldi sulle carte che non appartiene a nessuna busta (i ~100 € di "fondo" per carta). Si **calibra al primo confronto** dopo il primo "Inizio del mese": `riservaCarte = reale − (Σ residui + daAssegnare + Σ Pocket nell'app)`, con il messaggio "Primo confronto: ho registrato € X come riserva delle carte". Si può correggere in "Imposta".

Esiti:
- `diff == 0` → "Tutto in ordine", salva il confronto (data) → in Home "Ultimo confronto: 3 giorni fa".
- `diff < 0` → "Manca una spesa da € |diff|" → pulsante **Aggiungi la spesa** (apre l'inserimento con l'importo precompilato) oppure **Ignora per ora** (salva il confronto con esito `ignored`).
- `diff > 0` → "€ diff in più su Revolut" (interessi o rimborso) → **Registra come entrata** (crea `income`) oppure **È un rimborso** (apre l'inserimento in modalità Rimborso con l'importo).

Esempio: riservaCarte = 200,00; residui = 251,50; daAssegnare = 0 → atteso 451,50.
Saldi inseriti 339,10 + 62,00 + 38,00 = 439,10 → diff = **− 12,40** → "Manca una spesa da € 12,40" (Pocket a parte, qui uguali su Revolut e nell'app).
Con le Pocket: Risparmi 1.240 + Viaggi 180 + Regali 75 + Spese fisse 134 = 1.629 nell'app; se su Revolut Viaggi è 170 → diff − 10, e sotto Viaggi si legge "nell'app € 180,00".
(Nel mockup la riserva non compare: nell'app va inclusa.)

## R6 · Chiusura del mese *(superata da R29: Com'è andata)*

Per ogni busta: `avanzo = residuo a fine periodo`. `netto = Σ avanzi + daAssegnare`.

Se `netto > 0`, tre opzioni:
- **A · Tutto in Risparmi** (default): istruzione "Giroconto Budget del mese → Risparmi: € netto". Salvadanaio Risparmi + netto. Il periodo nuovo parte senza riporti.
- **B · Lascia nel Budget del mese**: ogni busta riparte da *tetto nuovo + proprio avanzo* (riporti anche negativi). Nessun giroconto verso Risparmi.
- **C · Metà e metà**: `aRisparmi = floor(netto / 2)` (al centesimo) va in Risparmi; il resto diventa `daAssegnare` del periodo nuovo.

Se `netto <= 0`: niente scelta. Messaggio "Hai sforato di € |netto|: coprili da Risparmi" → istruzione "Giroconto Risparmi → Budget del mese: € |netto|"; Risparmi − |netto|.

Esempio Ottobre: avanzi Casa +22, Rate +0,50, Trasporti +14, Vita +31, Spesa alimentare −12, Shopping +40,50 → **netto € 96**.
A → Risparmi + 96. C → 48 in Risparmi, 48 da assegnare.

Chiudere il periodo salva `closedAt`, `leftoverChoice` e gli avanzi per busta (snapshot, servono allo Storico).

**Suggerimento tetto** (in Chiusura e in Storico): una busta *da spendere* che è andata sotto zero in **almeno 3 degli ultimi 5 periodi chiusi** genera "‹Busta› ha sforato in N mesi su M, in media di € X". Tetto suggerito = spesa media arrotondata **per eccesso ai 5 €**. Esempio Spesa alimentare: spese 56, 58, 54, 59, 62 → media 57,80 → sforo medio 7,80 ≈ "€ 8" → suggerito **€ 60**.

## R7 · Inizio del mese *(superata da R29: una schermata)*

Input: stipendio `S`. **Voci fisse** (`Settings.monthlyItems`, personalizzabili in Imposta): ognuna ha nome, importo proposto e tipo:
- **salvadanaio** (`pot`): i soldi vanno in una Pocket e compaiono in "Messi da parte" (Viaggi 50 €, Regali & Imprevisti 25 € di default);
- **uscita fissa** (`payment`): i soldi escono e non tornano in nessun salvadanaio (es. **Affitto**).

A inizio mese l'importo di ogni voce si può cambiare per quel mese (tocco sull'importo con la matita); l'importo usato diventa quello proposto il mese dopo. Le voci tolte (archiviate) non compaiono.

```
budgetDelMese = Σ tetti attuali delle buste
voci          = Σ importi delle voci fisse attive (salvadanai e uscite)
risparmi      = S − budgetDelMese − voci − bollette   // bollette = giroconto netto (R13)

totale inizio mese = budgetDelMese + voci + bollette     // mostrato in Imposta, sotto "Inizio del mese"
```
Checklist dei giroconti su Revolut (spuntabili, l'app non li esegue), in quest'ordine:
1. (se c'è) il giroconto di chiusura (R6);
2. → Budget del mese: € budgetDelMese;
3. una riga per voce fissa: "→ Viaggi: € V" per i salvadanai, "Paga Affitto: € A" per le uscite;
4. (se ci sono bollette attive e il giroconto è > 0) → Bollette: € Σ quote − quanto c'è già nella Pocket (R13);
5. → Risparmi: € risparmi (se negativo, riga arancione "Lo stipendio non copre le buste: − € X").

La schermata è un percorso a passi (Stipendio → Spese fisse → Pocket → Buste → Giroconti, vedi 04-schermate). Al passo Pocket l'utente ricopia il **saldo attuale** di ogni Pocket (prima dei giroconti): alla conferma i salvadanai prendono quei saldi e poi ricevono le quote; il giroconto → Spese fisse si calcola con il saldo ricopiato. Al passo Buste sceglie i tetti di questo mese (partono da quelli di Imposta e li sostituiscono): `restano per le buste = S − Spese fisse − voci`, `Risparmi = restano − Σ tetti`. Esempio: S 1.500, spese fisse 334,71, affitto 582, Viaggi 50, Regali 25 → **€ 508,29** per le buste.

Con tutto spuntato il pulsante diventa "Fatto: inizia il mese" → crea il `Period` con `startedAt = today()`, fotografa i tetti in `allocations` e gli importi delle voci in `quotas`, applica i riporti dell'opzione B o il `daAssegnare` dell'opzione C, aggiorna i salvadanai (ogni voce-salvadanaio + il suo importo, Bollette + quote, Risparmi + risparmi). Le uscite non toccano nessun salvadanaio.

Esempi (S = 1.500, buste 700):
- Viaggi 50, Regali 25 → Risparmi **725**.
- Più Affitto 400 (uscita) → Risparmi **325**; Viaggi + 50, Regali + 25, nessun salvadanaio per l'affitto.
- Viaggi cambiato a 80 solo per questo mese → Risparmi **695**; il mese dopo Viaggi propone 80.

## R8 · Abbonamenti (ricorrenze)

> **Da R16 (novembre 2026)** gli abbonamenti non si scalano più da una busta: si pagano dalla **Pocket Spese fisse** insieme alle bollette. Le regole qui sotto su date, generazione automatica e frequenze restano valide; quelle su busta, margine e "Avanzano € X" sono storiche (la demo ha ancora la busta Rate & Abbonamenti).

`Recurring { name, amount, dayOfMonth, frequency (1 · 2 · 3 · 6 · 12 mesi, default 1), anchorMonth, envelopeId (default Rate & Abbonamenti), card (default Extra), active }`.

- **Data dell'addebito nel periodo**: l'unica data nell'intervallo di calendario del periodo con quel giorno del mese (se il mese è più corto, l'ultimo giorno). Con startDay 27: i giorni 27–31 cadono nel primo mese del periodo, i giorni 1–26 nel secondo.
- **Generazione automatica**: all'avvio e quando cambia la data, per il periodo corrente, per ogni ricorrenza attiva con data addebito `<= today()` e senza movimento con la stessa coppia (`recurringId`, `periodId`) → crea una `expense` con `source: 'recurring'`. Deve essere **idempotente** (eseguirla due volte non duplica). In un periodo allungato dallo stipendio in anticipo (R2) le date possono essere due: con N movimenti già creati per quella coppia, le prime N date sono fatte.
- In pausa (`active: false`) → non genera e non conta nel totale mensile.
- Modificare l'importo vale dai prossimi addebiti; eliminare una ricorrenza non cancella i movimenti già creati.

Esempio (oggi 19 nov, periodo Novembre):
| Voce | Giorno | Importo | Stato |
|---|---|---|---|
| Rata iPhone | 1 | 70,00 | scalato |
| Spotify | 5 | 8,50 | scalato |
| Disney+ | 12 | 6,00 | scalato |
| Prime | 15 | 5,00 | scalato |
| iCloud | 24 | 1,00 | tra 5 giorni |

Scalati 89,50 (= speso Rate & Abbonamenti in R3). Totale mensile attivi **90,50**; margine sulla busta 110 → "Avanzano € 19,50 al mese". Mettendo in pausa iCloud: totale 89,50, margine 20,50.

### Abbonamenti non mensili (bimestrali, trimestrali, semestrali, annuali)

- `frequency` = ogni quanti mesi; `anchorMonth` = mese di calendario (`YYYY-MM`) di un addebito, scelto come "Prossimo addebito". I mesi di addebito sono `anchorMonth + k·frequency` (k ≥ 0, solo in avanti: i mesi prima del "Prossimo addebito" sono addebiti già passati, che l'app non genera). Senza `anchorMonth` vale come mensile.
- **Data nel periodo**: la stessa regola di sopra, ma solo se il mese di calendario di quella data è un mese di addebito; altrimenti nel periodo non c'è addebito.
- Si scala dalla busta nel periodo in cui cade, oppure si accantona ogni mese nella Pocket Spese fisse: vedi **R15**. La generazione automatica e l'idempotenza non cambiano.
- **Totale mensile** (`monthlyTotal`) = solo i mensili attivi. In schermata la card scura mostra "Questo mese" = Σ addebiti attivi che cadono nel periodo e si scalano dalla busta (mensili + non mensili non accantonati) e il margine si calcola su quello; sotto, se ci sono abbonamenti accantonati, "+ € X/mese da parte".
- Fuori dal periodo: gruppo **Più avanti**, con la data del prossimo addebito e lo stato "tra N mesi" / "il mese prossimo".

Esempio (startDay 27, oggi 19 nov 2026, abbonamenti della demo più):
| Voce | Frequenza | Giorno | Prossimo | Importo |
|---|---|---|---|---|
| Dominio | ogni anno | 14 | marzo 2027 | 12,00 |
| Palestra | ogni 2 mesi | 27 | ottobre 2026 | 30,00 |

- Periodo Novembre (27 ott – 26 nov): Palestra il 27 ott (scalata), Dominio no → "Più avanti · 14 mar". Questo mese **120,50** → sfori la busta 110 di **10,50**. Media non mensili 1 + 15 = **16**.
- Periodo Dicembre (27 nov – 26 dic): Palestra no (novembre non è mese di addebito), prossimo 27 dic. Periodo Gennaio: Palestra il 27 dic.
- Periodo Marzo 2027 (27 feb – 26 mar): Dominio il 14 mar, una volta sola.

## R9 · Prestiti (FIFO)

- Un prestito ha persona, data, motivo, importo e `remaining` (all'inizio = importo).
- **Totale per persona** = Σ `remaining` dei suoi prestiti aperti. **Totale generale** = somma sulle persone.
- **Restituzione** di `X` da una persona (massimo = quanto deve; il pulsante "Tutto" mette quel massimo): si scorrono i suoi prestiti aperti **dal più vecchio** (data, poi `createdAt`); ogni prestito coperto interamente si chiude (`remaining 0`, `closedAt`), l'ultimo coperto in parte riduce il `remaining`.
- I prestiti chiusi **spariscono dalla lista** e finiscono nello storico. Una persona con totale 0 sparisce dall'elenco "Chi ti deve".
- L'ultima restituzione si può **annullare** (ripristina i `remaining` e i `closedAt` precedenti): salva le allocazioni (`[{loanId, amount}]`) sulla restituzione.

Esempio Mamma: 23 ott € 10 "Monete Homescapes", 26 ott € 10, 27 ott € 20 → deve **€ 40**.
Restituisce 25 → chiusi i primi due, il terzo resta **€ 15**; Mamma deve 15. Annulla → torna a 40.
Con anche Marco € 15 → totale generale 55; dopo la restituzione di 25 → 30.

### R9-bis · Debiti e saldo unico per persona

I prestiti vanno nei due sensi: `direction: 'lent'` (prestito: **ti deve**) o `'borrowed'` (debito: **devi tu**). Tutto quello che si deve con una persona passa da **Risparmi**: i prestiti escono da lì e i soldi restituiti rientrano lì; un debito porta in Risparmi i soldi che appartengono all'altra persona finché non la paghi.

- **Saldo con una persona** = Σ `remaining` dei prestiti aperti − Σ `remaining` dei debiti aperti. Positivo → "Elisa ti deve € X"; negativo → "Devi € X a Elisa"; zero → la persona sparisce da "Chi ti deve".
- **Compensazione automatica**: quando nasce un prestito o un debito verso una persona che ha voci aperte nel senso opposto, l'app li compensa subito, dal più vecchio (stesso ordine FIFO di R9): così per ogni persona resta aperto **un solo senso**. La compensazione non sposta soldi e non tocca i salvadanai; le allocazioni (`[{loanId, amount}]`) si salvano sulla voce nuova, così eliminarla ripristina tutto.
- **Regolare i conti**: se la persona ti deve, "Ti ha dato € X" chiude i prestiti FIFO (come R9) → Risparmi + X. Se devi tu, "Le hai dato € X" chiude i debiti FIFO → Risparmi − X. Massimo = saldo; l'ultima operazione si può annullare.
- **Totale "da riavere"** in Home = Σ saldi positivi; se c'è anche qualcosa da dare, sotto compare "Devi € Y".

Esempio Elisa (coinquilina), novembre:
1. 1 nov luce, la anticipi tu, metà di Elisa € 40 → prestito 40. Saldo **+40**.
2. 3 nov internet, metà € 14 → prestito 14. Saldo **+54**.
3. 10 nov gas, lo anticipa Elisa, tua metà € 30 → debito 30, compensato subito sul prestito più vecchio: luce resta **€ 10**, il debito si chiude. Saldo **+24** (internet 14 + luce 10).
4. Elisa ti dà € 24 → chiusi luce e internet, saldo **0**, Risparmi + 24.
Annullando il punto 4 il saldo torna +24; eliminando il gas (punto 3) la luce torna a 40 e il saldo a +54.

## R13 · Bollette (Pocket Spese fisse)

Una bolletta è `Bill { name, frequency (mesi: 1, 2, 3, 6, 12), estimate (importo previsto della bolletta intera), split: 'half' | 'mine', payer: 'me' | 'roommate', personId (la coinquilina), fund }`.

Le bollette **non passano dalle buste**: tutte, mensili comprese, sono soldi da mettere da parte. La busta Casa & Servizi resta per le altre spese di casa (detersivi, piccole cose).

- **Tua quota** di una bolletta di importo B: `mine` → B; `half` → `B − floor(B / 2)` (il centesimo dispari è tuo). Parte dell'altra persona = B − tua quota.
- **Quota mensile** di ogni bolletta: `ceil(tua quota prevista / frequenza)` (al centesimo). Per le mensili è tutta la tua quota prevista. Ogni mese si accantona nella Pocket **Bollette** di Revolut; il salvadanaio `Bollette` dell'app ne è lo specchio: in Home compare tra i **Messi da parte** (è una Pocket, non una busta): saldo della Pocket, con un tocco si aprono le bollette. Ogni bolletta ha il suo `fund` (quanto accantonato per lei).
- **Inizio del mese (R7)**: giroconto "→ Bollette" **al netto di quello che c'è già nella Pocket**. Per le bollette mensili la quota è `max(0, tua quota prevista − fund)` (se un mese una bolletta costa meno, l'avanzo resta nel fondo e il mese dopo se ne mette meno). Poi:
  ```
  quota    = Σ quote delle bollette attive
  credito  = max(0, saldo Pocket Spese fisse − Σ fund di tutte le bollette)   // soldi in Pocket che non sono di nessuna bolletta
  giroconto = max(0, quota − credito)
  ```
  Esempio: servono 180, nella Pocket ce ne sono 80 e nessun fondo → giroconto **€ 100**. I fondi delle periodiche (acqua, gas) restano nella Pocket ad accumularsi e non riducono il giroconto. Alla conferma: Bollette + giroconto, `fund` di ogni bolletta + la sua quota intera.
- **Prossima bolletta** (`nextDue`, solo periodiche, facoltativa): il periodo `'YYYY-MM'` in cui arriva la prossima. Se c'è, la quota non è più fissa ma serve ad arrivarci pronti:
  ```
  giroconti che restano = max(1, mesi da prossimo "Inizio del mese" a nextDue + 1)
  quota = ceil(max(0, tua quota prevista − fund) / giroconti che restano)
  ```
  Registrando la bolletta, `nextDue` = periodo del pagamento + frequenza (si torna alla quota normale); eliminando la registrazione torna indietro di un ciclo. Se la data è passata senza registrarla, tutto quello che manca va al prossimo giroconto. Senza data vale la quota fissa qui sopra.
  Esempio acqua € 300 tutta tua, `fund` 0, oggi novembre (prossimo giroconto = periodo Dicembre), arriva a febbraio: giroconti dicembre, gennaio, febbraio (il periodo Febbraio inizia il 27 gennaio) → **€ 100 al mese**. Dopo il pagamento la prossima è febbraio dell'anno dopo: 300 / 12 → **€ 25 al mese**. Divisa a metà: 150 / 3 → **€ 50**.

**Registrare una bolletta** (importo reale B, data, chi l'ha pagata — default quello della bolletta). La tua quota è sempre una spesa senza busta pagata dal fondo:

| Caso | Tua quota (q) | Parte dell'altra persona (o) |
|---|---|---|
| Paghi tu | spesa `q` dal fondo: `fund − q`, Bollette − q, "Sposta € q da Bollette alla carta" | prestito `o` a lei (R9-bis): "Sposta € o da Risparmi alla carta" |
| Paga lei | spesa `q` dal fondo + debito `q` verso di lei: `fund − q`, Bollette − q, Risparmi + q, "Sposta € q da Bollette a Risparmi" | — |

Le spese dal fondo sono movimenti `expense` senza busta (`envelopeId: null`, `billId` valorizzato): compaiono in Movimenti e nello "Speso", ma non cambiano i residui né "Puoi ancora spendere". Se dopo il pagamento `fund < 0`, la bolletta mostra in arancione "Mancano € X: si recuperano con le prossime quote". Se `fund > 0`, il resto resta accantonato per la volta dopo.

Esempio (coinquilina Elisa):

| Bolletta | Frequenza | Previsto | Divisione | Paga | Tua quota prevista | Quota mensile |
|---|---|---|---|---|---|---|
| Luce | 1 | € 80 | metà | tu | € 40 | — (busta Casa) |
| Internet | 1 | € 28 | metà | tu | € 14 | — (busta Casa) |
| Gas | 2 | € 60 | metà | Elisa | € 30 | **€ 15** |
| Acqua | 12 | € 120 | tua | tu | € 120 | **€ 10** |

- Quote mensili: luce 40, internet 14, gas 15, acqua 10 → giroconto mensile → Bollette **€ 79**.
- Inizio del mese con S = 1.500, buste 700, Viaggi 50, Regali 25, Bollette 79 → Risparmi **€ 646**. Abbassando Casa & Servizi a 66 (le bollette mensili non passano più da lì) → buste 646, Risparmi **€ 700**.
- Gas: dopo 2 mesi `fund` = 30. Arriva la bolletta da € 62, pagata da Elisa → tua quota **€ 31**, debito 31 verso Elisa, `fund` = **− 1** ("Mancano € 1"), Bollette − 31, Risparmi + 31.
- Acqua: dopo 12 mesi `fund` = 120. Bolletta da € 114 → `fund` = **€ 6**, resta per l'anno dopo.
- Luce da € 80,01 pagata da te con `fund` 40 → tua quota **€ 40,01** dal fondo (`fund` − 0,01: "Mancano € 0,01"), prestito **€ 40** a Elisa.
- Internet da € 28 pagata da Elisa → spesa 14 dal fondo, debito 14, "Sposta € 14 da Bollette a Risparmi".

## R33 · Bollette arretrate

Se inizi il mese nuovo prima di aver registrato una bolletta **mensile**, quella del mese vecchio **resta da pagare** accanto a quella nuova.

- Alla chiusura, ogni mensile attiva senza registrazione aggiunge il mese chiuso a `Bill.unpaid`. In Home e in Spese fisse c'è una riga per ogni mese da registrare, prima le arretrate.
- Registrando si sceglie **Di quale mese** (`Transaction.billPeriod`; proposto il più vecchio arretrato). Il movimento sta nel mese in cui lo registri (R2) e si chiama "WiFi · dicembre"; quella di gennaio resta da registrare. Si può scegliere anche il mese appena chiuso, se la bolletta esisteva e non risulta registrata.
- **Quota** di una mensile: `max(0, tua quota prevista × (1 + arretrati) − fund)`: il fondo di un mese non pagato non è un avanzo. "Esce questo mese" conta anche gli arretrati.
- "La bolletta di dicembre non c'è: toglila" cancella l'arretrato senza movimenti; il fondo resta per i mesi dopo. Eliminando la registrazione di un mese già chiuso, la bolletta torna arretrata.
- Le periodiche restano già attese finché non le registri (`nextDue`, R13).

Esempio: WiFi € 26 a metà, `fund` 13, Dicembre chiuso senza registrarla → giroconto di gennaio **€ 13** (13 × 2 − 13), `fund` 26, "Esce questo mese" **€ 26**, da registrare dicembre e gennaio. Registrata dicembre → `fund` 13, resta gennaio.

## R15 · Accantonare o pagare tutto nel mese (bollette periodiche e abbonamenti non mensili)

Ogni bolletta periodica e ogni abbonamento non mensile ha l'interruttore **Accantona ogni mese**. Accenderlo apre un piccolo popup (*"Iniziamo ad accantonare per Prime Video?"*) con:
- **Inizio ad accantonare**: un mese dal prossimo "Inizio del mese" fino alla scadenza (`saveFrom`);
- **Già messo da parte**: soldi già pronti per quella voce (diventano il suo `fund`; l'app li conta nella Pocket Spese fisse, che sale di quanto il fondo aumenta);
- anteprima: **"€ Q al mese per N mesi, da ‹inizio› a ‹scadenza›"**;
- **Sì, iniziamo ad accantonare** (solo allora l'interruttore si accende) oppure **No, pago tutto a ‹mese›**.

Tutti i soldi accantonati stanno nella **Pocket Spese fisse** (bollette e abbonamenti insieme, un solo giroconto, R16).

```
giroconti che restano = max(1, mesi da "Inizio del mese" a scadenza + 1)
accantona:      quota = ceil(max(0, target − fund) / giroconti che restano)   (0 prima di saveFrom)
non accantona:  quota = 0, tranne nel periodo della scadenza (o dopo, se in ritardo): max(0, target − fund)
```
`target` = tua quota prevista (bollette) o importo (abbonamenti). La quota si ricalcola a ogni "Inizio del mese", così l'arrotondamento per eccesso si riassorbe e alla scadenza il fondo è esatto.

**Abbonamenti** (scadenza = periodo del primo addebito dal prossimo "Inizio del mese"):
- *accantonato* (dal periodo `saveFrom` in poi): la quota va nel giroconto → Bollette e nel `fund`; l'addebito del giorno è una spesa **senza busta** pagata dal fondo (`fund − importo`, Bollette − importo), come le bollette. Dopo l'addebito si riparte per il ciclo dopo (importo ÷ frequenza).
- *non accantonato*: nessuna quota fino al periodo dell'addebito; in quel periodo tutto l'importo (meno il fondo) entra nel giroconto → Spese fisse e l'addebito si paga dalla Pocket (R16).

**Bollette periodiche**: *accantonata* è il comportamento di R13 (default). *Non accantonata*: nessuna quota fino al mese in cui arriva, poi tutta la tua quota nel giroconto → Bollette di quel mese; serve sapere quando arriva.

Esempio: **Prime Video € 49,99 l'anno, addebito il 23 marzo** (startDay 27 → periodo Marzo).
- Scenario 1, accantono da settembre: giroconti set, ott, nov, dic, gen, feb, mar = **7** → popup "€ 7,15 al mese per 7 mesi". Quote mese per mese: 7,15 · 7,14 · 7,14 · 7,14 · 7,14 · 7,14 · 7,14 → fondo **49,99** al 23 marzo, pagato dalla Pocket Spese fisse (la busta non si muove). Da aprile: 49,99 / 12 → € 4,17 al mese. Con € 20 già da parte: 29,99 / 7 → € 4,29.
- Scenario 2, pago tutto alla scadenza: nessuna quota fino a febbraio; all'Inizio di marzo il giroconto → Spese fisse ha **€ 49,99** in più e il 23 marzo si paga dalla Pocket.
- Acqua € 120 tutta tua, arriva a febbraio, oggi novembre: accantonata → 40 al mese (dic, gen, feb); da gennaio → 0 a dicembre, poi 60; non accantonata → 0, 0, **120** nel giroconto di febbraio.

## R16 · Spese fisse (bollette e abbonamenti insieme)

Bollette e abbonamenti sono **un solo elenco**, "Spese fisse", con un tag:
- **Abbonamento** (anche rate): importo fisso, **si scala da solo** il giorno dell'addebito (R8);
- **Bolletta**: importo che cambia, **la registri tu** quando arriva, anche divisa con la coinquilina (R13).

Tutti si pagano dalla **Pocket Spese fisse** (l'ex Pocket Bollette, `pots.bills`). Nessuna spesa fissa passa da una busta: gli addebiti automatici sono `expense` **senza busta** (`envelopeId: null`) che tolgono l'importo dal `fund` dell'abbonamento e dalla Pocket.

**Inizio del mese**: un solo giroconto → Spese fisse = (Σ quote delle bollette + Σ quote degli abbonamenti) − credito della Pocket (soldi che non sono di nessuna voce, R13). Quota di un abbonamento:
- mensile: l'importo − il suo fondo (se un mese è avanzato qualcosa, se ne mette meno);
- non mensile: R15 (accantonato: quello che manca ÷ giroconti rimasti; non accantonato: tutto nel mese della scadenza).

Esempio (oggi novembre, prossimo giroconto dicembre): Spotify 8,50 + Disney+ 6 + Prime Video 49,90 annuale il 22 novembre 2027, accantonato con € 12 già da parte (37,90 / 12 = 3,16) + Luce 40 + Gas 15 → giroconto **€ 72,66**.

Con R16 la busta degli abbonamenti non serve più: all'aggiornamento (schema v6) la Pocket "Bollette" diventa "Spese fisse" e, se non c'è un mese aperto, la busta impegnata usata dagli abbonamenti si archivia (o si cancella se mai usata). A mese aperto resta e si toglie da Imposta.

## R17 · Altri conti (Isybank…)

Le Pocket restano **solo su Revolut**. Altri conti (es. **Isybank**) si aggiungono e si tolgono in Imposta → **Conti** (`Settings.accounts`); su uno può arrivare lo stipendio (`Settings.salaryAccountId`, assente = Revolut).

- Un'**uscita fissa** (affitto) o un **abbonamento/rata** può avere **"Si paga da"** un altro conto (`payFrom`). Gli abbonamenti pagati da un altro conto non passano dalla Pocket Spese fisse (quota 0, l'addebito non tocca la Pocket) ma escono comunque dallo stipendio: `Risparmi = S − buste − voci − Spese fisse − abbonamenti da altri conti`.
- **Inizio del mese** con lo stipendio su un altro conto: prima dei giroconti su Revolut due righe — **"Lascia su Isybank € L"** (L = uscite e abbonamenti di questo periodo che partono da lì) e **"Isybank → Revolut € S − L"**. L'uscita fissa pagata da Isybank non ha una riga sua.
- **Carte di un conto** (`OtherAccount.cards`): si aggiungono e si tolgono dentro il conto. Revolut ha le sue due, **Quotidiano** ed **Extra** (fisse: le usano Confronta e Nuova spesa). Con **una sola carta (o nessuna)** non c'è niente da scegliere: il pagamento parte dal conto. Con **due o più**, ogni pagamento da quel conto sceglie la carta (`Recurring.payCard`). L'addebito automatico da un altro conto non ha carta Revolut: segna il conto (`Transaction.accountId`, `accountCardId`) e in Movimenti si legge "Isybank · auto".
- Togliere un conto: i pagamenti che partivano da lì tornano a Revolut; se ci arrivava lo stipendio, torna su Revolut.
- Il Confronta resta su Revolut: sugli altri conti si lascia solo quello che devono pagare, che poi esce.

Esempio: stipendio 1.500 su Isybank, affitto 582 (a mano) e rata iPhone 70,24 (il 5) da Isybank, Spotify 8,50 da Revolut, Viaggi 50, buste 200 → **Lascia su Isybank € 652,24**, **Isybank → Revolut € 847,76** = Budget 200 + Viaggi 50 + Spese fisse 8,50 + Risparmi **589,26**.

## R14 · Promemoria backup

I dati vivono solo sul telefono. In Home compare "Fai il backup" se:
- l'ultimo backup esportato ha **più di 30 giorni**; oppure
- non è mai stato fatto un backup e il primo periodo è iniziato da **almeno 7 giorni**.

"Più tardi" lo nasconde per 7 giorni (`backupSnoozedUntil`); esportare un backup lo azzera.
Esempi (oggi 20 dic): ultimo backup 20 nov → no (30 giorni); 19 nov → sì (31). Mai fatto, primo periodo 14 dic → no; 13 dic → sì.

## R10 · Spesa media (Modifica buste)

Media della spesa netta (spese − rimborsi) della busta negli **ultimi 6 periodi chiusi** (meno se non ce ne sono), arrotondata all'euro. Testo "Spendi in media € X"; se X > tetto attuale → arancione "Spendi in media € X · più del tetto". Senza periodi chiusi la riga non compare.

Esempio: Spesa alimentare 56, 58, 54, 59, 62 → **€ 58** → più del tetto 50. Portando il tetto a 60 la riga torna grigia.

## R11 · Storico

Dal redesign v2 (novembre 2026) lo Storico è il "racconto del mese": scelta del mese (ultimi 6), card "Speso a novembre" con la **spesa cumulata giorno per giorno** (spese − rimborsi delle buste; prestiti, entrate e bollette pagate dalla Pocket esclusi), il mese prima tratteggiato quando ci sono i suoi movimenti, e tre numeri: il mese prima allo stesso giorno, speso al giorno (speso ÷ giorni passati) e media dei periodi chiusi (fino a 6). Esempio Novembre al 19 nov: giorno 24 di 31, € 448,50 → **€ 18,69 al giorno**. "Dove sono andati" elenca le buste dalla più spesa con resta, messi e quota sul totale (Vita € 131 = 29%). Sotto, gli ultimi 6 mesi a colonne. La tabella che segue resta la definizione dei numeri.

Per ogni periodo chiuso e busta: `messo = assegnato + riportato`, `speso = spese − rimborsi`, `avanzo = messo − speso`. Totale periodo confrontato con la somma dei tetti di quel periodo; barra arancione se speso > somma tetti. Il periodo corrente compare per ultimo, tratteggiato, con colonna "Resta" invece di "Avanzo".

Dati di esempio (spesa totale per periodo, tetti 700): Giu 652 · Lug **731** (sopra) · Ago 688 · Set 640 · Ott 604 · Nov (in corso) 448,50.

## R12 · Ordine e default nell'inserimento rapido

- Busta preselezionata = ultima usata.
- Griglia fissa di **6 caselle** (redesign v2): le prime 5 buste di quest'ordine più **"Altre"**, che apre l'elenco di tutte le buste. Con 5 buste o meno si vedono tutte. Una busta scelta da "Altre" (o l'ultima usata) che non è tra le prime 5 prende il posto della quinta. Nella demo "Altre" contiene Rate & Abbonamenti, che si scala da sola.
- Buste ordinate per numero di movimenti negli ultimi 60 giorni (a parità: ordine definito in Imposta). Le impegnate in fondo.
- Data = oggi (modificabile con il pulsante calendario).
- Validazione: importo > 0, per il prestito serve una persona.

---

# Capire dove vanno i soldi (M10, novembre 2026)

Le regole che seguono servono a **capire**, non solo a controllare: dove va tutto lo stipendio, quando si spende, cosa si poteva evitare. Nessuna aggiunge passaggi obbligatori: i campi nuovi sono facoltativi e i dati vecchi continuano a funzionare.

## R18 · Il mese intero (dove va lo stipendio)

Nello Storico, per ogni periodo, lo stipendio diviso in cinque parti, come deciso a "Inizia il mese":

| Parte | Cosa | Da dove |
|---|---|---|
| **Spese fisse** | giroconto → Spese fisse + abbonamenti pagati da altri conti | `billsQuota + otherAccounts` |
| **Pagamenti** | voci di tipo `payment` (affitto) | Σ `quotas` delle voci pagamento |
| **Pocket** | quote delle Pocket con quota (Viaggi, Regali…) | Σ `quotas` delle voci Pocket |
| **Buste** | Budget del mese | Σ `allocations` |
| **Risparmi** | quello che va a Risparmi a inizio mese | `S − tutto il resto` (può essere negativo) |

In vista (Storico, schermata Spese fisse, Inizia il mese) **i pagamenti stanno dentro le Spese fisse**: l'utente li considera spese fisse come le bollette. Restano separati solo nei dati (`split.payments`) perché non passano dalla Pocket Spese fisse.

Il periodo salva queste cinque cifre in `Period.split` a "Inizia il mese". Per i periodi creati prima (senza `split`) si ricostruiscono: le voci si classificano con `Settings.monthlyItems` (una voce che non c'è più conta come pagamento), `otherAccounts` vale 0.

**Alla chiusura** Risparmi cambia ancora (R6): + avanzo (opzione A), + metà (C), − sforo coperto (netto ≤ 0), 0 con B. Il periodo salva questa cifra in `Period.closingSavings`; per i periodi chiusi prima si ricostruisce dalla scelta e dagli avanzi fotografati (`Σ leftovers + unassigned`, le entrate registrate nel mese restano fuori).

```
risparmiato  = split.savings + closingSavings          (periodo in corso: solo split.savings)
% risparmio  = round(risparmiato / S × 100)            (S = 0 → nessuna percentuale)
```

Esempi (S = 1.500):
- Buste 700, Viaggi 50, Regali 25, Spese fisse 79 → Risparmi **646** → **43%**. Chiuso con l'opzione A e avanzo 96 → risparmiato **742** → **49%**.
- Spese fisse 334,71, Affitto 582, Viaggi 50, Regali 25, buste 508,29 → Risparmi **0** → **0%**: in Storico la parte Risparmi è vuota e compare "Questo mese non hai messo niente da parte".
- Lo stesso mese chiuso con 30 € di sforo coperti da Risparmi → risparmiato **− 30** → **− 2%**, in arancione.

Le barre sono larghe in proporzione allo stipendio; una parte negativa (Risparmi sotto zero) ha larghezza 0 e il suo importo in arancione. Sotto la barra, il trend della **% di risparmio** degli ultimi 6 periodi.

## R19 · Cerca nei movimenti

In Movimenti un campo **Cerca** trova i movimenti in **tutti i periodi**, non solo in quello scelto.

- Si normalizzano testo e ricerca: minuscole, senza accenti (`è` → `e`), spazi ripetuti ridotti. La ricerca parte da **2 caratteri**.
- Ogni parola della ricerca deve comparire (in qualsiasi ordine) in almeno uno di: nota, nome della busta (completo o breve), nome della persona, nome della bolletta.
- Il filtro per busta, se scelto, vale anche durante la ricerca.
- Riepilogo: "N movimenti · € T · in M mesi", con `T = Σ spese − Σ rimborsi` dei risultati (prestiti, debiti ed entrate si vedono ma non contano) e `M` = numero di periodi diversi tra le spese e i rimborsi trovati.

Esempio: Glovo 18 (ago), Glovo 22 + "glovo sushi" 31 (set), "GLOVO" 25 + rimborso Glovo 4 (ott), Glovo 50 (nov) → ricerca "glovo": **6 movimenti · € 142 · in 4 mesi**. Ricerca "glovo sushi" → 1 movimento, € 31. Ricerca "caffè" trova la nota "Caffe della settimana".

## R20 · Il ritmo: oggi, questa settimana, i giorni della settimana

**Oggi puoi spendere** (Home, sotto "Puoi ancora spendere"):
```
giorni rimasti = diffDays(oggi, fine del periodo) + 1          (minimo 1)
speso oggi     = Σ spese − Σ rimborsi di oggi sulle buste da spendere
quota di oggi  = floor((max(0, puoi ancora spendere) + speso oggi) / giorni rimasti)   (al centesimo)
resta oggi     = quota di oggi − speso oggi
```
La quota non cambia mentre spendi durante il giorno: cambia `resta oggi`. Se `resta oggi < 0`: "Oggi sei oltre di € X" (arancione). Se "Puoi ancora spendere" è ≤ 0: "Niente da spendere fino allo stipendio".

Esempio (19 nov, fine 26 nov → 8 giorni): puoi ancora spendere 231, niente oggi → quota **€ 28,87**. Poi spendi 20 in Vita → puoi ancora spendere 211, speso oggi 20 → quota resta **€ 28,87**, resta oggi **€ 8,87**.

**Questa settimana** (Home): spese − rimborsi di tutte le buste da lunedì a oggi (anche a cavallo di due periodi), confrontata con la settimana scorsa allo stesso giorno (da lunedì scorso a oggi − 7). Esempio, mercoledì 18 nov: lun 16 Cinema 18, mer 18 Aperitivo 24 → **€ 42**; settimana scorsa lun 9 – mer 11: Lampadine 38, Carrefour 34 (dom 8, fuori) → **€ 38**.

**Quando spendi** (Storico, mese scelto): spese − rimborsi delle buste per giorno della settimana (lunedì → domenica) e il giorno più caro: "Il sabato spendi di più: € 120, il 27% del mese". Con meno di 7 giorni di movimenti nel mese la sezione non compare.

## R21 · Prima i risparmi *(superata da R29: tolto dall'interfaccia)*

`Settings.savingsGoal` (facoltativo): quanto mettere da parte **prima** delle buste. Si sceglie al passo **Buste** di "Inizia il mese" ("Prima metti da parte"); l'importo usato diventa quello proposto il mese dopo (come le voci). Vuoto o 0 = nessun obiettivo, tutto come prima.

```
restano per le buste = S − Spese fisse − voci − obiettivo
Risparmi             = S − Spese fisse − voci − Σ tetti           (come R7: l'obiettivo è dentro)
eroso                = max(0, obiettivo − Risparmi)
```
- `eroso > 0` e Risparmi ≥ 0 → riga ambra "Le buste si mangiano € eroso del risparmio che avevi deciso" (si può continuare).
- Risparmi < 0 → come prima, arancione "Le buste superano lo stipendio".
- L'obiettivo del mese si salva in `Period.savingsGoal`; lo Storico (R18) mostra "Obiettivo € 300 · messi € 646" e lo segna raggiunto se `split.savings ≥ obiettivo`.

Esempio: S 1.500, Spese fisse 79, Viaggi 50, Regali 25, obiettivo 300 → restano per le buste **€ 1.046**. Buste 700 → Risparmi **646**, nessun avviso. Buste 1.100 → Risparmi **246**, eroso **€ 54**.

## R22 · Spese d'impulso

Una spesa (`expense` con busta) può essere segnata **d'impulso** (`Transaction.impulse = true`) con un tocco nell'inserimento o nella modifica. Facoltativo, mai chiesto.

Storico, mese scelto:
```
impulso   = Σ importi delle spese d'impulso con busta del periodo
quota     = round(impulso / speso del periodo × 100)         (speso = R11)
```
"D'impulso € X · Y% di quello che hai speso", con la busta che ne ha di più ("soprattutto Vita, € Z"). Se nel mese nessuna spesa è segnata, la riga non compare.

Esempio (Novembre, speso 448,50): Zalando 45 (Shopping), Aperitivo 24 e Cena fuori 42 (Vita) d'impulso → **€ 111 · 25%**, soprattutto **Vita, € 66**.

## R23 · Quanto costano in un anno le spese fisse

In Spese fisse, card **"In un anno"**:
```
abbonamento attivo: importo × 12 / frequenza
bolletta attiva:    tua quota prevista × 12 / frequenza
```
Più i **pagamenti** non sospesi (affitto): `importo × 12`. Totale, divisione abbonamenti / bollette / pagamenti, e l'elenco degli **abbonamenti** dal più caro all'anno (sono quelli che si possono togliere). Gli abbonamenti pagati da un altro conto contano lo stesso. Esempio: con l'affitto 582 al mese → + 6.984, totale **€ 9.210**.

Esempio: Rata iPhone 70, Spotify 8,50, Disney+ 6, Prime 5, iCloud 1 (mensili) → 1.086; Dominio 12 l'anno → 12; Palestra 30 ogni 2 mesi → 180. Abbonamenti **€ 1.278**. Bollette di R13: Luce 40 × 12 = 480, Internet 14 × 12 = 168, Gas 30 × 6 = 180, Acqua 120 → **€ 948**. Totale **€ 2.226**.

**Controllo ogni 6 mesi**: con almeno un abbonamento attivo, se `Settings.fixedReviewedAt` manca o è di **183 giorni** fa o più, in Spese fisse compare "Li usi ancora tutti?" con il costo annuo degli abbonamenti e il pulsante **"Sì, li uso tutti"** (salva oggi in `fixedReviewedAt`); in Home la riga Spese fisse dice "È ora di controllare gli abbonamenti". Mettere in pausa o eliminare un abbonamento non cambia la data del controllo.

Esempio (oggi 19 nov 2026): controllo il 20 mag 2026 (183 giorni) → sì; il 21 mag → no.

## R24 · Un proposito al mese

Alla **chiusura** (R6) un campo facoltativo: "Una cosa da fare diversamente a ‹mese nuovo›?" (massimo 140 caratteri). Il testo si salva sul periodo nuovo (`Period.intention`) e:
- in Home compare sotto la card principale: "Il proposito di dicembre: «…»";
- alla chiusura successiva, prima di tutto: "A inizio dicembre ti eri detto: «…». Com'è andata?" con **Fatto · A metà · No** (facoltativo); la risposta si salva in `Period.intentionOutcome` (`'done' | 'partly' | 'no'`) del periodo che si chiude;
- lo Storico mostra proposito ed esito del mese scelto.

Un testo vuoto (solo spazi) non si salva.

## R25 · Tetto: alzare o tenere

Il suggerimento di R6 (busta sforata in almeno 3 degli ultimi 5 periodi chiusi) offre due strade:
- **Alza a € X** (come prima);
- **Tieni € Y**: mostra le **3 spese più grandi** della busta negli **ultimi 3 periodi** (alla chiusura: il periodo che si chiude e i 2 chiusi prima; nello Storico: gli ultimi 3 chiusi), dalla più grande (a parità, la più recente), con data, nota e importo, e il messaggio "Per stare nel tetto servono € sforo medio in meno al mese". Da quel momento il suggerimento per quella busta non compare più finché non si chiude un altro periodo (`Settings.capKept[busta] = id dell'ultimo periodo chiuso`, o del periodo che si sta chiudendo).

Esempio Spesa alimentare (tetto 50, sforo medio 7,80): ultimi 3 periodi con spese 24, 34, 31, 12, 40, 9 → **40, 34, 31**; "servono **€ 8** in meno al mese".

## R26 · Assegnare i soldi "da assegnare" *(superata da R29: tolto)*

`daAssegnare = quota iniziale (opzione C) + Σ entrate del periodo − Σ Period.assigned`. In Home, sotto "Puoi ancora spendere", compare la riga **"Da assegnare: € X · Assegna →"** solo quando `daAssegnare ≠ 0`.

Toccandola si sceglie una busta (non archiviata) e un importo (proposto: tutto il da assegnare; > 0 e ≤ `daAssegnare`). L'importo si somma a `Period.assigned[busta]` **solo per il mese in corso**:
- il **tetto** della busta non cambia (né `Envelope.cap` né `allocations`), il mese dopo riparte dal tetto;
- `messo(busta) = tetto + riportato + assegnati`, quindi il residuo cresce di X;
- "Puoi ancora spendere", il totale del Confronta e il netto della chiusura **non cambiano**: i soldi passano da "da assegnare" a una busta;
- più assegnazioni alla stessa busta si sommano.

Se dopo aver assegnato si cancella l'entrata, `daAssegnare` diventa negativo: la riga lo mostra in arancione ("hai cancellato un'entrata già assegnata") senza pulsante, e riduce "Puoi ancora spendere".

Busta tolta da Imposta a mese aperto: i soldi assegnati contano come il riporto, restano nella busta (si libera solo il tetto).

**Tetto abbassato a mese aperto.** Quello che si libera abbassando i tetti (`capsFreed` = soldi liberati al netto dei tetti alzati, esclusi i residui delle buste tolte, che hanno già la loro destinazione) va dove sceglie l'utente al salvataggio: **Risparmi** (proposto, giroconto Budget del mese → Risparmi), un'**altra Pocket** (giroconto verso quella Pocket), oppure **Budget del mese**: nessun giroconto, i soldi restano su Revolut nel Budget e diventano "da assegnare". Esempio: Regali 100 → 50 e "Budget del mese" → da assegnare + 50, Risparmi invariato. Se nel complesso i tetti salgono non c'è niente da scegliere: servono soldi da Risparmi come prima.

Esempio (fixture Novembre): entrata Interessi € 1,12 → da assegnare € 1,12. Assegno € 1,00 a Trasporti (tetto 100, speso 62) → messo **101**, residuo **39**, da assegnare **€ 0,12**, Puoi ancora spendere **€ 232,12** come prima. Assegnare € 1,13 → rifiutato.

## R27 · Obiettivi *(superata da R34)*

Un **obiettivo** è una cosa da comprare entro un mese ("Videogioco, € 80, entro marzo"). Non è una busta né una Pocket: è una **parte dei Risparmi prenotata** per quella cosa. Su Revolut i soldi restano nella Pocket Risparmi (nessuna Pocket nuova, nessun giroconto in più); l'app tiene il conto di quanto è prenotato.

`Goal`: nome, simbolo, `target` (quanto costa), `dueMonth` (il mese entro cui, cioè l'id del periodo: "marzo 2027" = `2027-03`), `saved` (quanto è già prenotato), `doneAt` (comprato o chiuso).

```
prenotati       = Σ saved degli obiettivi aperti
Risparmi liberi = saldo Risparmi nell'app − prenotati
mesi            = mesi da P a dueMonth compresi = monthsBetween(P, dueMonth) + 1     (P = il mese che inizia)
mancano         = max(0, target − saved)
quota proposta  = 0 se mancano = 0 o mesi < 1 (scaduto);
                  altrimenti min(mancano, ceil all'euro(mancano / mesi))
```

**Come entrano i soldi** (sempre dentro Risparmi, cambia solo la prenotazione):
- **Quota del mese**, a "Inizia il mese", passo Buste, sotto "Prima metti da parte": una riga per obiettivo con la quota proposta, modificabile (anche 0). Le quote fanno parte di quello che va a Risparmi: `restano per le buste = disponibile − prima metti da parte − Σ quote`, e se le buste se le mangiano vale l'avviso di R21 (`eroso = max(0, prima metti da parte + Σ quote − Risparmi)`). Se un mese metti di più, la quota dei mesi dopo scende da sola; se salti, sale.
- **Avanzi delle buste**, alla chiusura: con "Tutto in Risparmi" o "Metà e metà", per ogni obiettivo si sceglie quanto della parte che va a Risparmi prenotare (proposto 0). `Σ ≤ parte che va a Risparmi`. Con "Lascia nel Budget" o in deficit non si prenota niente.
- **Quando vuoi**, dall'obiettivo: **Aggiungi** (da Risparmi liberi, al massimo quanto sono liberi) e **Togli** (torna libero, al massimo `saved`).

**Stato** (con C = il mese aperto): `raggiunto` se `saved ≥ target`; `scaduto` se `C > dueMonth` e non raggiunto (l'app propone di spostare la data); altrimenti `€ quota al mese fino a ‹mese›`, con la quota proposta per il mese dopo C.

**L'ho comprato**: si scrive quanto è costato davvero (proposto `saved`). Il saldo Risparmi nell'app scende di quell'importo, l'obiettivo si chiude (`doneAt`, `spent`) e passa tra i completati. Se è costato più di `saved`, la differenza esce dai Risparmi liberi; se meno, l'avanzo torna libero. Su Revolut: "Sposta € X da Risparmi alla carta". Non è un movimento delle buste: non tocca "speso", Movimenti né Storico.

**Elimina**: l'obiettivo sparisce e i suoi soldi tornano liberi nei Risparmi (il saldo non cambia).

Se i Risparmi scendono sotto i prenotati (per un prestito, un Confronta…), in Home compare "I Risparmi non bastano per gli obiettivi: mancano € X".

Esempio: a dicembre crei "Videogioco", € 80, entro marzo 2027, e prenoti subito € 20 dai Risparmi liberi. A "Inizia gennaio": mesi = gennaio, febbraio, marzo = 3, mancano 60 → **quota € 20**. Se a gennaio metti € 30 → a febbraio mancano 30, mesi 2 → **€ 15**. Con € 80 e niente prenotato: mancano 80, mesi 3 → 26,67 → **€ 27** (poi 27, poi l'ultimo mese **€ 26**). Alla chiusura di gennaio, con € 96 di avanzi e "Tutto in Risparmi", puoi prenotarne fino a 96. Comprato a € 75 con 80 prenotati → Risparmi − 75, e i 5 in più tornano liberi.

## R34 · Pocket Obiettivi

Gli obiettivi hanno una **Pocket loro**, separata dai Risparmi, su Revolut e nell'app. Il saldo non si salva: è **la somma degli obiettivi aperti** (`Σ saved`), quindi non si scrive niente due volte.

- **Home**: riga "Obiettivi" tra le Pocket, dopo Risparmi, contata nel totale delle Pocket; tocco → la lista.
- **Metti / Prendi** in un obiettivo, scegliendo la provenienza (R35): **Budget del mese** (i Risparmi non cambiano) o **Risparmi** (cambiano della stessa cifra; non si può mettere più del loro saldo). Non si prende più di `saved`.
- **Rimborso in un obiettivo**: `refund` con `potId = 'goals'` e `goalId`; vale tutto quello che vale per il rimborso in una Pocket (R4). Eliminarlo o cambiarlo corregge l'obiettivo; se nel frattempo è comprato o eliminato non si tocca niente.
- **Inizia il mese**: una cifra per obiettivo, proposta = quota di R27 (`min(mancano, ceil all'euro(mancano / mesi))`), modificabile, anche 0. `Risparmi = S − F − Σ stime − Σ quote Pocket − Σ obiettivi`. Un solo giroconto "Obiettivi" con la somma. In `Period.quotas` e nello Storico conta tra le Pocket.
- **L'ho comprato** a prezzo P: dall'obiettivo escono `min(saved, P)`, l'avanzo `saved − P` va nei Risparmi, quello che manca lo metti dal Budget del mese (se vuoi contarlo, si registra come spesa).
- **Elimina**: i soldi vanno nei Risparmi. Un obiettivo nuovo parte da € 0.
- **All'aggiornamento**: se gli obiettivi hanno già dei soldi, l'app chiede una volta sola se sono ancora nei Risparmi (`Settings.goalsToSplit`). "Toglili dai Risparmi" abbassa Risparmi di quella cifra, "Sono già a parte" non cambia niente.

Esempio: Videogioco 20 di 80 entro marzo, Cuffie 45 di 150 entro giugno → Pocket Obiettivi **€ 65**. A gennaio proposti 20 + 18 → giroconto **€ 38**. Videogioco con € 80 comprato a € 75 → € 5 nei Risparmi; a € 90 → € 10 dal Budget del mese.

## R35 · Obiettivi: "Accantona ogni mese"

Un obiettivo funziona come una rata: l'interruttore **Accantona ogni mese** (`Goal.saving`, assente = acceso) decide se ha una quota.

- **Acceso**: la quota (R27) entra da sola nel giroconto "Obiettivi" di Inizia il mese, dove si può cambiare solo per quel mese. Una quota saltata o ridotta si recupera nei mesi dopo.
- **Spento**: nessuna quota e non compare in Inizia il mese; ci metti soldi solo a mano ("Solo a mano · mancano € X").
- La schermata Obiettivi mostra in grande il **giroconto del prossimo Inizia il mese** (Σ quote) e sotto il saldo della Pocket; in Home la riga dice "2 obiettivi · € 38 al mese".
- **Metti** ha tre provenienze: **Regalo** (proposta: soldi in più, Budget e Risparmi non cambiano), **Budget**, **Risparmi**. Prima di salvare si vede come cambia la quota.

- **Metti un po' di più**: anticipa la scadenza di uno o più mesi (`dueMonth`) e la quota si ricalcola con R27; nessun dato nuovo. A parità di quota si propone il mese più vicino. I soldi in più a inizio mese vengono tolti dai Risparmi. Esempio: Videogioco 20 di 80 entro marzo, prossimo giroconto a dicembre: € 15 al mese; un mese prima **€ 20**, due **€ 30**, tre **€ 60**.

Esempio: Videogioco 20 di 80 entro marzo, Cuffie 45 di 150 entro giugno → giroconto di gennaio 20 + 18 = **€ 38**. Con € 50 di regalo nel Videogioco la quota passa da € 20 a **€ 4**. Con le Cuffie spente il giroconto è € 20. Se a gennaio salti il Videogioco, a febbraio la quota è € 30.

## R28 · Copri da Risparmi *(superata da R30: Prendi)*

Quando a metà mese una busta va sotto zero e i soldi su Revolut non bastano, si prendono dai Risparmi. In Home, se almeno una busta *da spendere* è sforata, sotto "Puoi ancora spendere" compare **"Buste sforate: − € X · Copri da Risparmi →"** (X = Σ dei residui negativi delle buste da spendere).

Il pannello "Copri da Risparmi": si sceglie la busta (proposta: la più sforata) e l'importo (proposto: quanto manca a quella busta per tornare a zero, modificabile, > 0; cambiando busta l'importo proposto segue la busta finché non lo si modifica a mano). Effetto, **solo per il mese in corso**:
- `Period.covered[busta] += importo` → `messo = tetto + riportato + assegnati (R26) + coperti`, il residuo cresce di importo;
- saldo **Risparmi** nell'app − importo (anche sotto i prenotati degli obiettivi: lì vale l'avviso di R27, il pannello lo dice prima);
- il **tetto non cambia** e "da assegnare" nemmeno;
- "Puoi ancora spendere" sale di importo; il totale del Confronta non cambia (i soldi passano da una Pocket al Budget del mese);
- su Revolut: "Sposta € importo da Risparmi a Budget del mese" (se non l'hai già fatto).

Più coperture della stessa busta si sommano. Una busta tolta da Imposta a mese aperto tratta i coperti come i soldi assegnati (restano nella busta). Alla chiusura gli avanzi si calcolano sul residuo, coperti compresi.

Esempio (dicembre di Giuseppe): Regali tetto 60, speso 167,58 → − 107,58; Shopping − 19,96; Spesa − 3,51 → "Buste sforate: − € 131,05". Copri Regali con € 43,80 → Regali messo 103,80, residuo − 63,78; Risparmi − 43,80; "Puoi ancora spendere" da − 15,73 a **€ 28,07**.

## Nomi (R7, R16 · glossario)

Da M10 l'app usa un nome solo per ogni cosa:

| Nome | Cos'è | Prima si chiamava |
|---|---|---|
| **Busta** | soldi del Budget del mese per una categoria di spesa, con un tetto | — |
| **Pocket** | soldi messi da parte su Revolut (Risparmi, Spese fisse, Viaggi…); una Pocket può avere una **quota** mensile | "voce fissa" di tipo salvadanaio |
| **Spese fisse** | tutto quello che si paga ogni mese: bollette e abbonamenti (dalla Pocket Spese fisse) e **pagamenti** come l'affitto (direttamente dallo stipendio) | per l'affitto: "uscite fisse", "voce fissa" di tipo uscita |
| **Risparmi** | la Pocket di quello che resta (e dell'obiettivo, R21) | — |
| **Obiettivo** | una cosa da comprare entro un mese, con i soldi nella Pocket Obiettivi (R34) | — |
| **Stima** | quanto pensi di spendere in una busta nel mese (R29) | tetto |

"Voce fissa" non compare più nell'interfaccia (nel codice resta `MonthlyItem`). In Imposta, **Come funziona** spiega il modello in 5 passi con questo glossario, più Budget del mese e Giroconto. "Da assegnare" e "Riserva delle carte" non ci sono più.
