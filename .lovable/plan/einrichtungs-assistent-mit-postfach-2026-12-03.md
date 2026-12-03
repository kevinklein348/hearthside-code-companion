# Einrichtungs-Assistent mit Postfach

## Was du bekommst
- Auf der Einrichtungsseite ein Chat-Fenster "Hilfe-Assistent". Besucher fragen zu Windows-App, Ollama und Einrichtung; der Assistent antwortet nur anhand unserer Anleitung (DE/EN je nach Sprache).
- Kann er etwas nicht beantworten, bietet er "An den Entwickler weiterleiten" an: Besucher gibt Frage und optional eine Kontaktadresse ein.
- Neue geschützte Seite "Postfach" (`/inbox`), nur für dich nach Anmeldung: Liste aller weitergeleiteten Anfragen, als erledigt markieren, löschen.
- Hinweis im Assistenten, dass dieser Hilfe-Chat über die Cloud läuft (passt zur Anonymitätsaussage: der eigentliche Nodus-Agent bleibt lokal).

## Wichtig
- Das verbraucht Lovable-Credits pro Assistenten-Antwort (nur dieser Hilfe-Chat, nicht dein Nodus-Agent).
- Benötigt Lovable Cloud (Anmeldung für dich + Speicher für Anfragen).
- Dein Konto wird als Admin eingetragen, damit nur du das Postfach siehst.

## Technische Details
- Lovable Cloud aktivieren; Tabellen `support_requests` (frage, kontakt, verlauf, status, created_at) und `user_roles` + `has_role`. Anonyme dürfen nur einfügen, Admins lesen/ändern/löschen.
- Server-Route `src/routes/api/public/setup-assistant.ts` streamt Antworten via `@lovable.dev/ai-gateway` (Default-Chatmodell); Anleitungstext aus `i18n-de/en` als Systemkontext; Eingabelänge begrenzt.
- Server-Funktion zum Weiterleiten (Validierung mit zod).
- Komponente `SetupAssistant` in `setup.tsx`, Markdown-Rendering.
- `/auth` (E-Mail/Passwort) und `_authenticated/inbox.tsx`.
- AGENTS.md: Ausnahme von "Zero-Credit" für den Hilfe-Assistenten dokumentieren; roadmap.md ergänzen.
- Test: Weiterleitung schreibt Anfrage; nur Admin sieht sie.
