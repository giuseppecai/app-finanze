# 04 · Schermate

Viewport di riferimento: **iPhone, 390 × 844**. Tutte le schermate devono funzionare anche a 375 px di larghezza. Il mockup di ogni schermata è in `design/mockups/` (nome tra parentesi).

## Da dicembre 2026 · buste come stime (R29–R31)

Dove le sezioni sotto dicono altro, vale questo:

- **Home, grafica Viva (R36–R37), vale questa**: in alto la data e "Stipendio tra N giorni" (o "Chiudi il mese"); titolo "Puoi spendere € 28 al giorno. *Piano con la spesa.*"; campo **Scrivi una spesa**; card con l'acqua **Liberi da spendere** e il conto Budget, Speso, impegnate; **Se continui così** con il grafico da trascinare; **Buste** come vasi (tocco → dettaglio, movimenti, "Copri da…"; "Prendi dai Risparmi" se il mese è sopra la stima); **In arrivo** (bollette con la tua quota e "da registrare"); quattro riquadri verso Pocket, Spese fisse, Obiettivi, Prestiti; il proposito.
- **Pocket** (`/pocket`), grafica Viva, vale questa: "Da parte hai € 1.649. *Risparmi in vista.*" (somma dei saldi di Revolut, Obiettivi compresi); card con l'acqua della Pocket scelta (parte sul totale, movimenti del mese o quota mensile; per Risparmi il totale con i prestiti, R31); riquadri colorati: tocco → pannello Metti / Prendi / Correggi, Spese fisse e Obiettivi aprono la loro pagina; Prestiti da riavere; **Nuova Pocket** in fondo.
- **Spese fisse**, grafica Viva, vale questa (R32): "€ 55 da pagare. *I soldi ci sono.*" (o "Tutto pagato. *A posto fino al 27 novembre.*"; Anno: "€ 6.834 in un anno. *Li usi ancora tutti?*"); "N voci" e **+ Aggiungi** in alto; Mese / Anno; card con l'acqua (saldo, Correggi, Questo mese, Per dopo, affitto); "Li usi ancora tutti?"; **Da pagare** (la spunta apre Registra con l'importo vero; sulla riga già registrata apre il movimento); i tre gruppi con le barre (tocco → pannello, Pausa sugli abbonamenti); la persona con cui dividi.
- **Obiettivi**, grafica Viva, vale questa (R34, R35): "Videogioco: ci sei *a marzo.*"; card con l'acqua dell'obiettivo scelto; "Metti € 10" e "Prendi € 10" (pannello compilato, importo e provenienza modificabili), L'ho comprato, Modifica (con Elimina); **La lista** (tocco → lo sceglie) con il saldo da avere su Revolut e il prossimo giroconto; **Metti un po' di più** con il cursore; **Nuovo obiettivo** nella pagina (nome, costo, mese); Completati.
- **Prestiti**, grafica Viva, vale questa (R9, R31): "Ti devono € 55. *Quasi tutti da Mamma.*" (se una persona ha almeno il 70%); card "Da riavere" con la barra per persona; una card per persona (la prima aperta) con le voci dalla più vecchia e "Quanto ti ha restituito?"; dopo Registra il messaggio con Annulla e "Rimetti in Risparmi"; **Nuovo prestito**; Prestiti chiusi. Se devi tu, "Devi € X. *Tutti a Elisa.*".
- **Home di prima** *(superata)*: intestazione "Dicembre · Giorno 12 di 30". Card scura **"Speso questo mese € 556,35 · stima € 500"** (centesimi piccoli), sotto una riga sola: "€ 56,35 oltre la stima · 3 buste sopra" (o "N buste sopra la stima, il totale è dentro", o "Tutte le buste dentro la stima"); in fondo "Stipendio tra N giorni" e, se lo speso supera la stima, "Prendi dai Risparmi →" (apre Prendi su Risparmi). Titoli di sezione tutti con lo stesso rientro (4 px dal bordo delle card); nelle buste sopra la stima il nome resta nero, arancione solo importo, barra e nota. Niente Confronta, niente "Puoi ancora spendere", niente riquadri del ritmo. Poi il proposito, le **Buste** in un'unica card ("€ 168 di € 60", barra che si riempie, arancione sopra la stima), **Spese fisse da pagare** (prossime 5 scadenze del mese con data e importo, "Tutte le spese fisse ›"), **Pocket** (con **Obiettivi** dopo Risparmi, R34: tocco → la lista; saldo, "dicembre: + € 200 − € 100", tocco → pannello Metti / Prendi / Correggi con i movimenti del mese e "Annulla" sull'ultimo; Spese fisse apre la sua pagina; Prestiti da riavere).
- **Benvenuto**, grafica Viva: tre passi con la stessa intestazione ("Le tue buste. *€ 700 al mese.*", che cambia mentre modifichi), una barra per passo. Buste con le righe di Imposta (cursore, importo esatto, colore, simbolo; niente Togli), abbonamenti uno per card, saldi delle Pocket. "Inizia il mese" porta a `/inizio`.
- **Come funziona**, grafica Viva: "Cinque passi, *uno stipendio alla volta.*", i passi in una card scura, sotto i nomi.
- **Backup**, grafica Viva: il titolo dice quando hai fatto l'ultimo ("Ultimo backup *9 giorni fa.*" o "Nessun backup. *Fallo adesso.*"). Esporta in evidenza, Importa sotto, con conferma prima di sostituire i dati.
- **Pannelli delle spese fisse** (abbonamento, bolletta, pagamento): stessi campi e stesse funzioni, con i componenti Viva.
- **Imposta**, grafica Viva, vale questa: "€ 700 al mese *divisi in 6 buste.*" (con modifiche: "+ € 20 rispetto a prima."); la pillola "Stipendio il 27" sceglie il giorno d'inizio; striscia con i colori delle buste. Tocco su una busta = si apre lì: − e + di € 5, cursore, importo esatto, colore (salvato subito), simbolo, Togli la busta. Le altre modifiche si salvano dalla barra in basso, che dice cosa spostare su Revolut. Poi la card "Il 27 si riparte", **Conti su Revolut** (Pocket, Spese fisse, Obiettivi, Prestiti: aprono la loro pagina), Conti e carte, Backup (Esporta, Importa), Come funziona. Nome, simbolo e "togli" di una Pocket stanno nel pannello della pagina Pocket.
- **Com'è andata** (`/chiudi`), grafica Viva, vale questa (R29): "Novembre è finito. *€ 251,50 sotto la stima.*" (prima dell'ultimo giorno: "Novembre, finora."); card con speso, percentuale e presi dai Risparmi; busta per busta con le barre dallo zero (arancione sopra la stima); "Ti eri detto" con Fatto / A metà / No; dove potevi spendere meno; Alza / Tieni; il proposito nuovo.
- **Inizia il mese** (`/inizio`), grafica Viva, vale questa (R29): "Inizia dicembre. *Prima metti da parte.*" (oltre lo stipendio: "Così non bastano.", avvisa e non blocca); card con l'acqua "Vanno in Risparmi"; stipendio; Spese fisse; buste; Pocket e obiettivi con − e + (tocco sull'importo = lo scrivi); giroconti da spuntare. Se ne mancano: "Mancano 7 giroconti", Li completo / Inizia lo stesso.
- **Com'è andata di prima** *(superata la grafica)* (`/chiudi`): card "Rispetto alla stima + € 56 su € 500", "Sopra la stima in 3 buste (+ € 131), sotto in 3 (− € 75)", "Presi dai Risparmi …"; **Busta per busta** con barra divergente (arancione sopra, verde sotto); **Dove potevi spendere meno** (2 spese più grandi per busta sopra la stima); proposito e suggerimenti sul tetto; "Continua: inizia gennaio".
- **Inizia il mese di prima** *(superata la grafica)* (`/inizio`): una schermata. Stipendio, riga **Spese fisse del mese** (nella Pocket + dallo stipendio, tocco → Spese fisse), **Stima per busta** con stepper e "a dicembre € X", **Pocket con quota**, card scura "Vanno in Risparmi € X" con la somma, **Giroconti su Revolut** da leggere, "Inizia gennaio".
- **Spese fisse di prima** *(superata la grafica)* (R32): interruttore **Mese / Anno**. Mese: card chiara "Pocket Spese fisse" (saldo grande, "Correggi" in alto a destra, barra "Questo mese / Per dopo" con i due importi, "Per le prossime scadenze: …", "Dallo stipendio, a parte: …"), la riga della persona con cui dividi, una barra divisa per tipo, poi i gruppi **Inevitabili** (blu), **Rate** (ambra), **Abbonamenti** (lilla) con "€ X al mese" e le voci (data, nome, frequenza o conto, stato; le rate con "Mancano N rate · € X"). Anno: "In un anno € X · circa € Y al mese", barra e tre totali, frase sugli abbonamenti, poi Abbonamenti dal più caro, Rate con quanto manca, Inevitabili. Nel pannello di un abbonamento: **Che tipo è?** (Inevitabile / Rata / Abbonamento, proposto dal nome) e, per le rate, **Ultima rata** (facoltativa).
- **Imposta**: senza "Riserva delle carte".
- **Obiettivi di prima** *(superata la grafica)* (R34): card viola con il giroconto del prossimo mese e il saldo della Pocket Obiettivi (R35), la lista, "+ Nuovo obiettivo", i completati. Pannello: Metti (Regalo, Budget, Risparmi) / Prendi (Budget del mese o Risparmi), L'ho comprato, Modifica, Elimina. In Inizia il mese un − € + per ogni obiettivo; nel Rimborso l'interruttore Busta / Pocket / Obiettivo.

