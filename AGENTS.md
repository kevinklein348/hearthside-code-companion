<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project Architecture Rules

- **Local-first core agent with Cloud-backed setup support.** All core Nodus chat threads, messages, memories, documents, skills, notes, tasks, and workspace files stay exclusively in browser IndexedDB (`src/lib/db.ts` via Dexie) and `localStorage` (`src/lib/settings.ts`). The sole intentional Cloud/AI Gateway exception is the `/setup` help assistant (`src/routes/api/setup-assistant.ts` via `@lovable.dev/ai-gateway`) and its forwarded support-request inbox (`public.support_requests`, `public.user_roles`, `/inbox`) backed by Lovable Cloud.
- **Direct browser LLM inference.** Inference streams directly from the browser (`src/lib/llm.ts`) to user-configured Ollama (local PC or user-rented cloud server) or an OpenAI-compatible endpoint with user-supplied keys.
- **Sandboxed code and skill execution.** User- and agent-authored JavaScript (`run_code`, `create_skill`, `run_skill`) must run only inside the isolated Web Worker in `src/lib/sandbox.ts` with a strict timeout and blocked network/storage globals.
- **Dedicated thread URLs.** Every conversation lives at `/chat/$threadId` with `ChatWorkspace` keyed by `threadId` so reloads restore the exact thread and messages cannot bleed across threads.
- **Optional local PC autonomy.** Real PC filesystem/command tools (`pc_*`) are gated behind `settings.pcBridgeEnabled` and talk only to the user's downloaded `nodus-bridge.mjs` helper over bearer-token auth (`src/lib/pc-bridge.ts`).
- **Client-side DE/EN localization.** Display language (`language: "de" | "en"`) lives in `AgentSettings` (`src/lib/settings.ts`) and is applied after hydration via `LanguageProvider` (`src/lib/i18n.tsx`) so SSR stays mismatch-free while switching all routes and the default system prompt.
- **Offline Electron desktop wrapper.** `electron/main.cjs` serves the bundled TanStack Start build over `http://127.0.0.1` in-process (never `loadFile`) so routing and local Ollama access work without Node.js or PowerShell.
