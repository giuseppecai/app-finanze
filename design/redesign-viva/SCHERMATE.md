# Schermate

Il mese di budget va dal giorno dello stipendio (27) al 26. "Giorni allo stipendio" conta anche oggi.

## 01 · Home (`01-home`)

- **Titolo**: `alGiorno()`. Seconda frase: "Piano con la spesa." se una busta è sotto zero (la peggiore), altrimenti "Stai andando bene.".
- **Scrivi una spesa**: "aperitivo 12,50" e Invio. `leggiSpesa()` propone la busta dalle spese passate con lo stesso nome. Se non la conosce, fa scegliere tra le buste. Dopo: messaggio con Annulla. (`01b`)
- **Card acqua**: `liberi()`, livello = liberi ÷ tetti delle buste non impegnate. Sotto, il conto in chiaro: Budget − Speso − resto di Casa − resto di Rate.
- **Etichetta**: "In linea" se la previsione è ≥ 0, "Rallenta" se è negativa, "Finiti" se liberi < 0.
- **Se continui così**: `previsione()`. Linea piena fino a oggi, tratteggiata lime fino al 27. Si trascina per leggere ogni giorno. Con meno di 3 giorni finiti mostra solo la linea, senza previsione.
- **Buste**: i vasi delle buste non impegnate. Se una è sotto zero compare "Copri da [busta con più margine]": sposta il tetto dentro l'app, su Revolut non cambia niente.
- **In arrivo**: prossime spese fisse fino allo stipendio.
- **Riquadri** verso Pocket, Spese fisse, Obiettivi, Prestiti. In fondo il proposito del mese, se c'è.

## 02 · Nuovo (`02-nuovo`)

Spesa, Rimborso, Prestito. Tastierino come adesso (la virgola apre i decimali, massimo 2). Il vaso della busta scelta cambia livello mentre scrivi. Rimborso: in una busta o in una Pocket. Prestito: Presto io o Mi presta. Dopo il salvataggio "Annulla e correggi" rimette importo, nota e busta com'erano. (`02b`, `02c`)

## 03 · Movimenti (`03-movimenti`)

Si apre sulla settimana in corso, "Tutto il mese" apre il calendario (`03b`). Più una cella è accesa, più hai speso quel giorno. Tocco su un giorno, busta e ricerca filtrano insieme calendario, totale ed elenco. La ricerca nell'app guarda tutti i mesi: resta così.

## 04 · Storico (`04-storico`)

Sei mesi in colonna, tocco per cambiare. Curva dello speso contro il ritmo della stima, da trascinare: nel prototipo c'è solo per novembre, nell'app vale per ogni mese che ha i movimenti. Sei numeri chiave, "Dove sono andati" (binario = tetto, sulla stessa scala), giorni della settimana, divisione dello stipendio con le spese fisse.

## 05 · Spese fisse (`05-spese-fisse`)

Mese: Pocket con l'acqua, "Da pagare" con la spunta. La spunta fa quello che oggi fa "registra bolletta" e deve permettere di correggere l'importo. Anno: totali annui e quanto risparmi mettendo in pausa un abbonamento (`05b`). In fondo il conto con Elisa.

## 06 · Obiettivi (`06-obiettivi`)

Pocket separata. "Metti un po' di più": `mesiAllObiettivo()` confronta la quota attuale con quella nuova. Quello che si aggiunge viene tolto dai Risparmi: dillo nel testo. "Metti € 10" e "Prendi € 10" sono scorciatoie, serve anche l'importo libero. A obiettivo raggiunto: "L'ho comprato".

## 07 · Pocket (`07-pocket`)

Tocchi una Pocket e sale il pannello: Metti, Prendi, Correggi (`07b`). "Prendi" non va mai sotto zero. Dopo, il messaggio dice quale giroconto fare su Revolut, con Annulla (`07c`).

## 08 · Prestiti (`08-prestiti`)

Totale, persone, voci. Un rientro parziale chiude prima le voci più vecchie. Chi è in pari esce dalla lista. L'etichetta "Non tocca le Pocket" viene dai disegni di dicembre: se nell'app i prestiti muovono i Risparmi, tieni il comportamento dell'app e togli l'etichetta.

## 09 · Imposta (`09-imposta`)

Tocchi una busta e si apre: − e + di € 5, cursore, colore (`09b`). Serve ancora l'importo esatto con i centesimi. Conti, backup, e l'ingresso alla chiusura del mese.

## 10 · Com'è andata (`10-com-e-andata`)

Scarto di ogni busta dalla stima, proposito del mese (Fatto, A metà, No), dove potevi spendere meno, proposta di alzare un tetto che sfora spesso, nuovo proposito.

## 11 · Inizia il mese (`11-inizia-il-mese`)

L'acqua mostra quanto va nei Risparmi mentre cambi buste e quote. Se il totale supera lo stipendio lo dice e blocca l'avvio. Giroconti da spuntare: se ne mancano avvisa, ma lascia iniziare (`11b`).

## Funzioni non disegnate, da tenere

Queste c'erano nei disegni di dicembre e nei nuovi non compaiono. Controlla se ci sono nell'app e trova loro un posto:

- **Nuovo**: scelta della data ("Oggi"), carta usata, "+ Persona" nei prestiti.
- **Home**: tacca del giorno sulle barre, numero di buste sopra la stima, saldo "Su Revolut" diverso dal saldo dell'app.
- **Movimenti**: modifica ed eliminazione di un movimento.
- **Storico**: percentuale di risparmio degli ultimi mesi.
- **Spese fisse**: aggiungere una voce, pannello con importo, frequenza, giorno, tipo, carta, eliminazione. Quote messe da parte per bollette non mensili.
- **Prestiti**: storico di quelli chiusi.
- **Pocket**: storico dei movimenti del mese, nuova Pocket.
- **Imposta**: nome della nuova busta, togliere una busta, giorno di inizio mese, aggiungere un conto, Come funziona.
