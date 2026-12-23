# Decisioni prese con Giuseppe (23 dicembre 2026)

Valgono sopra a `ISTRUZIONI.md`, `SCHERMATE.md` e alle immagini. Si lavora una tappa alla volta.

## Scelte
1. **"Puoi spendere € X al giorno"** torna in Home come regola nuova (R36). Oltre la stima: "€ 0 al giorno" e "Finiti".
2. **Nuovo** dopo Salva si chiude, come prima. Il messaggio ha "Annulla e correggi", che riapre tutto compilato.
3. **Inizia il mese** con le stime sopra lo stipendio: avvisa, non blocca.
4. **Spunte dei giroconti**: bozza sul telefono, fuori dal database e dal backup, cancellata all'avvio del mese.
5. **Pubblicazione**: per ogni tappa prima le schermate a 390 px, poi `main` solo dopo il suo ok.

## Dove disegni e app non coincidono
- Buste "impegnate": conta il tipo salvato nell'app (Casa è una busta normale). Demo: liberi € 231, non € 174.
- Riquadri della Home: saldo di Revolut. Il totale dei Risparmi con i prestiti (R31) sta nella pagina Pocket.
- Bollette: niente giorno di scadenza, si scrive "da registrare". La spunta apre il pannello con l'importo; gli addebiti automatici non hanno spunta.
- "In arrivo" in Home: la tua parte della bolletta, non quella intera.
- Obiettivi, "Metti un po' di più": anticipa la scadenza di uno o più mesi (`dueMonth`) e mostra la quota nuova. Nessun dato nuovo.
- "Metti € 10" apre il pannello compilato, con la provenienza da scegliere (R35).
- "Prendi" da una Pocket non scende sotto zero.
- Pocket: il numero grande dei Risparmi è quello di Revolut, sotto il totale con i prestiti (R31).
- Obiettivi: il titolo dice il mese salvato, non quello del cursore; "X: ci sei" e non "X pronto" (vale anche per nomi plurali).
- Barra in basso: simboli al posto delle parole dei disegni, chiesto da Giuseppe dopo averla provata.
- Imposta: le modifiche alle stime si salvano dalla barra, perché spostano soldi veri; il colore si salva subito.
- Bozza di Inizia il mese: oltre alle spunte tiene stipendio, importi e risposte; una spunta decade se cambia l'importo.
- Com'è andata: il titolo dice "è finito" solo dall'ultimo giorno del mese, prima "finora".
- Come funziona: testi riscritti, spiegavano cose che l'app non ha più (Confronta, Da assegnare, Riserva delle carte).
- "Copri da…" sposta la stima solo nel mese aperto (`Period.allocations`), non in Imposta.
- `leggiSpesa()` del kit sbaglia "affitto 1.200" (€ 1,20) e "7up 2,50" (€ 7): correggere e aggiungere i test.

## Funzioni non disegnate
Il posto di ognuna: Home, "Chiudi il mese" al posto della pillola dello stipendio, Prendi dai Risparmi, promemoria backup · Nuovo, data accanto all'effetto, + Persona in fondo alla fila, rimborso in un obiettivo · Movimenti, scelta del mese nella pillola, tocco sulla riga per modificare · Storico, andamento del risparmio, proposito e Alza / Tieni in fondo · Spese fisse, + Aggiungi in alto, Correggi nella card, arretrate, "Li usi ancora tutti?", accantonamenti · Pocket, movimenti nel pannello, Nuova Pocket in fondo · Prestiti, chiusi e Metti in Risparmi · Imposta, conti e carte, giorno d'inizio, togli busta, importo esatto, Come funziona, simbolo dentro il quadratino colorato.

## Tappe
- [x] 1 Base
- [x] 2 Home (la pagina Pocket esiste già, con la grafica di prima: si ridisegna alla tappa 5)
- [x] 3 Nuovo
- [x] 4 Movimenti e Storico
- [x] 5 Spese fisse, Obiettivi, Pocket, Prestiti
- [x] 6 Imposta, Com'è andata, Inizia il mese
- [x] 7 Schermate non disegnate
- [x] 8 Pulizia (tolti stili, testi, icone e funzioni senza uso; le funzioni di calcolo coperte solo dai test restano, sono gli esempi delle regole)