- **Nuovo (＋), grafica Viva, vale questa**: X e interruttore **Spesa / Rimborso / Prestito**; importo grande; sotto l'effetto ("Vita: restano € 56,50") e la **data**; per Rimborso "In una busta / In una Pocket / Obiettivo" e per Prestito "Presto io / Mi presta"; la scelta con i **vasi**, il cui livello cambia mentre scrivi (euro interi per difetto, l'importo esatto è nell'effetto; oltre 6 buste, o 4 tra Pocket e persone, la fila scorre; in fondo alle persone "+ Persona"); nota e "D'impulso"; tastierino; Salva. Dopo Salva la schermata si chiude e il messaggio ha **"Annulla e correggi"** (spese, rimborsi, entrate, prestiti): toglie il movimento e riapre il modulo com'era.
- **Nuovo di prima** *(superata la grafica)*: una sola struttura per Spesa, Rimborso e Prestito. In alto il tipo, poi l'importo, poi data ed effetto ("Regali: sfori di € X", "Mamma ti dovrà € X"). Poi la sezione con il titolo a sinistra ("In quale busta?", "In quale busta torna?", "In quale Pocket?", "A chi lo presti?", "Chi ti ha prestato?") e, a destra sulla stessa riga, un interruttore piccolo (Busta / Pocket per il rimborso, Presto io / Mi presta per il prestito). Sotto la griglia di buste, Pocket o persone, un campo testo (Nota, "Nota (es. reso Zalando, cashback)", "Motivo (es. monete Homescapes)") con "D'impulso" solo per le spese, il tastierino e Salva, che senza persona dice "Scegli a chi lo presti". Nessun riquadro informativo né riga di spiegazione.

