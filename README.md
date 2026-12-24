# Portfolio

Il mio portfolio: una pagina sola che si costruisce dal vivo davanti a chi la apre, come se ci lavorasse una squadra di agenti AI.

**Online:** https://intorpiditoo.github.io/ (in italiano: https://intorpiditoo.github.io/?lang=it)

![La schermata iniziale, con i cursori degli agenti intorno alla scritta PORTFOLIO](public/preview.jpg)

## Cosa si può provare

- **Costruzione dal vivo:** all'inizio la pagina è vuota. Diciotto cursori, che più avanti diventano 22, disegnano i riquadri e li riempiono: i testi si scrivono lettera per lettera, i numeri contano, le immagini compaiono. L'isola in basso dice a che punto sono e fa ripartire tutto.
- **Modalità film:** con il pulsante ▶ nell'isola, con il tasto F o con [`?film`](https://intorpiditoo.github.io/?film) nell'indirizzo, la pagina scorre da sola mentre gli agenti lavorano.
- **Dalla bozza al sito finito:** un cursore da trascinare trasforma la bozza grigia di un'app nella schermata finita.
- **Due lingue:** inglese e italiano, con il pulsante nell'isola.
- **Movimento ridotto:** con questa impostazione attiva nel sistema, la pagina appare subito intera e senza agenti.

Gli agenti della pagina sono animazioni: raccontano un modo di lavorare, non chiamano nessun modello AI.

## Com'è fatto

Vite, HTML, CSS e JavaScript, senza framework. GSAP con ScrollTrigger muove tutto, Lenis rende morbido lo scorrimento.

| Dove | Cosa c'è |
|---|---|
| `index.html` | La pagina e i testi in inglese. Ogni elemento con `data-build` è un pezzo che un agente costruisce |
| `src/js/build.js` | La regia: quali pezzi costruire, quando e con quanti agenti |
| `src/js/agents.js` | I cursori: come volano e dove aspettano |
| `src/js/fills.js` | Come si riempie ogni tipo di pezzo |
| `src/js/film.js` | La modalità film |
| `src/js/it.js` | I testi in italiano, con le stesse chiavi `data-i18n` della pagina |
| `src/screens/` | Le schermate dei tre progetti, fatte in HTML e CSS e non con immagini |
| `scripts/cutout.mjs` | Ritaglia il ritratto dallo sfondo di `me.jpg` (`npm run cutout`) |

## Avvio in locale

Serve Node.js 22.12 o più recente.

```bash
git clone https://github.com/Intorpiditoo/intorpiditoo.github.io.git
cd intorpiditoo.github.io
npm install
npm run dev      # il sito su http://localhost:5173
npm run build    # la versione da pubblicare, nella cartella dist
```

A ogni push su `main`, GitHub Actions compila il sito e lo pubblica su GitHub Pages: il flusso è in [`pages.yml`](.github/workflows/pages.yml).

## Come è nato

Il codice è stato scritto con Claude (Anthropic), a partire dalle mie richieste e dalle mie correzioni. I primi quattro commit sono le versioni messe da parte lungo la strada: la pagina di base, la costruzione dal vivo, la modalità film e la schermata iniziale di adesso.
