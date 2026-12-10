# Note per l'integrazione · Redesign "Viola" (dicembre 2026)

Questo redesign riprende le quattro schermate di prova che ti sono piaciute (card viola accesa, barra lime, numeri in Space Grotesk) e le applica a tutte le 31 schermate di oggi. Contenuti, testi e flussi sono quelli delle schermate attuali: cambia solo il look.

| File nel canvas | Cosa contiene |
|---|---|
| `tokens.css` | Tutte le variabili, con gli **stessi nomi** di `design-system/tokens.css` più qualche nome nuovo (`--spark`, `--surface-toast`, `--type-*`, `--font-display`). In fondo ci sono gli alias dei nomi vecchi. |
| Pagina **Schermate** | Home, Nuovo (con il tastierino funzionante), Movimenti, Storico, Imposta, Spese fisse, Prestiti (tocca un nome per aprirlo), Obiettivi, Com'è andata, Inizia il mese |
| Pagina **Pannelli e varianti** | Pannello Pocket (Metti, Prendi e Correggi si possono toccare), Nuovo vuoto, Rimborso in una busta e in una Pocket, Presto io e Mi presta, Home con il toast, pannello della busta, Spese fisse Anno, pannello dell'abbonamento, Prestiti con una persona aperta, i due pannelli degli obiettivi, Come funziona, Backup, Benvenuto |
| Pagina **Componenti e token** | Colori, tipografia, stati delle buste, chip, righe, pulsanti (normale, premuto, disattivato), controlli, tastierino, toast, tab bar, pannello, consiglio |

---

## 1 · Le scelte principali

- **La card principale è viola acceso (`#5B32D6`)**, non più viola notte. Era la card scura "che pesa" del brief: adesso è sempre il colore dell'app, ma più leggera, con un cerchio decorativo appena più chiaro. Compare dove c'è il numero principale: Home, Storico, Prestiti, Com'è andata e "Vanno in Risparmi" in Inizia il mese.
- **La card della Pocket in Spese fisse resta chiara**, come ti piace adesso: bianca, con il saldo grande, la barra divisa e i due importi.
- **Lime (`--spark`) solo sopra il viola**: la barra dello speso nella card principale, la curva dello Storico, il check e "Annulla" del toast. Non si usa mai su fondo chiaro, dove non avrebbe abbastanza contrasto.
- **Sfondo lavanda chiarissimo (`#F5F2FC`)** al posto del grigio caldo, così il viola non stride con il fondo.
- **Numeri in Space Grotesk** (titoli, importi, tastierino), **testo in Inter**. Sono entrambi SIL OFL e si possono tenere sul tuo server come oggi Geist. Nell'importo grande i centesimi sono al 55%.
- **Un solo rientro**: le card stanno a 20 px dal bordo e i titoli di sezione a 24 px (4 px di rientro ottico, come chiede R29).
- **Le righe stanno su una riga sola**: titoli e sottotitoli lunghi finiscono con i puntini, mai a capo. Le uniche eccezioni sono il sottotitolo doppio di Acqua e Gas e i testi descrittivi (consiglio, Come funziona).

## 2 · Buste

- La barra **si riempie con lo speso**. La tacca scura segna il giorno del mese (77% al giorno 24 di 31); sulla card viola la tacca è bianca.
- **Sopra la stima**: barra tutta arancione, importo arancione, tile arancione e la riga "+ € 8 sopra la stima". Il nome resta nero e la parola accompagna sempre il colore.
- **Vicina alla tacca**: stessa barra viola. Lo stato si legge dalla posizione della barra rispetto alla tacca, senza un colore in più (nella pagina Componenti c'è l'esempio).
- Nella griglia di Nuovo la busta scelta ha il bordo viola e lo sfondo lilla; un residuo negativo è arancione.

## 3 · Interazioni (invariate, con qualche dettaglio nuovo)

- **＋ centrale**: quadrato arrotondato (r 20) rialzato di 26 px, con un anello del colore dello sfondo che lo stacca dalla tab bar.
- **Tastierino come Revolut**: le cifre sono euro, la virgola apre i decimali (al massimo 2) e il "0" iniziale è grigio. Nel mockup *06 · Nuovo, Spesa* funziona davvero: prova a scrivere un importo e a cambiare busta, la pillola dell'effetto e il pulsante si aggiornano.
- **Pannelli dal basso**: raggio 30, maniglia 40 × 5, X in un cerchio lavanda. Salgono e scendono in 220 ms come oggi.
- **Toast**: l'unico elemento scuro dell'app, con il check lime e "Annulla" sottolineato.
- **Prestiti**: tocchi un nome e la card si apre sul posto con il bordo viola; ne resta aperta una sola alla volta.
- **Pulsante premuto**: `--accent-press` e scala al 98%; i pulsanti bianchi diventano `--surface-press`.

## 4 · Colori dei tipi di spesa fissa

Blu `#2E62C9` (Inevitabili), ambra `#C27A00` (Rate) e lilla `#A57BEA` (Abbonamenti). Si vedono nel pallino accanto al titolo del gruppo, nella barra divisa e nel quadratino della data di ogni voce, che è colorato del suo tipo.

## 5 · Accessibilità

