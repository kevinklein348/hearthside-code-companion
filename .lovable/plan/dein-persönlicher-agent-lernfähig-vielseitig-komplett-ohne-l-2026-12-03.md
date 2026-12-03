# Dein persönlicher Agent – lernfähig, vielseitig, komplett ohne Lovable-Credits

## Das bekommst du

Eine Chat-App mit einem eigenen KI-Agenten. Das KI-Modell läuft auf deinem eigenen PC über Ollama, ein kostenloses Programm. Chats, Gedächtnis, Dokumente, Notizen, Aufgaben und Fähigkeiten bleiben nur in deinem Browser. Es gibt keinen Server, kein Konto und keine Kosten pro Nachricht. Du kannst den Code herunterladen und auch ganz ohne Lovable auf deinem PC starten.

## Bereiche der App

1. **Chat**: Antworten erscheinen Wort für Wort, mit Markdown und Code-Hervorhebung. Mehrere Unterhaltungen mit eigener Adresse, in einer Seitenleiste, die auf dem Handy einklappbar ist.
2. **Gedächtnis**: Der Agent merkt sich selbst Fakten über dich. Du kannst sie ansehen, bearbeiten und löschen. In neuen Chats nutzt er sie automatisch.
3. **Dokumente**: Lade PDF-, Text- oder Markdown-Dateien hoch. Sie werden lokal gelesen. Der Agent sucht darin und nennt die Quelle.
4. **Werkzeuge**: Rechner, Notizen, Aufgabenliste, Datum und Uhrzeit sowie Webseiten abrufen.
5. **Programmieren**: Der Agent schreibt Code, auch Lua für Roblox. JavaScript kann er abgeschottet im Browser ausführen und den Code danach selbst verbessern. Er kann ganze Projekte mit mehreren Dateien anlegen, die du als ZIP herunterlädst.
6. **Selbst lernen (Fähigkeiten)**: Der Agent baut sich eigene neue Werkzeuge, testet und speichert sie und nutzt sie später wieder. Auf einer eigenen Seite kannst du sie ansehen, an- und ausschalten oder löschen.
7. **Einstellungen**: Ollama-Adresse und Modellwahl (die Liste kommt automatisch von deinem PC), Persönlichkeit, Backup als Export und Import sowie „Alles löschen“.
8. **Einrichtungshilfe**: Eine Anleitung Schritt für Schritt: Ollama installieren, ein Modell laden (z. B. `qwen2.5-coder` fürs Programmieren) und die Verbindung testen.

## Wichtig zu wissen

- Wie gut der Agent ist, hängt von deinem PC ab. Mit einer guten Grafikkarte laufen größere und klügere Modelle. Lokale Modelle sind schwächer als die großen Cloud-Modelle.
- Ein ganzes Roblox-Spiel baut der Agent nicht allein in Roblox Studio. Er schreibt dir aber die Skripte und die Projektstruktur, die du dort einfügst.
- Optional: In den Einstellungen kannst du einen eigenen OpenAI-kompatiblen Schlüssel eintragen. Den bezahlst du dann direkt beim Anbieter, nicht über Lovable.

## Design

Ruhig und konzentriert, wie eine Arbeitskonsole: dunkles Grafit mit warmem Bernstein als Akzent, eine Schrift mit Charakter und eine Monospace-Schrift für Code. Zuerst fürs Handy optimiert.

## Technische Details

- Kein Lovable Cloud und kein AI Gateway. Der Browser spricht direkt mit Ollama (`http://localhost:11434/api/chat`) mit Streaming und nativem Tool-Calling. Dafür muss bei Ollama `OLLAMA_ORIGINS` gesetzt sein, die Einrichtungshilfe erklärt das. Optional gibt es einen OpenAI-kompatiblen Anbieter (`/v1/chat/completions`, eigene URL und eigener Schlüssel, nur im Browser gespeichert).
- Die Agent-Schleife läuft im Browser: Modell → Tool-Calls → Ergebnisse → Modell, mit einer Höchstzahl an Schritten und einem Stopp-Knopf.
- Speicher in IndexedDB (Dexie): threads, messages, memories, documents, chunks, notes, tasks, skills, files.
- Dokumentensuche mit BM25 über Abschnitte, Embeddings optional über Ollama (`nomic-embed-text`). PDFs werden mit pdfjs gelesen.
- `run_code`, `create_skill` und `run_skill` laufen in einem Web Worker mit Zeitlimit und ohne Zugriff auf DOM oder Speicher. Für Dateien gibt es `write_file` und `list_files`, ZIP-Export mit JSZip.
- Gedächtnis-Werkzeuge: `remember`, `recall`, `forget`.
- Routen: / (leitet zum letzten Chat), /chat/$threadId, /memory, /documents, /skills, /settings, /setup, jede mit eigenem head().
- Tests für Rechner, Zeitlimit für Fähigkeiten, Gedächtnissuche und Auswertung der Tool-Calls.
