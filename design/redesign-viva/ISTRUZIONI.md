# Nuova grafica "Viva": istruzioni

App personale di budget a buste: PWA su iPhone, Vite + React, variabili CSS, icone Lucide. È già in uso con dati veri.

## Cosa c'è qui

| File | A cosa serve |
|---|---|
| `SCHERMATE.md` | Contenuto, stati e comportamento di ogni schermata |
| `tokens.css` | Colori, caratteri, raggi, ombre. Stessi nomi del redesign di dicembre, più il blocco "NUOVI" |
| `riferimento/Acqua.jsx` | La card con l'acqua, componente React |
| `riferimento/calcoli.js` + test | I conti nuovi della Home, in centesimi |
| `schermate/*.html` | Prototipi: aprili nel browser. Misure e colori esatti sono negli stili |
| `immagini/*.jpg` | Le stesse schermate a 390 px, 2x. Le lettere (`01b`) sono stati aperti |
| `caratteri/` | Inter, Space Grotesk, Instrument Serif corsivo, con le licenze |

I prototipi sono un riferimento visivo. Non copiare la loro struttura (stili in linea, `sc-if`, `anteprima.js`): usa i componenti e le convenzioni dell'app. Le cifre e le date sono di esempio.

## Regole da non rompere

1. **I dati restano intatti.** Vivono solo sull'iPhone, nella memoria del browser. Niente cambi di chiavi o formato. Se una tappa ha bisogno di un dato nuovo, aggiungilo come facoltativo con un valore predefinito e verifica che un backup vecchio si importi ancora.
2. **Se disegno e app si contraddicono sul funzionamento, vince l'app.** Segnala la differenza e chiedi.
3. **Nessuna funzione sparisce.** Vedi "Funzioni non disegnate" in `SCHERMATE.md`.
4. **Indirizzo e origine della PWA non cambiano**, altrimenti l'iPhone non ritrova i dati.

Prima della tappa 1 ricorda a Giuseppe di esportare un backup.

## Decisioni già prese

- **Obiettivi** è una Pocket separata dai Risparmi. Se oggi l'app li tiene insieme, proponi come passare senza perdere i saldi, e chiedi prima di farlo.
- **Percentuale di risparmio** = (stipendio − spese fisse − buste − Pocket con quota) ÷ stipendio.
- **Il viola resta il colore dell'app.**
- **Rate** è grafite, per non confondersi con Vita. Se l'utente ha già scelto un colore per una busta, tieni il suo.

## Linguaggio visivo

- **Titolo che risponde.** Ogni schermata apre con una frase che dà la risposta ("Puoi spendere € 21 al giorno.") e una seconda in corsivo Instrument Serif viola ("Piano con la spesa."). Sono testi calcolati, non fissi.
- **Fondo** `--bg-mesh` sopra `--bg`.
- **Tre card scure**: `--card-viola` (numero principale, con l'acqua), `--card-prugna` (previsioni e andamento), `--card-notte` (calendario, giorni, liste da spuntare). Tutto il resto è `--card-vetro`.
- **Numeri** in Space Grotesk con `tabular-nums`. Testo in Inter. Mai sotto i 12 px, meglio 13.
- **Lime** `--spark`: solo cose positive e progressi. Mai per la scheda attiva (bianca) o per i giorni in cui si spende di più (`--spesa-alta`, rosa).
- **Arancione**: solo "sopra la stima", sempre con una parola accanto.
- **Vasi**: il livello è quello che RESTA nella busta. Le vecchie barre mostravano lo speso: qui il verso è opposto.
- **Aree di tocco** di almeno 44 px. Barra in basso staccata dal bordo: aggiungi `env(safe-area-inset-bottom)` alla sua distanza e allo spazio in fondo alla pagina.

## Movimento

- Acqua: si increspa al tocco, spruzza quando cambia il livello. Si ferma fuori schermo e con l'app in background. Una sola acqua per schermata.
- Cifra principale: scorre al nuovo valore in 700 ms, `ease-out` cubico.
- Vasi e barre: `--t-livello` con `--ease-molla`.
- Pulsanti: scala 0,96 alla pressione.
- Pannelli dal basso: `--t-base`. Focus dentro il pannello, chiusura con X, tocco fuori ed Esc, focus restituito alla fine.
- Con "Riduci movimento" tutto passa subito allo stato finale e l'acqua resta ferma.

## Accessibilità

- Il grafico da trascinare è un `input type="range"` trasparente sopra il disegno, quindi funziona anche da tastiera e con VoiceOver (`aria-valuetext`). Nei prototipi manca l'anello di focus: aggiungilo.
- I vasi e le celle del calendario sono pulsanti con nome e importo leggibili.
- Conferme e annulla in un elemento `role="status"`.

## Tappe

1. **Base**: `tokens.css`, caratteri nel progetto e nella cache offline, fondo, barra in basso, titolo, card, pulsanti, pannello dal basso, messaggio con Annulla.
2. **Home**, con `Acqua` e `calcoli.js`.
3. **Nuovo movimento.**
4. **Movimenti e Storico.**
5. **Spese fisse, Obiettivi, Pocket, Prestiti.**
6. **Imposta, Com'è andata, Inizia il mese.**
7. **Schermate non disegnate**: Benvenuto, Come funziona, Backup, pannello abbonamento, con gli stessi componenti.
8. **Pulizia**: via gli stili non più usati, controllo offline e su iPhone.

## Fatto quando

- Test e build passano, nessun errore in console.
- A 390 px la schermata corrisponde all'immagine, e regge a 375 e 430 px senza scorrere di lato.
- Funziona con mese appena iniziato, zero movimenti, busta a tetto 0, importi con i centesimi e oltre € 1.000, nomi lunghi.
- Ogni azione che muove soldi si può annullare.
- L'app si apre offline con i caratteri giusti.
- Dopo l'aggiornamento i dati di prima ci sono tutti.

## Fuori da questo lavoro

Collegamento ai Comandi Rapidi, Apple Pay e widget: arrivano dopo. Non aggiungere servizi online. Tieni però "aggiungi una spesa" in una funzione sola, riusabile.