Tutti i testi superano 4,5:1. Gli unici che ci arrivano di poco sono le etichette `--text-faint` sullo sfondo (4,7:1), che uso solo per segnaposto e valori spenti. Le aree di tocco sono di almeno 44 px. L'arancione e il verde si distinguono anche in scala di grigi e c'è sempre una parola accanto. Il movimento rispetta "Riduci movimento".

## 6 · Cosa ho dedotto io

- "Vicina alla tacca" non ha una regola scritta nei documenti: l'ho resa senza un colore nuovo, così non si aggiunge una regola che non esiste.
- In Inizia il mese i giroconti sono righe da spuntare con "Giroconti fatti: 2 di 6", come dice `04-schermate.md` (nello screenshot erano un elenco semplice).
- Le icone sono Lucide disegnate a mano nei mockup. Nell'app usa `lucide-react` con gli stessi nomi: `tram-front`, `coffee`, `shopping-basket`, `shopping-bag`, `house`, `repeat`, `piggy-bank`, `plane`, `gift`, `tag`, `hand-coins`, `gamepad-2`, `receipt`, `zap`, `lightbulb`, `key-round`, `wifi`, `droplet`, `flame`, `music`, `landmark`, `credit-card`.

## 7 · Movimenti e Storico (seconda versione)

- **Colore della busta**: ogni busta ha un colore suo, preso da una tavolozza di 10 (`--pal-*`), che si usa nei quadratini, nelle barre e nei filtri. L'arancione resta riservato a "sopra la stima".
- **Movimenti**: il calendario del mese è colorato in base a quanto hai speso ogni giorno (i giorni futuri sono tratteggiati, oggi ha un anello). Sotto c'è la barra che divide lo speso tra le buste e i filtri con l'importo. Con un filtro attivo il calendario e l'elenco mostrano solo quella busta e compare la riga "‹Busta›: speso € X di € Y · resta € Z". Le spese d'impulso hanno l'etichetta "impulso", gli addebiti automatici l'icona ripeti, e ogni giorno ha una mini barra proporzionale al totale.
- **Storico**: i mesi sono una striscia con mini barre e la linea della stima (al posto del selettore e del grafico "Ultimi 6 mesi"). La curva della card viola mostra anche il ritmo della stima e quanto sei sopra o sotto. I numeri chiave stanno in una griglia 2 × 2. In "Dove sono andati" ogni barra è lunga quanto la stima della busta (sulla stessa scala per tutte), il riempimento è lo speso e la tacca segna la stima. La % di risparmio è una linea dentro "Tutto lo stipendio".

## 8 · Il colore della busta si sceglie

- Lo scegli nel **pannello della busta in Imposta**, sotto il tetto: 10 cerchi (5 × 2), quello scelto ha un anello e il segno di spunta, e a destra c'è il suo nome. Sotto c'è l'anteprima della riga come la vedrai in Home. Il pulsante del pannello ora si chiama **Salva**, perché salva il tetto e il colore insieme.
- La tavolozza è fissa e non c'è un selettore libero: ogni colore ha già una tinta e un testo che superano 4,5:1, e nessuno può confondersi con l'arancione di "sopra la stima".
- Il colore non porta mai l'informazione da solo: restano sempre il simbolo o l'iniziale e il nome.
- Nell'app basta salvare sulla busta il nome del colore (`colore: "Rosa"`) e scrivere sulla riga `style="--busta: var(--pal-rosa); --busta-soft: var(--pal-rosa-soft); --busta-text: var(--pal-rosa-text)"`: i componenti usano solo `--busta*`.
- Colori predefiniti: Vita Viola, Rate Lilla, Casa Blu, Trasporti Verde acqua, Spesa Rosa, Shopping Ocra. Una busta nuova prende il primo colore non ancora usato.

## 9 · La schermata ＋ (Nuovo), versione definitiva "B · Calcolatrice"

- **In alto**: X, poi la **pillola scura con il tipo** (Spesa ▾) che apre un menu con Spesa / Rimborso / Prestito, e a destra "Oggi". Sostituisce le tre linguette sempre visibili.
- **Importo** grande (72 px) al centro, con i centesimi al 50%; il cursore prende il colore della busta. In Rimborso compare "+" davanti.
- **Pillola dell'effetto** sotto l'importo, tinta della busta: "Vita: restano € 56,50", "Spesa: sfori di € 20,50" (arancione), "Vita: torna a € 81,50", "Risparmi: sale a € 1.252,50", "Elisa ti dovrà € 12,50", "Dovrai € 12,50 a Elisa".
- **Fila che scorre** con le buste (anello che mostra quanto è speso, iniziale, "restano € X"). Quella scelta si riempie del suo colore. In Rimborso la riga del titolo ha l'interruttore Busta / Pocket; in Prestito Presto io / Mi presta e in fondo alla fila "+ Persona".
- **Una riga**: "Aggiungi una nota" (o "Nota (es. reso Zalando)", "Motivo (es. monete Homescapes)") e **D'impulso** (solo per le spese; acceso = ambra).
- **Tastierino** senza sfondo sui tasti, alto 56 px.
- **Salva** nel colore della busta (viola per prestiti); con importo 0 è disattivato e dice "Scrivi un importo".
- Le schermate *06, 07, 08, 09, 10, 11* ora usano questa versione. Le altre proposte (A e C) restano nella pagina "Nuovo: tre proposte" solo come storico.
