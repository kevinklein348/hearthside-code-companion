# Nodus

**Dein eigener KI-Agent – läuft lokal, lernt dazu, kostet keine Credits.**

Nodus ist ein Assistent, der mit dir chattet, sich Fakten merkt, deine Dokumente
liest, Werkzeuge benutzt, Code schreibt und neue Fähigkeiten dazulernt. Alles
davon bleibt auf deinem Rechner: Chats, Gedächtnis, Dokumente, Fähigkeiten und
Einstellungen liegen in deinem Browser. Es gibt kein Konto, keinen Server und
keine Abrechnung.

Die einzige Ausnahme: wenn du ein Cloud-Modell als Modellquelle auswählst,
gehen deine Anfragen an diesen Anbieter. Mit [Ollama](https://ollama.com) auf
dem eigenen PC oder einem gemieteten Server bleibt alles komplett lokal.

## Was Nodus kann

- **Chatten** mit Verlauf pro Unterhaltung, jeder Chat hat eine eigene Adresse
- **Gedächtnis** – merkt sich Fakten und durchsucht sie wieder
- **Dokumente** – Texte hochladen, durchsuchen und daraus antworten lassen
- **Fähigkeiten** – eigene Anweisungen und kleine Werkzeuge, die Nodus selbst schreibt
- **Programmieren** – Code in einer isolierten Sandbox ausführen
- **PC-Brücke** (optional) – Dateien in einem Projektordner lesen/schreiben und Befehle ausführen

## Modelle

Nodus spricht mit jedem Ollama-Server und mit jeder OpenAI-kompatiblen
Schnittstelle (z. B. vLLM, LM Studio, OpenRouter, Groq). Den Schlüssel oder die
Adresse trägst du selbst in den Einstellungen ein.

## Auf dem PC starten

Voraussetzung ist [Node.js](https://nodejs.org).

```sh
git clone <dieses-Repository>
cd <Repository-Ordner>
npm install
npm run dev
```

Die Adresse steht im Terminal, üblicherweise `http://localhost:8080`. Dort unter
**Einrichtung** die Ollama-Adresse `http://localhost:11434` mit „Verbindung
testen" prüfen und ein Modell auswählen.

## Desktop-App

Für Windows gibt es eine fertige App mit `Nodus.exe` – ohne Node.js, ohne
PowerShell. Sie liegt als Anhang im **Releases**-Bereich dieses Repositorys:

https://github.com/kevinklein348/hearthside-code-companion/releases/download/Nodus.exe/Nodus-win32-x64.zip

Nach dem Entpacken die `Nodus.exe` im Ordner doppelklicken. Beim ersten Start kann
Windows eine Warnung anzeigen – dann auf „Weitere Informationen" und „Trotzdem
ausführen" klicken.

**Wichtig:** Damit Besucher deiner Website die App herunterladen können, muss das
Repository öffentlich sein. Solange es auf „Private" steht, antwortet GitHub auf
den Download-Link mit „Not Found".

## Datenschutz

- Chats, Gedächtnis, Dokumente, Fähigkeiten und Einstellungen: nur in deinem Browser
- Keine Lovable-Credits, kein Konto, kein Tracking
- Cloud-Modelle sind optional und klar sichtbar in den Einstellungen markiert

---

Gebaut mit [Lovable](https://lovable.dev). Live-Preview:
https://hearthside-code-companion.lovable.app