## Navigazione

Barra in basso (solo su Home, Movimenti, Storico, Imposta): pillola scura con soli simboli, i nomi restano per VoiceOver:

| Voce | Va a |
|---|---|
| Home (casetta) | Home |
| Movimenti | Movimenti |
| **＋** (cerchio pieno accento, rialzato) | Inserimento rapido |
| Storico | Storico |
| Imposta | Modifica buste e impostazioni |

Le altre schermate (Inserimento, Chiusura, Inizio, Prestiti, Abbonamenti) si aprono a tutto schermo con un pulsante indietro/chiudi in alto a sinistra.

Rotte (`HashRouter`): `/`, `/nuovo`, `/movimenti`, `/storico`, `/imposta`, `/chiudi`, `/inizio`, `/prestiti`, `/bollette` (Spese fisse; `/abbonamenti` e il vecchio `/casa` rimandano qui), `/benvenuto` (onboarding). `/nuovo` accetta parametri `?tipo=spesa|rimborso|prestito&importo=1240&nota=...&carta=quotidiano|extra` (usati da Confronta e, in futuro, dall'inbox).

---

## 1 · Home (`Main.dc.html`)

Dall'alto:
1. **Intestazione**: nome del periodo ("Novembre") e sotto "Stipendio tra 8 giorni · 27 ott – 26 nov". Nessun pulsante di modifica: si modifica solo dalla scheda **Imposta**.
2. **Card scura**:
   - "Puoi ancora spendere", importo grande (R3: € 174);
   - se almeno una busta da spendere è sforata, **"Buste sforate: − € X · Copri da Risparmi →"** (R28): apre il pannello "Copri da Risparmi" (busta proposta = la più sforata, importo = quanto le manca, "Risparmi € A → € B", nota del giroconto su Revolut, pulsante "Copri € X in ‹busta›");
   - sotto, solo se non è zero, **"Da assegnare: € X · Assegna →"** (R26): apre il pannello "Assegna a una busta" (scelta busta, importo proposto = tutto, pulsante "Metti € X in ‹busta›");
   - a destra, sulla stessa riga, pulsante pillola **Confronta** (apre il pannello del Confronta);
   - riga in basso: se è ora di chiudere (R2) il link "Stipendio arrivato? Chiudi il mese →", altrimenti "Ultimo confronto con Revolut: 3 giorni fa" (o "Mai confrontato").
Tre sezioni con titolo grande e una riga di spiegazione, ognuna con un aspetto diverso:
3. **Da spendere** ("Le buste per le spese di tutti i giorni"): un'**unica card** con una riga per busta (filetti tra le righe, come gli elenchi di Imposta). Ogni riga: nome, residuo, "di € tetto" (o "oltre il tetto"), barra. Tocco → Movimenti filtrati per quella busta.
4. **Messi da parte** (Pocket): Risparmi, salvadanai delle voci fisse e **Spese fisse** (riga che apre `/bollette`, con "N da registrare questo mese" o il prossimo addebito automatico). Bollette e abbonamenti non sono tra le buste (R16): Home ha solo **Buste** e **Messi da parte**.
5. **Obiettivi** ("dentro Risparmi", R27), tra le buste e Messi da parte: una riga per obiettivo aperto, con simbolo su verde chiaro, nome, "€ 20 di € 80", barra **verde che si riempie** verso il traguardo e lo stato ("€ 15 al mese fino a marzo 2027", "Raggiunto: puoi comprarlo", "Scaduto…"). Tocco → schermata Obiettivi con l'obiettivo aperto. Le righe stanno in un'unica card; sotto, il link verde "+ Nuovo obiettivo" (senza obiettivi, al posto della card una riga tratteggiata "Metti da parte per qualcosa"). Se i Risparmi non bastano per i prenotati, avviso ambra. Nella card Messi da parte, Risparmi dice "di cui € X negli obiettivi" e apre la schermata Obiettivi.
6. **Messi da parte** ("Le Pocket su Revolut", totale a destra): riquadro lilla, barra divisa in tonalità (Risparmi in accento, gli altri salvadanai in viola chiaro), elenco con importi; ultima riga "Prestiti da riavere · € 55 ›" → Prestiti (nascosta se 0; con debiti aperti aggiunge "· devi € Y"). Bollette qui non compare.

**Pannello Confronta** (bottom sheet): sottotitolo con la data dell'ultimo confronto, campi importo in tre gruppi — **Buste** (Budget del mese), **Carte** (Quotidiano, Extra), **Pocket** (tutte quelle di "Messi da parte", ognuna con "nell'app € X" sotto il nome), riga "Su Revolut € X · Nell'app € Y", riquadro esito secondo R5 con le azioni. Al primo confronto: calibrazione della riserva.

## 2 · Inserimento rapido (`NuovaSpesa.dc.html`)

- In alto: chiudi (X) · selettore **Spesa / Rimborso / Prestito** · pulsante data (icona calendario, default oggi).
- Etichetta di provenienza (solo se arriva dall'inbox Apple Pay): "Da Apple Pay · ‹esercente› · ‹carta›". In modalità Rimborso: "Reso, cashback o soldi restituiti".
- **Importo** grande (con "+ " davanti in Rimborso) e sotto una riga di feedback live:
  - Spesa: "‹Busta›: restano € X dopo questa spesa" oppure, in arancione, "‹Busta›: sfori di € X — puoi spostare soldi da un'altra busta";
  - Rimborso: "‹Busta›: torna a € X" (colore accento);
  - Prestito: "‹Persona› ti dovrà € X".
- Rimborso: sopra la griglia un selettore **In una busta / In una Pocket** (R4); con "In una Pocket" la griglia mostra le Pocket (tranne Spese fisse) con il saldo, la riga di feedback dice "‹Pocket›: sale a € X" e il pulsante "Rimborso di € X in ‹Pocket›".
- Spesa/Rimborso: **"In quale busta?"** griglia 3 × 2 (nome breve + residuo; residuo negativo in arancione), ordinate per uso (R12).
- Prestito: **"A chi lo presti?"** pulsanti persona con "ti deve € X" + "+ Persona" (crea al volo, chiede solo il nome) e riquadro informativo "Non è una spesa: non tocca le buste. Dopo il salvataggio sposta € X da Risparmi a Quotidiano."
- Campo **Nota** (in Prestito si chiama **Motivo**, placeholder "es. monete Homescapes").
- **Tastierino** 3 × 4 come Revolut: 1–9, **virgola**, 0, cancella (R1). Senza niente digitato l'importo è uno "0" grigio.
- Pulsante principale: "Salva € 4,80 in Vita" / "Rimborso di € 4,80 in Vita" / "Presta € 4,80 a Mamma". Disabilitato con importo 0.
- Usata anche per **modificare** un movimento esistente (da Movimenti): stessi campi precompilati + pulsante "Elimina movimento" in fondo.

## 3 · Movimenti (`Movimenti.dc.html`)

**Grafica Viva, vale questa.** "Hai speso € 448,50. *Soprattutto in Vita.*" (con una busta scelta: quanto resta o di quanto sei oltre). La pillola in alto dice il giorno del mese e, toccata, cambia mese. Sotto: Cerca (tutti i mesi, R19), calendario aperto sulla settimana in corso con "Tutto il mese" (i mesi passati si aprono interi), barra divisa e un pulsante per busta con lo speso, una card per giorno. Giorno e busta filtrano insieme totale ed elenco; il filtro resta tornando da un movimento. Le spese sono senza segno, le entrate con il +; la carta si scrive solo se è Extra. Al giorno, D'impulso e Automatici stanno solo nello Storico.

Versione di prima:


- Intestazione: "Movimenti", riepilogo "Speso € 448,50 · 16 spese", selettore periodo ("27 ott – 26 nov", apre l'elenco dei periodi).
- **Filtri** a pillola, scorrevoli: Tutte, poi le buste (nome breve). Con una busta selezionata compare una riga "‹Busta›: speso € X di € Y · resta € Z". Il filtro arriva anche dalla Home (`/movimenti?busta=id`).
- Lista **raggruppata per giorno** (Oggi, Ieri, "Lunedì 16 novembre"), con il totale del giorno. Riga: iniziale della busta in un quadratino, nome/nota, "‹Busta completa› · ‹Carta›" (+ "· auto" per gli abbonamenti), importo ("− € 24,00"; entrate "+ € 1,12" in colore accento). Prestiti e restituzioni compaiono con l'iniziale della persona e "Prestito · ‹Persona›".
- Tocco su una riga → Inserimento rapido in modalità modifica.

Movimenti di esempio (periodo Novembre): 19 Pranzo con colleghi (Vita, 22) · 19 Conad (Spesa, 24) · 18 Aperitivo (Vita, 24) · 17 Interessi conto risparmio (entrata +1,12) · 16 Cinema (Vita, 18) · 15 Prime (Rate, 5, auto) · 15 Treno Roma – Capaccio (Trasporti, 46) · 14 Zalando (Shopping, 45) · 12 Cena fuori (Vita, 42) · 12 Disney+ (Rate, 6, auto) · 10 Lampadine e prese (Casa, 38) · 8 Carrefour (Spesa, 34) · 6 Detersivi e casa (Casa, 25) · 5 Caffè della settimana (Vita, 25) · 5 Spotify (Rate, 8,50, auto) · 3 ATAC (Trasporti, 16) · 1 Rata iPhone (Rate, 70, auto).

## 4 · Storico (`Storico.dc.html`)

**Grafica Viva, vale questa.** La frase in alto risponde: "Vai piano, e va bene." (sotto il ritmo della stima), "Stai correndo un po'." (sopra il ritmo), "Hai passato la stima.", oppure "A ottobre € 604." per un mese chiuso; sotto, quanto manca o avanza rispetto alla stima. Poi: 6 mesi in colonna (arancioni quelli sopra la stima); "Speso a novembre" con la curva da trascinare contro il ritmo; sei numeri (al giorno, media degli altri mesi chiusi, d'impulso, automatici, giorno più caro, risparmiato); "Dove sono andati" (tocca una busta per i suoi movimenti); "Quando spendi" (tocca un giorno); "Tutto lo stipendio"; "Quanto metti da parte" negli ultimi mesi; proposito; Alza / Tieni. Per un mese chiuso senza movimenti mancano la curva e i numeri presi dai movimenti.

Versione di prima:


- Sottotitolo "Ultimi 6 mesi · ogni mese va dal 27 al 26".
- **Grafico a barre** dei 6 periodi più recenti (spesa totale), linea tratteggiata = somma dei tetti. Barre sopra il budget in arancione chiaro (selezionata: arancione pieno), altre viola chiaro `--accent-3` (selezionata: accento), periodo in corso tratteggiato. Le barre sono pulsanti: tocco → seleziona il periodo. Legenda sotto: "– – Budget € 700", "■ Sopra il budget".
- In alto nella card: nome del periodo selezionato e "€ speso di € 700".
- **Tabella** del periodo selezionato: Busta · Messo · Speso · Avanzo (in corso: Resta) + riga Totale (R11). Nomi completi.
- **Segnalazione** (R6, suggerimento tetto) con link "Modifica le buste →".

## 5 · Chiusura del mese (`ChiusuraMese.dc.html`)

- Titolo "Chiudi ottobre" + intervallo "27 settembre – 26 ottobre". Indicatore a 3 passi (Rivedi · Avanzi · Assegna).
- Card "Com'è andata": avanzo totale e una riga per busta (+/−).
- "Cosa fai con i € 96?": 3 opzioni radio (R6), con dettaglio sotto il titolo. Se netto ≤ 0, al posto delle opzioni il messaggio di copertura da Risparmi.
- Segnalazione suggerimento tetto (se applicabile) con pulsante "Porta il tetto a € 60" → Imposta.
- Con "Tutto in Risparmi" o "Metà e metà" e almeno un obiettivo: card **"Agli obiettivi: dei € X che vanno a Risparmi"** con un campo per obiettivo (proposto vuoto = 0), riepilogo "€ Y agli obiettivi, € Z restano liberi nei Risparmi"; oltre € X avviso e Continua disattivato (R27).
- Pulsante "Continua: assegna lo stipendio" → Inizio del mese.

## 6 · Inizio del mese (`InizioMese.dc.html`)

Percorso a **5 passi** (indicatore "Stipendio · Spese · Pocket · Buste · Giroconti"), con **Indietro** / **Avanti** in basso. Titolo "Inizia dicembre" + intervallo.

1. **Stipendio**: "Quanto è arrivato?", campo "Stipendio arrivato il 27". Avanti solo con un importo valido.
2. **Spese fisse del mese**: elenco di abbonamenti e bollette con la quota di questo mese (R16; tag Abbonamento/Bolletta, frequenza per i non mensili), riga di totale "Abbonamenti e bollette". Sotto, **Uscite fisse** (affitto) a parte, con l'importo modificabile per questo mese. In fondo "In tutto, spese fisse e uscite € X".
3. **Le tue Pocket**: per ogni Pocket di "Messi da parte" (Risparmi, Viaggi, Regali, Spese fisse, altre) il **saldo adesso** da ricopiare da Revolut (precompilato con quello dell'app) e **questo mese**: modificabile per le Pocket con quota (Viaggi, Regali…), calcolato per Spese fisse (al netto di quello che c'è già, "Servono € X, € Y sono già nella Pocket"), "il resto" per Risparmi. "+ Aggiungi una voce fissa". Budget del mese non c'è: le buste si decidono al passo dopo.
4. **Quanto metti nelle buste**: card scura "Ti restano per le buste € X" (= stipendio − giroconto Spese fisse − uscite − quote delle Pocket), sotto ogni busta con lo stepper, partendo dai tetti di Imposta. In fondo "Quello che avanza va a Risparmi € Y" (arancione "Le buste superano lo stipendio di € Y" se negativo). I tetti scelti diventano quelli di Imposta. Sotto "Prima metti da parte", con obiettivi aperti, la card **Obiettivi**: un campo per obiettivo con la quota del mese già calcolata (R27), modificabile o 0; le quote si sottraggono da "Ti restano per le buste" come il risparmio di R21.
5. **Giroconti da fare su Revolut**: con lo stipendio su un altro conto, prima "Lascia su Isybank € X" (nota: affitto, rata…) e "Isybank → Revolut € Y" (R17); poi righe spuntabili (R7) con destinazione, nota e importo; nota sulle carte a € 100. Pulsante "Giroconti fatti: N di M" → con tutto spuntato "Fatto: inizia il mese" (aggiorna i saldi delle Pocket a quelli ricopiati, salva i tetti, crea il periodo, R7) → Home.

## 7 · Imposta (`ModificaBuste.dc.html`, rivista) *(superata la grafica, vedi in cima)*

Stesso aspetto della Home: titoli di sezione grandi, card bianche, simboli colorati. Ordine: card viola, Buste, Il mese, Pocket, Conti e carte, Dati e aiuto. Dove qui sotto si legge "tetto", nell'interfaccia di Imposta è **"stima"** (R29).

- **Card viola**: "Stima al mese nelle buste € 700", sotto "6 buste · vanno nel Budget del mese" (con modifiche: "+ € X rispetto a prima"). Sostituisce la riga "Totale buste".
- **Pocket** (sezione a parte): saldo su Revolut di ognuna, nell'ordine della Home, con **Obiettivi** dopo Risparmi (tocco → la lista, il saldo è la somma).
- **Conti e carte**: Revolut e gli altri conti in un'unica card. **Dati e aiuto**: Backup e dati, Come funziona.

- **Buste**: un'unica card con **un solo elenco** di buste (nessuna distinzione tra da spendere e impegnate). Riga: nome, sotto "In media € X" (R10, arancione "In media € X: tetto basso" se sopra il tetto), stepper − € tetto + (passo 5 €). Poi "+ Nuova busta" (pannello dal basso) e la riga di riepilogo "Totale buste € 700" ("+ € X rispetto a prima"). Nota: "Le modifiche valgono da questo mese."
- **Barra di salvataggio**: compare solo con modifiche alle buste, fissa sopra la tab bar: anteprima del giroconto ("Dopo il salvataggio sposta € X da Risparmi a Budget del mese"), **Annulla** e **Salva le buste**. Se a mese aperto i tetti nel complesso **si abbassano**, la barra dice "Abbassando i tetti si liberano € X: salvando scegli dove vanno" e **Salva le buste** apre il pannello "Dove vanno i soldi liberati?": Risparmi (già scelto), le altre Pocket, o **Budget del mese** (restano "da assegnare", R26). Pulsante "Salva e sposta € X in ‹Pocket›" o "Lascia € X nel Budget del mese".
- **Conti** (un solo gruppo, R17): la card **Revolut** ("Qui arriva lo stipendio" o "Pocket e carte") con dentro **Pocket** (una riga per Pocket con il saldo, tocco → pannello per correggerlo, rinominare o togliere; "+ Nuova Pocket") e **Carte** ("Quotidiano · Extra" e la riserva delle carte). Sotto, gli **altri conti** (Isybank…: "Qui arriva lo stipendio · 1 carta") e "+ Aggiungi un conto". Tocco su un conto → pannello con nome, **Carte** (elenco con "+ Aggiungi una carta" e il cestino), interruttore **"Qui arriva lo stipendio"** (se lo stipendio arriva altrove: "Adesso arriva su Revolut: salvando lo sposti qui") e **Togli il conto**. Nei pannelli di abbonamento e voce fissa (uscita), se ci sono altri conti, c'è **"Si paga da"**; la scelta della carta compare solo per Revolut (Quotidiano/Extra) o per un conto con due o più carte.
- **Il mese**: "Il mese inizia · il 27" (selettore, salva subito) e la riga **"Chiudi novembre e inizia dicembre ›"** (o "Inizia dicembre ›" senza un mese aperto) che apre "Inizia il mese" in qualsiasi giorno. Voci fisse, spese fisse e buste del mese non si ripetono qui: si decidono dentro "Inizia il mese" (dove le voci fisse hanno anche "Modifica" per rinominarle o toglierle).
- **Backup**: "Esporta backup" (con data dell'ultimo) e "Importa backup".

## 8 · Prestiti (`Prestiti.dc.html`) *(superata la grafica, vedi in cima)*

- "Prestiti" · "Escono e rientrano da Risparmi" · pulsante "+ Nuovo" (→ Inserimento in modalità Prestito).
- Card scura: "Da riavere € 55" · "da 2 persone".
- **"Chi ti deve · tocca un nome"**: una card per persona (iniziale, nome, "3 prestiti · dal 23 ott", totale, freccia). **Tocco = apre/chiude la card sul posto** (una aperta alla volta):
  - prestiti aperti dal più vecchio (motivo, data, importo) con anteprima live: "si chiude" (barrato) / "restano € X";
  - campo "Ti ha restituito" + "Tutto" + **Registra**; riga di anteprima ("Ti dovrà ancora € 15. Rimetti € 25 in Risparmi.").
- Dopo Registra: i chiusi spariscono, avviso in basso "Registrati € 25 da Mamma · 2 prestiti chiusi" con **Annulla** (resta finché non si fa un'altra azione o per 8 secondi).
- Stato vuoto: "Nessuno ti deve niente. Tutto in pari."
- In fondo: "Prestiti chiusi · storico ›" (lista semplice dei chiusi, raggruppati per persona).
- **Debiti (R9-bis)**: la card di una persona mostra il **saldo unico**. Saldo positivo: come sopra ("ti deve € X", "Ti ha restituito"). Saldo negativo: "Devi € X" (testo normale, non arancione), voci aperte = debiti, campo "Le hai dato" + "Tutto" + **Registra**, anteprima "Togli € X da Risparmi". La card scura in alto: "Da riavere € X" e, se serve, sotto "Devi € Y".
- Le voci nate da una bolletta mostrano il nome della bolletta come motivo (es. "Luce · novembre", "Gas · metà tua").
- "+ Nuovo" apre l'inserimento in modalità Prestito; un debito a mano si registra dalla stessa modalità con l'opzione "Mi ha prestato lei/lui".

## 9 · Spese fisse (bollette e abbonamenti, R16) *(superata la grafica, vedi in cima)*

Un'unica schermata (`/bollette`; `/abbonamenti` e `/casa` rimandano qui). Si apre dalla riga **Spese fisse** tra i Messi da parte in Home e da Imposta. Schermo intero con chiudi.

- "Spese fisse" · chip "N da registrare" (o "Prossimo: Spotify domani") · "dalla Pocket Spese fisse" · "+ Aggiungi".
- **Card scura**: in grande "Dalla Pocket, questo mese € X" (quello che esce ancora in questo periodo: abbonamenti non ancora scalati, bollette mensili da registrare, periodiche attese ora, tua quota prevista), a destra "nella Pocket € Y" (lo stesso saldo di Home). Sotto: "Restano € Y − X per le prossime scadenze (Acqua, Metro, Prime)" (le voci con soldi accantonati, dalla parte più grande; se negativo, in arancione "Mancano € Z nella Pocket per questo mese") e "Dallo stipendio, a parte: € W" (pagamenti e abbonamenti da altri conti del mese). Il costo medio ("circa € X al mese") sta nella card "Quanto costano in un anno".
- **Con Elisa**: riga con il saldo unico → Prestiti.
- **Questo mese · 27 ott – 26 nov**: abbonamenti con addebito nel periodo (riquadro giorno + mese, "scalato" / "tra N giorni") e bollette del mese (riquadro mese, "registrata il 1 nov" / "da registrare" / "in ritardo"). **Più avanti**: annuali e bollette periodiche dei mesi dopo ("tra N mesi" / "a febbraio").
- Riga: nome, "Abbonamento · ogni mese" oppure "Bolletta · metà, paghi tu" / "solo tua"; per i non mensili una seconda riga "ogni anno · + € 3,16/mese, ne hai € 12" (accantonato) o "tutto nel mese"; a destra l'importo (tua quota per le bollette).
- **+ Aggiungi** → scelta "Abbonamento o rata" (importo fisso, si scala da solo) / "Bolletta" (importo che cambia, la registri tu), poi il pannello relativo.
- Pannello abbonamento: importo, ogni quanto, giorno, prossimo addebito (non mensili, 24 mesi), **Accantona ogni mese** (popup R15), carta, attivo, Elimina, Salva.
- Pannello bolletta: **Registra bolletta** e **Modifica** come in R13, con **Accantona ogni mese** per le periodiche.

## 10 · Onboarding (non c'è mockup — stesso stile)

Al primo avvio, 3 passi brevi:
1. "Le tue buste": conferma tetti (riusa la schermata Imposta).
2. "Abbonamenti": conferma giorni e importi (poi si gestiscono in Spese fisse).
3. "I tuoi salvadanai": saldi attuali di Risparmi e dei salvadanai delle voci fisse (Viaggi, Regali & Imprevisti).
Poi "Inizio del mese" per creare il primo periodo, e suggerimento di aggiungere l'app alla schermata Home se non è in modalità standalone.

---

## Aggiunte M10 · Capire dove vanno i soldi

- **Home**: sotto "Puoi ancora spendere", riga **"Oggi puoi spendere € X"** (o "Oggi: € speso di € quota", "Oggi sei oltre di € X") e **"Questa settimana € Y · la scorsa € Z"** (R20). Se c'è, card chiara **"Il proposito di ‹mese›: «…»"** (R24). La riga Spese fisse dice "È ora di controllare gli abbonamenti" quando serve (R23).
- **Inserimento rapido** (Spesa): pulsante a interruttore **"D'impulso"** accanto alla nota (R22), anche in modifica.
- **Movimenti**: campo **Cerca** sotto l'intestazione. Con almeno 2 caratteri: risultati di tutti i periodi raggruppati per giorno, riepilogo "N movimenti · € T · in M mesi" al posto del riepilogo del periodo (R19). Il selettore del periodo si nasconde durante la ricerca.
- **Storico**: dopo "Dove sono andati", sezione **"Tutto lo stipendio"** (R18): barra divisa in Spese fisse · Pagamenti · Pocket · Buste · Risparmi con legenda e importi, riga "Risparmiato € X · Y% dello stipendio" (con l'obiettivo, R21), andamento della % di risparmio negli ultimi 6 mesi. Poi **"D'impulso"** (R22), **"Quando spendi"** (barre lun–dom, R20) e, se c'è, **proposito ed esito** del mese (R24). Il consiglio sul tetto ha **Alza** e **Tieni** (R25).
- **Chiusura del mese**: in cima, se il mese aveva un proposito, "Com'è andata?" con Fatto · A metà · No. Prima di Continua, il campo **"Una cosa da fare diversamente a ‹mese›?"** (R24). Il consiglio sul tetto ha **Alza** e **Tieni** (R25).
- **Inizia il mese**, passo Buste: in cima il campo **"Prima metti da parte"** (R21); la card scura diventa "Ti restano per le buste" al netto dell'obiettivo; avviso ambra se le buste erodono l'obiettivo.
- **Spese fisse**: card **"In un anno"** con totale, abbonamenti/bollette e gli abbonamenti dal più caro; avviso **"Li usi ancora tutti?"** ogni 6 mesi (R23).
- **Imposta**: riga **"Come funziona"** (gruppo Aiuto) → schermata `/come-funziona`: il modello in 5 righe e il glossario dei nomi (R7 · Nomi). In tutta l'app "voce fissa" sparisce: si dice **Pocket** (con quota) o **Pagamento** (affitto).

### Spese fisse e pagamenti (dicembre 2026)

- I **pagamenti** come l'affitto sono spese fisse: compaiono nella schermata **Spese fisse** (riga con il simbolo, "Pagamento · ogni mese · dallo stipendio", tocco → pannello per cambiare importo, sospendere, togliere) e si creano da **+ Aggiungi → Pagamento**. La card scura somma tutto ("Nella Pocket € X · pagamenti dallo stipendio € Y"); "Quanto costano in un anno" li comprende.
- **Imposta → Il mese** ha la riga **Spese fisse** ("N voci · circa € X al mese") che apre la schermata.
- **Inizia il mese, passo Spese**: un solo elenco (abbonamenti, bollette, pagamenti) in sola lettura, con totale "In tutto". In alto il pulsante **Modifica**: ogni voce diventa toccabile e apre il suo pannello (anche quelle con quota 0 questo mese e quelle sospese), più "Aggiungi una spesa fissa"; **Fine** torna all'elenco. Nessun campo importo sparso nella pagina. Le modifiche valgono da subito (anche per i mesi dopo).
- Al passo **Pocket** "Aggiungi una Pocket" crea solo Pocket.
- Storico, "Tutto lo stipendio": quattro parti (Spese fisse con l'affitto dentro, Pocket, Buste, Risparmi).

## 11 · Obiettivi *(superata da R34, vedi in cima)* (`/obiettivi`, R27 — non c'è mockup, stesso stile)

Schermata a tutto schermo. Titolo "Obiettivi" con la pillola "dentro Risparmi"; sotto "Risparmi € X · prenotati € Y · liberi € Z" (avviso ambra se i liberi sono negativi). Elenco degli obiettivi aperti (stesse righe della Home, dal più vicino alla scadenza), riga tratteggiata "+ Nuovo obiettivo", nota "Una parte dei Risparmi prenotata… Su Revolut i soldi restano in Risparmi". In fondo **Completati** ("Comprato a € 25 · 2 dic").

- **Nuovo obiettivo** (pannello): simbolo modificabile (suggerito dal nome), "Cosa vuoi comprare", "Quanto costa", "Entro" (mese, dal mese aperto per 3 anni; proposto fra 3 mesi), "Metti già da parte (facoltativo)" con "Dai Risparmi liberi: € X"; anteprima verde "Circa € 30 al mese per 3 mesi, fino a febbraio 2027". Pulsante "Crea l'obiettivo".
- **Pannello dell'obiettivo**: simbolo, nome, "€ 20 di € 80 · entro marzo 2027", barra; **Aggiungi / Togli** (importo, nota "Liberi nei Risparmi: € X. Su Revolut non sposti niente"), poi **L'ho comprato** (prezzo proposto = prenotato; "Su Revolut sposta € X da Risparmi alla carta", con cosa esce dai liberi o torna libero), **Modifica** (stesso modulo, senza "Metti già da parte"), **Elimina** (conferma: "I € 20 prenotati tornano liberi nei Risparmi").

## Redesign "Viola" (dicembre 2026)

Le schermate restano quelle descritte sopra; cambia il look (vedi `design/redesign-viola/`). Cambiano anche:

- **Nuovo (＋)**: in alto X, pillola scura con il tipo (Spesa ▾ → menu Spesa / Rimborso / Prestito) e "Oggi";
  importo grande; pillola dell'effetto nel colore della busta; titolo della sezione con l'interruttore
  piccolo (Busta / Pocket, Presto io / Mi presta); fila che scorre con tutte le buste ordinate per uso
  (anello di quanto è speso, iniziale, "restano € X"), le Pocket o le persone con "+ Persona" in fondo;
  nota + D'impulso; tastierino senza fondo; Salva nel colore della busta.
- **Movimenti**: calendario del mese colorato in base allo speso del giorno (giorni futuri tratteggiati,
  oggi con l'anello), barra divisa tra le buste (ogni pezzo filtra), filtri con l'importo, riga
  "‹Busta›: speso € X di € Y · resta € Z" con "Togli il filtro", tre riquadri (al giorno, d'impulso,
  automatici). Ogni giorno ha una mini barra; le righe hanno l'iniziale della busta nel suo colore,
  l'etichetta "impulso" e l'icona ripeti sugli addebiti automatici.
- **Storico**: striscia degli ultimi 6 mesi al posto del selettore e del grafico in fondo; card viola con la
  curva lime e il ritmo della stima (stima × giorno / giorni); riquadri 2 × 2 (al giorno, media 6 mesi,
  d'impulso, risparmiato); "Dove sono andati" con binari lunghi quanto la stima sulla stessa scala.
- **Imposta**: nel pannello della busta, sotto il tetto, la scelta del colore (10 cerchi) con l'anteprima
  della riga; il pulsante si chiama "Salva".
