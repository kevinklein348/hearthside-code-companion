# Dein persönlicher Agent – lernfähig, vielseitig, Daten lokal

## Das bekommst du
Eine Chat-App mit einem eigenen KI-Agenten. Das KI-Modell läuft in der Cloud. Alles andere bleibt nur in deinem Browser: Chats, Gedächtnis, Dokumente, Notizen, Aufgaben und Fähigkeiten. Es gibt kein Konto und keinen Server-Speicher.

## Bereiche der App
1. **Chat**: Antworten erscheinen Wort für Wort, mit Markdown und Code-Hervorhebung. Mehrere Unterhaltungen in einer Seitenleiste, auf dem Handy einklappbar.
2. **Gedächtnis**: Der Agent merkt sich selbst Fakten über dich, z. B. „Leon programmiert gern in Python“. Du kannst sie ansehen, bearbeiten und löschen. Passende Fakten nutzt er automatisch in neuen Chats.
3. **Dokumente**: Lade PDF-, Text- oder Markdown-Dateien hoch. Sie werden lokal gelesen und in Abschnitte geteilt. Der Agent sucht darin und nennt die Quelle.
4. **Werkzeuge**: Rechner, Notizen, Aufgabenliste, Datum und Uhrzeit sowie Websuche (optional, siehe unten).
5. **Programmieren**: Der Agent schreibt Code und kann JavaScript in einer abgeschotteten Umgebung im Browser ausführen. Er sieht das Ergebnis und verbessert seinen Code selbst.
6. **Selbst lernen (Fähigkeiten)**: Der Agent kann sich eigene neue Werkzeuge bauen, z. B. „Rechne Währungen um“ oder „Formatiere eine Tabelle“. Er schreibt Name, Beschreibung und Code, testet sie und speichert sie. Danach kann er sie jederzeit wieder nutzen. Auf einer eigenen Seite kannst du Fähigkeiten ansehen, an- und ausschalten oder löschen.
7. **Einstellungen**: Wahl des Modells, Persönlichkeit und Anweisungen für den Agenten, Export und Import aller Daten als Datei (Backup) sowie „Alles löschen“.

## Design
Ruhig und konzentriert, wie eine Arbeitskonsole: dunkles Grafit mit warmem Bernstein als Akzent, eine Schrift mit Charakter und eine Monospace-Schrift für Code. Zuerst fürs Handy optimiert.

## Hinweise
- Die Websuche braucht einen Suchdienst (z. B. Firecrawl). Den kann ich danach verbinden, vorher ist dieses Werkzeug aus.
- Für das KI-Modell aktiviere ich Lovable Cloud. Es dient nur als Weiterleitung zum Modell, deine Daten werden dort nicht gespeichert.

## Technische Details
- Lovable AI Gateway über eine Server-Funktion mit Streaming und Tool-Calling. Standardmodell: ein Gemini/GPT-Modell aus dem Gateway.
- Der Agent läuft als Schleife im Browser: Modell → Tool-Calls → Ergebnis → Modell, bis die Antwort fertig ist (mit einer Höchstzahl an Schritten).
- Gespeichert wird in IndexedDB (über Dexie): conversations, messages, memories, documents, chunks, notes, tasks, skills.
- Dokumentensuche: Abschnitte plus einfache Schlagwortsuche (BM25). PDFs werden mit pdfjs im Browser gelesen.
- Code und Fähigkeiten laufen in einem Web Worker mit Zeitlimit, ohne Zugriff auf die Seite oder den Speicher. Die Werkzeuge `create_skill`, `run_skill` und `run_code` werden dem Modell angeboten.
- Gedächtnis-Werkzeuge: `remember`, `recall`, `forget`. Die wichtigsten Fakten werden in die Systemanweisung eingefügt.
- Routen: / (Chat), /memory, /documents, /skills, /settings, jede mit eigenem head().
- Tests für die Werkzeug-Logik (Rechner, Zeitlimit für Fähigkeiten, Gedächtnissuche).
