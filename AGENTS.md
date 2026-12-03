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

- **Zero-credit local-first architecture.** All chat threads, messages, memories, documents, skills, notes, tasks, and workspace files live exclusively in browser IndexedDB (`src/lib/db.ts` via Dexie) and settings in `localStorage` (`src/lib/settings.ts`); do not add Lovable Cloud or server-side AI Gateway calls unless the user explicitly asks to switch back.
- **Direct browser LLM inference.** Inference streams directly from the browser (`src/lib/llm.ts`) to user-configured Ollama (local PC or user-rented cloud server) or an OpenAI-compatible endpoint with user-supplied keys.
- **Sandboxed code and skill execution.** User- and agent-authored JavaScript (`run_code`, `create_skill`, `run_skill`) must run only inside the isolated Web Worker in `src/lib/sandbox.ts` with a strict timeout and blocked network/storage globals.
- **Dedicated thread URLs.** Every conversation lives at `/chat/$threadId` with `ChatWorkspace` keyed by `threadId` so reloads restore the exact thread and messages cannot bleed across threads.
- **Optional local PC autonomy.** Real PC filesystem/command tools (`pc_*`) are gated behind `settings.pcBridgeEnabled` and talk only to the user's downloaded `nodus-bridge.mjs` helper over bearer-token auth (`src/lib/pc-bridge.ts`).
