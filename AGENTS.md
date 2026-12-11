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

## Project rules
- Students, their weekly 7-day plan (draft + sent copy) and finished workouts live in Lovable Cloud; tables have no RLS policies and are reached only via server functions in `src/lib/assessoria.functions.ts` (admin client) so a student only sees data through their own secret link token.
- Student view lives under `/a/$token` (no login); professor view has no password by user choice. A plan becomes visible to the student only when copied to `plano_enviado` by ENVIAR.
- Hermes evaluation, WhatsApp links and message text are pure functions in `src/lib/envios.ts`, covered by `src/test/envios.test.ts`.
- WhatsApp is only a client-side `wa.me` first-link delivery to the student's number; subsequent plans, responses, corrections and results stay in the app.
- The first-link action uses a normal target=_blank anchor without programmatic windows; SALVAR E ENVIAR saves and publishes the plan through the server function without opening WhatsApp.
- Polling responses exclude base64 workout photos; fetch each photo separately by record id so automatic updates stay light on mobile.
- Planned workout time is optional when reading legacy JSON plans, but required on new saves and sends; preserve existing records without inventing durations.
- Planned workout descriptions accept free text; extract numeric distance only from a number or an explicit km value. Why: avoid rejecting prescriptions or inventing distance comparisons.
- Professor editors start blank per student/week and load persisted drafts only on request. Why: new prescriptions stay empty without deleting existing records or resetting edits during polling.
- Bottom menu lives in `src/components/MenuBaixo.tsx`, mounted once in `__root.tsx`.
- Reuse the student panel on home and the student-list route so both share registration state and the synchronous submission lock against duplicate taps.

- Expand plans to seven editor days on read; persist only populated days or explicit JSON `descanso` choices and keep weekday indices stable in student links. Why: blank days must not imply rest or appear as prescriptions.
- Hermes reminders use pure date-based functions with Bahia calendar dates and distinguish missing records from confirmed absences. Why: avoid inventing attendance or workout execution details.
- Workout submission and correction reset Hermes release fields; student reads mask feedback until a professor review card enters the viewport on home or detail. Use the idempotent `abrir` action for automatic release and preserve Sunday scheduling. Why: viewing now sends without a button, but fetching offscreen cards must not send.
- Student pace and weekly time totals use pure helpers in `src/lib/tempo.ts`; live day previews replace that day's saved time. Why: calculations update while typing without duplicate totals or changes to persisted history.

- Professor live pace uses `atualizarDiaPlano` in `src/lib/tempo.ts`, extracting only explicit distances and preserving free-text prescriptions; this keeps professor/student arithmetic consistent.
- Render the persisted sent weekly snapshot separately from blank professor editors, keyed by the selected week; this preserves sent history without resetting in-progress edits.
- Hermes descriptions use deterministic per-part variation from workout identity and factual comparisons, never infer physical condition or label the student wrong; saved evaluations remain stable on reread.
- Professor delete actions (student, workout, clear week) require no code or login, by explicit user choice; the UI only asks a Sim/Não confirmation.
