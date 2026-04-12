#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Modulo Enterprise per l'Ottimizzazione Massiva di Immagini
Esegue routine di normalizzazione, correzione colore e conversione cromatica (B&W) 
su interi dataset di immagini tramite elaborazione batch.
"""

import sys
from pathlib import Path
from typing import List

import numpy as np
from PIL import Image, ImageEnhance, ImageStat

from rich.console import Console
from rich.table import Table
from rich.prompt import Prompt, Confirm, IntPrompt
from rich.progress import (
    Progress,
    SpinnerColumn,
    TextColumn,
    BarColumn,
    TaskProgressColumn,
    TimeRemainingColumn,
)

# Importazione del logger aziendale
from custom_logger import logger


# ==========================================
# CORE: Logica di Business e Processamento
# ==========================================

def apply_black_and_white_conversion(img: Image.Image, mode: int) -> Image.Image:
    """
    Converte un'immagine in scala di grigi applicando diversi profili di normalizzazione.
    
    :param img: Oggetto Image di Pillow.
    :param mode: Intero che definisce il profilo (1: Naturale, 2: Forte, 3: Bilanciato).
    :return: Nuova immagine elaborata in scala di grigi.
    """
    gray_image = img.convert("L")
    img_array = np.array(gray_image).astype(np.float32)

    min_val, max_val = np.min(img_array), np.max(img_array)

    if mode == 1:
        # Profilo Naturale: Soft normalization
        if max_val > min_val:
            img_array = (img_array - min_val) / (max_val - min_val) * 255
    elif mode == 2:
        # Profilo Forte: Estensione totale gamma dinamica
        img_array = (img_array - min_val) / max(max_val - min_val, 1) * 255
    elif mode == 3:
        # Profilo Bilanciato: Normalizzazione su percentili 10-90
        low_p = np.percentile(img_array, 10)
        high_p = np.percentile(img_array, 90)
        img_array = (img_array - low_p) / max(high_p - low_p, 1) * 255

    img_array = np.clip(img_array, 0, 255).astype(np.uint8)
    return Image.fromarray(img_array)


def process_single_image(
    src_path: Path, 
    dst_path: Path, 
    do_brightness: bool, 
    do_contrast: bool, 
    do_saturation: bool, 
    do_whitebalance: bool, 
    do_bw: bool, 
    bw_mode: int
) -> bool:
    """
    Applica la pipeline di correzione fotografica su una singola immagine.
    
    :param src_path: Percorso del file originale.
    :param dst_path: Percorso di destinazione per il salvataggio.
    :param varie: Flag booleani per l'attivazione dei filtri.
    :return: True se l'operazione ha successo, False altrimenti.
    """
    try:
        with Image.open(src_path) as img:
            # Assicurazione del profilo colore
            if img.mode not in ["L", "RGB"]:
                img = img.convert("RGB")

            # 1. Bilanciamento del Bianco
            if do_whitebalance and img.mode == "RGB":
                img_array = np.array(img).astype(np.float32)
                means = np.mean(img_array, axis=(0, 1))
                means = np.maximum(means, 1)
                scale_factor = means.mean() / means
                img_array *= scale_factor
                img_array = np.clip(img_array, 0, 255).astype(np.uint8)
                img = Image.fromarray(img_array)

            # 2. Ottimizzazione Luminosità
            if do_brightness:
                stat = ImageStat.Stat(img)
                mean_lum = stat.mean[0] if img.mode == "L" else sum(stat.mean[:3]) / 3
                factor = 128 / max(mean_lum, 1)
                factor = min(max(factor, 0.8), 1.5)
                img = ImageEnhance.Brightness(img).enhance(factor)

            # 3. Ottimizzazione Contrasto
            if do_contrast:
                min_pix, max_pix = img.getextrema()
                if isinstance(min_pix, tuple):  # RGB mode
                    ranges = [(mx - mn) for mn, mx in zip(min_pix, max_pix)]
                    contrast_factor = sum(255 / max(r, 1) for r in ranges) / 3
                else:  # Grayscale mode
                    contrast_factor = 255 / max(max_pix - min_pix, 1)

                contrast_factor = min(max(contrast_factor, 0.8), 2.0)
                img = ImageEnhance.Contrast(img).enhance(contrast_factor)

            # 4. Ottimizzazione Saturazione
            if do_saturation and not do_bw and img.mode == "RGB":
                hsv_img = img.convert("HSV")
                s_channel = hsv_img.split()[1]
                mean_saturation = ImageStat.Stat(s_channel).mean[0]
                if mean_saturation > 0:
                    sat_factor = min(max(128 / mean_saturation, 1.0), 2.0)
                    img = ImageEnhance.Color(img).enhance(sat_factor)

            # 5. Conversione Monocromatica
            if do_bw:
                img = apply_black_and_white_conversion(img, bw_mode)

            # Salvataggio
            img.save(dst_path)
            logger.debug(f"Immagine elaborata e salvata: {dst_path.name}")
            return True

    except Exception as e:
        logger.error(f"Fallimento durante l'elaborazione del file {src_path.name}: {e}", exc_info=True)
        return False


def discover_image_files(directory: Path) -> List[Path]:
    """Scansiona la directory alla ricerca di estensioni immagine supportate."""
    supported_extensions = {".jpg", ".jpeg", ".png", ".tif", ".bmp"}
    return [p for p in directory.iterdir() if p.is_file() and p.suffix.lower() in supported_extensions]


# ==========================================
# INTERFACCIA: Logica UI e Terminale
# ==========================================

def main() -> None:
    """Metodo di orchestrazione principale dell'interfaccia a riga di comando."""
    console = Console()
    console.clear()

    # Banner Aziendale
    console.print("[bold cyan]=============================================================[/bold cyan]")
    console.print("[bold white]          SISTEMA DI AUTO-MIGLIORAMENTO FOTOGRAFICO          [/bold white]")
    console.print("[bold cyan]=============================================================[/bold cyan]\n")
    logger.info("Avvio del modulo di ottimizzazione batch immagini.")

    # 1. Configurazione Percorsi
    while True:
        src_input = Prompt.ask("Inserire il percorso della directory SORGENTE").strip().strip('"')
        src_dir = Path(src_input)
        if src_dir.is_dir():
            break
        logger.warning(f"L'operatore ha inserito un percorso sorgente non valido: {src_input}")
        console.print("[bold red]Errore: Directory sorgente inesistente. Riprovare.[/bold red]")

    dst_input = Prompt.ask("Inserire il percorso della directory di DESTINAZIONE").strip().strip('"')
    dst_dir = Path(dst_input)
    
    try:
        dst_dir.mkdir(parents=True, exist_ok=True)
        logger.info(f"Directory di destinazione configurata: {dst_dir.resolve()}")
    except Exception as e:
        logger.critical(f"Impossibile creare la directory di destinazione: {e}")
        console.print("[bold red]Errore critico: Impossibile creare o accedere alla directory di destinazione. Uscita.[/bold red]")
        return

    # 2. Rilevamento Asset
    image_files = discover_image_files(src_dir)
    if not image_files:
        logger.warning(f"Nessun file immagine compatibile rilevato in {src_dir.resolve()}")
        console.print("[bold yellow]Attenzione: Nessun asset grafico individuato nella cartella indicata. Operazione annullata.[/bold yellow]")
        return

    # 3. Configurazione Pipeline
    console.print("\n[bold]Parametri di Elaborazione e Filtraggio[/bold]")
    
    do_whitebalance = Confirm.ask("Applicare correzione dominanti colore (White Balance)?", default=True)
    do_brightness = Confirm.ask("Applicare normalizzazione automatica luminosità?", default=True)
    do_contrast = Confirm.ask("Applicare ottimizzazione gamma dinamica (Contrasto)?", default=True)
    do_saturation = Confirm.ask("Applicare bilanciamento saturazione colore?", default=True)
    
    do_bw = Confirm.ask("Convertire l'output finale in formato Monocromatico (B/W)?", default=False)
    
    bw_mode = 1
    bw_profile_name = "Non Applicato"
    if do_bw:
        console.print("\n[dim]Profili Monocromatici: 1 (Naturale), 2 (Forte), 3 (Bilanciato)[/dim]")
        bw_mode = IntPrompt.ask("Selezionare il profilo monocromatico desiderato", choices=["1", "2", "3"], default=1)
        bw_profile_name = {1: "Naturale", 2: "Forte", 3: "Bilanciato"}[bw_mode]

    # 4. Tabella Riepilogo
    summary_table = Table(title="Riepilogo Configurazione Pipeline", header_style="bold magenta")
    summary_table.add_column("Parametro", style="dim")
    summary_table.add_column("Valore Definito")

    summary_table.add_row("Directory Sorgente", str(src_dir.resolve()))
    summary_table.add_row("Directory Destinazione", str(dst_dir.resolve()))
    summary_table.add_row("Volume Asset Rilevati", str(len(image_files)))
    summary_table.add_row("Bilanciamento Bianco", "Attivo" if do_whitebalance else "Inattivo")
    summary_table.add_row("Auto-Luminosità", "Attivo" if do_brightness else "Inattivo")
    summary_table.add_row("Auto-Contrasto", "Attivo" if do_contrast else "Inattivo")
    summary_table.add_row("Auto-Saturazione", "Attivo" if do_saturation else "Inattivo")
    summary_table.add_row("Formato B/W", f"Attivo (Profilo: {bw_profile_name})" if do_bw else "Inattivo")

    console.print("\n")
    console.print(summary_table)
    console.print("\n")

    if not Confirm.ask("Confermare l'avvio della procedura batch?"):
        logger.info("L'utente ha annullato l'operazione in fase di conferma.")
        console.print("Elaborazione annullata dal sistema.")
        return

    # 5. Elaborazione Batch con Progress Bar
    logger.info("Inizio routine di elaborazione massiva.")
    successful_count = 0

    with Progress(
        SpinnerColumn(),
        TextColumn("[progress.description]{task.description}"),
        BarColumn(),
        TaskProgressColumn(),
        TimeRemainingColumn(),
        console=console
    ) as progress:
        
        task_id = progress.add_task("[cyan]Applicazione filtri fotografici in corso...", total=len(image_files))

        for file_path in image_files:
            output_filename = f"{file_path.stem}_edit{file_path.suffix}"
            output_path = dst_dir / output_filename

            success = process_single_image(
                src_path=file_path,
                dst_path=output_path,
                do_brightness=do_brightness,
                do_contrast=do_contrast,
                do_saturation=do_saturation,
                do_whitebalance=do_whitebalance,
                do_bw=do_bw,
                bw_mode=bw_mode
            )

            if success:
                successful_count += 1
            
            progress.advance(task_id)

    # 6. Report Finale
    logger.info(f"Routine completata. File processati con successo: {successful_count}/{len(image_files)}.")
    
    console.print("\n[bold green]--- ELABORAZIONE COMPLETATA ---[/bold green]")
    console.print(f"Asset processati correttamente: [bold cyan]{successful_count}[/bold cyan] su [bold cyan]{len(image_files)}[/bold cyan].")
    console.print(f"I file risultanti sono stati archiviati in: {dst_dir.resolve()}")
    console.print("\nChiusura del modulo terminata senza anomalie operative.")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        logger.info("Interruzione forzata dall'operatore (KeyboardInterrupt).")
        Console().print("\n[bold yellow]Sospensione operativa richiesta dall'utente. Terminazione istantanea.[/bold yellow]")
        sys.exit(0)
    except Exception as unexpected_e:
        logger.critical(f"Fallimento irreversibile a livello di sistema: {unexpected_e}", exc_info=True)
        Console().print("\n[bold red]Arresto critico del programma. Consultare la diagnostica nei log di sistema.[/bold red]")
        sys.exit(1)