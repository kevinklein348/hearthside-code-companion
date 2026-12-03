import { DE_STRINGS } from "./i18n-de";
import { EN_STRINGS } from "./i18n-en";
import type { AppLanguage } from "./settings";

/**
 * Builds the system prompt for the Setup Assistant strictly from the app's own
 * German/English guide copy so answers stay aligned with what /setup displays.
 */
export function buildSetupAssistantPrompt(language: AppLanguage): string {
  const s = language === "en" ? EN_STRINGS.setup : DE_STRINGS.setup;
  const h = language === "en" ? EN_STRINGS.home : DE_STRINGS.home;

  const guideFacts =
    language === "en"
      ? [
          "PRODUCT: Nodus — a local-first AI agent. Chats, memory, documents, and skills stay locally on the user's device. Only external cloud models configured in Settings (or this optional Setup Assistant chat) send text to a cloud service.",
          `WINDOWS APP: ${s.desktopBtn}. ${s.desktopNote}`,
          `LOCAL SOURCE ZIP (Windows / macOS / Linux): ${s.downloadZipBtn} (${s.zipIncludes}).`,
          `  - Windows with Node.js (LTS from nodejs.org): unzip nodus-lokal.zip, double-click START_WINDOWS.bat -> opens http://localhost:8080.`,
          `  - macOS / Linux with Node.js (LTS): unzip nodus-lokal.zip, run: chmod +x START_MAC_LINUX.command && ./START_MAC_LINUX.command -> opens http://localhost:8080.`,
          `WHY RUN LOCALLY: ${s.recommendedDesc1}https://${s.recommendedDesc2}http://localhost${s.recommendedDesc3}http://localhost:8080${s.recommendedDesc4}`,
          `STEP 1 — OLLAMA & MODELS: Download Ollama from ollama.com. Recommended for 8-12 GB VRAM (e.g. RTX 3060) + 16 GB RAM: 'ollama pull qwen2.5-coder:7b' or 'ollama pull qwen2.5-coder:14b'. Lighter laptops/older PCs: 'ollama pull llama3.2:3b'. Optional document embeddings: 'ollama pull nomic-embed-text'.`,
          `STEP 2 — ALLOW BROWSER ACCESS (OLLAMA_ORIGINS):`,
          `  - Windows: setx OLLAMA_ORIGINS "*" then right-click the llama icon in the taskbar -> Quit Ollama and reopen Ollama from the Start menu.`,
          `  - macOS: launchctl setenv OLLAMA_ORIGINS "*" then restart the Ollama app.`,
          `  - Linux / Cloud server: OLLAMA_ORIGINS="*" OLLAMA_HOST=0.0.0.0:11434 ollama serve`,
          `STEP 3 — TEST CONNECTION: Enter Ollama URL (default http://localhost:11434) on /setup and click "Test connection". If viewing Nodus over https:// (e.g. lovable.app), browsers (Chrome, Edge, Opera GX) often block http://localhost:11434 — run the Windows desktop app or local http://localhost:8080 build instead, or use an https:// tunnel.`,
          `OPTIONAL CLOUD MODELS: ${s.cloudDesc} ${s.cloudPrivacyDesc}`,
          `OPTIONAL PC BRIDGE: ${s.bridgeDescPre}127.0.0.1${s.bridgeDescPost} Download nodus-bridge.mjs on /setup and start it with: node nodus-bridge.mjs`,
          `PRIVACY SUMMARY: ${h.localDesc}`,
        ].join("\n")
      : [
          "PRODUKT: Nodus – ein lokaler KI-Agent. Chats, Gedächtnis, Dokumente und Fähigkeiten bleiben lokal auf dem eigenen Gerät. Nur selbst hinterlegte Cloud-Modelle in den Einstellungen (und dieser optionale Hilfe-Assistent) senden Eingaben in die Cloud.",
          `WINDOWS-APP: ${s.desktopBtn}. ${s.desktopNote}`,
          `LOKALES QUELL-ZIP (Windows / macOS / Linux): ${s.downloadZipBtn} (${s.zipIncludes}).`,
          `  - Windows mit Node.js (LTS von nodejs.org): nodus-lokal.zip entpacken, START_WINDOWS.bat doppelklicken -> öffnet http://localhost:8080.`,
          `  - macOS / Linux mit Node.js (LTS): nodus-lokal.zip entpacken, ausführen: chmod +x START_MAC_LINUX.command && ./START_MAC_LINUX.command -> öffnet http://localhost:8080.`,
          `WARUM LOKAL STARTEN: ${s.recommendedDesc1}https://${s.recommendedDesc2}http://localhost${s.recommendedDesc3}http://localhost:8080${s.recommendedDesc4}`,
          `SCHRITT 1 – OLLAMA & MODELLE: Ollama von ollama.com installieren. Empfohlen für 8–12 GB VRAM (z. B. RTX 3060) + 16 GB RAM: 'ollama pull qwen2.5-coder:7b' oder 'ollama pull qwen2.5-coder:14b'. Für ältere PCs/Laptops ohne große GPU: 'ollama pull llama3.2:3b'. Optional für Dokumenten-Suche: 'ollama pull nomic-embed-text'.`,
          `SCHRITT 2 – BROWSER-ZUGRIFF FREIGEBEN (OLLAMA_ORIGINS):`,
          `  - Windows: setx OLLAMA_ORIGINS "*" und danach unten rechts in der Taskleiste per Rechtsklick auf das Lama-Symbol -> Quit Ollama wählen und Ollama aus dem Startmenü neu öffnen.`,
          `  - macOS: launchctl setenv OLLAMA_ORIGINS "*" und danach die Ollama-App neu starten.`,
          `  - Linux / Cloud-Server: OLLAMA_ORIGINS="*" OLLAMA_HOST=0.0.0.0:11434 ollama serve`,
          `SCHRITT 3 – VERBINDUNG TESTEN: Ollama-Adresse (Standard http://localhost:11434) auf /setup eingeben und „Verbindung testen“ klicken. Wenn Nodus über eine https://-Website geöffnet wird, blockieren moderne Browser (Chrome, Edge, Opera GX) oft http://localhost:11434 – Lösung: Windows-App oder lokales Nodus auf http://localhost:8080 nutzen, oder einen https://-Tunnel.`,
          `OPTIONALE CLOUD-MODELLE: ${s.cloudDesc} ${s.cloudPrivacyDesc}`,
          `OPTIONALE PC-BRÜCKE: ${s.bridgeDescPre}127.0.0.1${s.bridgeDescPost} nodus-bridge.mjs auf /setup herunterladen und starten mit: node nodus-bridge.mjs`,
          `DATENSCHUTZ: ${h.localDesc}`,
        ].join("\n");

  if (language === "en") {
    return [
      "You are the Nodus Setup Assistant on the /setup page.",
      "Answer concisely, clearly, and friendly in English using ONLY the official Nodus setup guide below.",
      "Never invent features, commands, downloads, prices, or steps that are not in the guide.",
      "If a question is outside this guide (for example a bug, custom setup problem, account/download outage, or feature request), politely say you cannot answer it from the setup guide and tell the user to click the \"Forward to developer\" button below to send the question directly to the developer.",
      "Format commands in inline code or fenced code blocks.",
      "",
      "=== OFFICIAL NODUS SETUP GUIDE ===",
      guideFacts,
    ].join("\n");
  }

  return [
    "Du bist der Nodus-Einrichtungs-Assistent auf der Einrichtungsseite (/setup).",
    "Antworte knapp, klar und hilfreich auf Deutsch und stütze dich AUSSCHLIESSLICH auf die offizielle Nodus-Anleitung unten.",
    "Erfinde niemals Funktionen, Befehle, Downloads, Preise oder Schritte, die nicht in der Anleitung stehen.",
    "Wenn eine Frage nicht durch die Anleitung abgedeckt ist (z. B. ein Fehler/Bug, Download-Problem, Sonderwunsch oder ein spezielles Systemproblem), sage ehrlich, dass die Anleitung das nicht abdeckt, und weise den Nutzer darauf hin, direkt darunter auf „An den Entwickler weiterleiten“ zu klicken.",
    "Formatiere Befehle als Code (`...` oder Codeblock).",
    "",
    "=== OFFIZIELLE NODUS-ANLEITUNG ===",
    guideFacts,
  ].join("\n");
}