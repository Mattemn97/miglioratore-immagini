# 📸 PhotoOptimizer Enterprise

![Python Version](https://img.shields.io/badge/python-3.8%2B-blue)
![License](https://img.shields.io/badge/license-MIT-green)
![Build Status](https://img.shields.io/badge/build-passing-brightgreen)
![Pillow](https://img.shields.io/badge/Pillow-10.0%2B-orange)

## 🚀 Massiva Ottimizzazione, Precisione Chirurgica

**PhotoOptimizer Enterprise** è la soluzione definitiva per lo sviluppo e il miglioramento massivo di dataset fotografici. Progettato per fotografi, data scientist e sviluppatori, questo tool automatizza il noioso processo di post-produzione, applicando correzioni intelligenti di luminosità, contrasto, bilanciamento del bianco e saturazione su migliaia di immagini in pochi secondi.

Che tu stia preparando un dataset per il Machine Learning o debba normalizzare l'estetica di una galleria web, PhotoOptimizer offre una pipeline robusta con algoritmi di normalizzazione basati su percentili e profili monocromatici avanzati. Non è solo un convertitore; è un **laboratorio digitale automatizzato** racchiuso in una CLI moderna ed elegante.

---

## 🌐 Versione web

Prova subito il tool senza installare nulla: **[matteo-filippini.it/miglioratore-immagini](https://www.matteo-filippini.it/miglioratore-immagini/)**.
La versione web (cartella `web/`) applica la stessa pipeline (bilanciamento del bianco, luminosità, contrasto, saturazione, profili B/N) interamente nel browser: le foto non vengono caricate su nessun server. Permette di elaborare più file, confrontare prima/dopo e scaricare i risultati singolarmente o in un unico ZIP.

---

## 📌 Indice
* [✨ Caratteristiche Principali](#-caratteristiche-principali)
* [🏗️ Architettura del Sistema](#-architettura-del-sistema)
* [📂 Struttura della Repository](#-struttura-della-repository)
* [⚙️ Installazione](#-installazione)
* [🛠️ Guida all'Uso](#-guida-alluso)
* [🖼️ Media](#-media)
* [🗺️ Roadmap](#-roadmap)
* [❓ FAQ](#-faq)
* [🤝 Contribuire](#-contribuire)

---

## ✨ Caratteristiche Principali
* **🧠 Pipeline Intelligente**: Correzione automatica basata sulla statistica reale dell'immagine (Media, Extrema, Deviazione standard).
* **⚖️ White Balance Adattivo**: Rilevamento e correzione delle dominanti cromatiche tramite analisi dei canali RGB.
* **🌗 Profili B/W Avanzati**: Tre diverse modalità di conversione (Naturale, Forte, Bilanciata) con normalizzazione dinamica tramite NumPy.
* **📊 Interfaccia CLI Moderna**: Alimentato dalla libreria `Rich`, con tabelle di riepilogo, barre di progresso in tempo reale e logging granulare.
* **🛡️ Robustezza Enterprise**: Gestione completa delle eccezioni (KeyboardInterrupt, IOErrors) e logging aziendale integrato.

---

## 🏗️ Architettura del Sistema

```mermaid
graph TD
    A[Sorgente Immagini] --> B{Discovery Module}
    B --> C[File Rilevati]
    C --> D[CLI Configuration]
    D --> E[Processing Engine]
    subgraph "Pipeline di Elaborazione"
    E --> F[White Balance]
    F --> G[Auto-Luminosità]
    G --> H[Ottimizzazione Contrasto]
    H --> I[Saturazione]
    I --> J[Conversione B/W Opzionale]
    end
    J --> K[Salvataggio Destinazione]
    K --> L[Report Finale]
```

---

## 📂 Struttura della Repository
L'organizzazione dei file segue gli standard di modularità Python:

```text
.
├── main.py              # Entry point e orchestrazione UI/UX
├── custom_logger.py     # Modulo per la diagnostica e logging (rich-integrated)
├── requirements.txt     # Elenco dipendenze (Pillow, Numpy, Rich)
└── README.md            # Documentazione ufficiale
```

---

## ⚙️ Installazione

1. **Clona la repository**:
   ```bash
   git clone https://github.com/mattemn97/photo-optimizer-enterprise.git
   cd photo-optimizer-enterprise
   ```

2. **Configura l'ambiente virtuale**:
   ```bash
   python -m venv venv
   source venv/bin/activate  # Windows: venv\Scripts\activate
   ```

3. **Installa le dipendenze**:
   ```bash
   pip install -r requirements.txt
   ```

---

## 🛠️ Guida all'Uso

Eseguire il tool è immediato. Avvia lo script e segui le istruzioni interattive a terminale:

```bash
python main.py
```

> [!TIP]
> Durante la configurazione, puoi incollare i percorsi delle cartelle includendo o meno le virgolette; il sistema le pulirà automaticamente per te.

### Esempio di Workflow:
1. **Source**: Inserisci il percorso `/data/input_foto`.
2. **Filters**: Scegli quali filtri attivare (es. White Balance: Sì, Contrasto: Sì).
3. **B/W**: Seleziona il profilo "Forte" per un look drammatico.
4. **Confirm**: Verifica la tabella di riepilogo e avvia il processo.

---

## 🖼️ Media

| Descrizione | Esempio Placeholder |
| :--- | :--- |
| **Prima** | ![Screenshot Originale](https://via.placeholder.com/400x250?text=Immagine+Originale+Sottosposta) |
| **Dopo** | ![Screenshot Editato](https://via.placeholder.com/400x250?text=Immagine+Ottimizzata+Enterprise) |

---

## 🗺️ Roadmap
- [ ] **Multiprocessing**: Supporto per l'elaborazione parallela su CPU multi-core.
- [ ] **Filtro Sharpening**: Aggiunta di una routine per il recupero dei dettagli.
- [ ] **Supporto WebP**: Inclusione del formato WebP per l'output ottimizzato web.
- [ ] **GUI**: Possibile interfaccia grafica basata su CustomTkinter.

---

## ❓ FAQ

**Q: Quale profilo B/W dovrei usare?** **A:** Il profilo **Naturale** è ideale per ritratti, mentre il profilo **Forte** eccelle in architettura e paesaggi urbani grazie all'estensione della gamma dinamica.

**Q: Posso interrompere il processo a metà?** **A:** Certamente. Premendo `CTRL+C`, il logger intercetta l'interruzione e chiude i file in modo sicuro senza corrompere gli asset.

---

## 🤝 Contribuire
Le pull request sono benvenute! Per modifiche sostanziali, apri prima una issue per discutere cosa vorresti cambiare.

1. Fai il Fork del progetto.
2. Crea il tuo Feature Branch (`git checkout -b feature/AmazingFeature`).
3. Fai il Commit dei cambiamenti (`git commit -m 'Add some AmazingFeature'`).
4. Push sul Branch (`git push origin feature/AmazingFeature`).
5. Apri una Pull Request.

---

## 📄 Licenza
Distribuito sotto Licenza MIT. Vedere `LICENSE` per maggiori dettagli.

---

## 🌟 Credits
* **Pillow**: Per il processing d'immagine core.
* **NumPy**: Per le trasformazioni matriciali ad alte prestazioni.
* **Rich**: Per la splendida resa visiva nel terminale.

---

## 📨 Contatti
**Sviluppatore**: mattemn97  
**GitHub**: [https://github.com/mattemn97](https://github.com/mattemn97)

`python` `image-processing` `automation` `cli` `pillow` `numpy` `open-source` `photography` `batch-processing` `rich-library` `optimization` `workflow` `technical-writing` `developer-tools`
