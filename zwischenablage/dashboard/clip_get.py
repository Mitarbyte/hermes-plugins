"""Gibt die X-Zwischenablage des Bot Screens auf stdout aus (CLIPBOARD, sonst leer).
Exit 3: X-Server des Bot Screens nicht erreichbar.

Laeuft als eigener Prozess mit DISPLAY/XAUTHORITY des Bot Screens: Tk darf nicht im
Dashboard-Prozess laufen (eigene Event-Schleife, haengt am X-Server).
"""
import sys
import tkinter as tk

try:
    r = tk.Tk()
except tk.TclError:
    sys.exit(3)
r.withdraw()
text = ""
for typ in ("UTF8_STRING", "STRING"):
    try:
        text = r.selection_get(selection="CLIPBOARD", type=typ)
        break
    except Exception:
        continue
r.destroy()
sys.stdout.buffer.write(text.encode("utf-8"))
