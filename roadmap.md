# Roadmap – Nodus

- [x] Lokaler Speicher (IndexedDB), Suche (BM25), Rechner, Web-Worker-Sandbox, Backup/ZIP
- [x] Chat-Ansicht, Gedächtnis, Dokumente
- [x] Seiten: Fähigkeiten (`/skills`), Einstellungen (`/settings`), Einrichtung (`/setup`)
- [x] Lokale PC-Brücke (`nodus-bridge.mjs` zum Herunterladen) & PC-Werkzeuge (`pc_run_command`, `pc_read_file`, `pc_write_file`, `pc_list_dir`) + Cloud-Server-Unterstützung
- [x] Tests für Rechner, Sandbox-Zeitlimit, Gedächtnissuche und Tool-Call-Auswertung
- [x] End-to-End-Prüfung im Browser (Mobile + Desktop) und Commit
- [x] Startseite mit 100-%-Anonymitätsfokus („Alles anonym, außer bei Cloud-Modellen“)
- [x] In-Browser-Download der kompletten Nodus-App (`public/downloads/nodus-lokal.zip`) inkl. Startskripten & LIESMICH.txt
- [x] Erweiterte Schritt-für-Schritt-Einrichtungshilfe auf `/setup` für alle Nutzer
- [x] Sprachumschaltung Deutsch / Englisch (DE / EN) auf allen Seiten
- [x] Windows-Desktop-App (`Nodus.exe`) ohne PowerShell bauen und Einrichtung anpassen
- [x] Desktop-App per GitHub Release verlinken: Download-Knöpfe auf `/` und `/setup` zeigen auf die Release-URL (`src/lib/downloads.ts`)
- [ ] GitHub-Repository öffentlich machen (oder separates, öffentliches Download-Repo anlegen), damit der Release-Link für Besucher funktioniert – aktuell antwortet GitHub mit 404
- [ ] GitHub-Projektseite (README) als richtige Nodus-Beschreibung mit Anleitung
- [ ] Einrichtungs-Assistent auf `/setup` mit AI Gateway und geschütztem Postfach (`/inbox`)
- [ ] Windows-Installer / Launcher bauen, damit Besucher `Nodus.exe` nicht erst aus einer ZIP entpacken müssen