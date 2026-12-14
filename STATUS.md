# Status

**0.2.1, Brave, 2026-12-14.** Halfdesk's browser extension now works in Brave too: the README, AGENTS.md and
Settings say Chrome, Edge or Brave. No code change. `validate` (app kit) clean, typecheck clean, 26 script tests pass
(`node --test test/*.test.mjs`).

**0.2.0, the browser and TinyFish, 2026-12-11.** One check the person starts uses their own browser (M12), reading
only: Research in your browser (`research-in-browser`) reads a company's site, the one LinkedIn profile or company
page they name and up to three pages they give, and writes research notes to `reports/research/` (each fact with its
page) plus dated signals on the company. Its feature is off by default and no other run opens the browser: briefs,
call preps and emails use the notes already taken. The lead, company and deal sheets carry the button with a quiet tip,
Accounts' header opens the full form, and the notes show as "Read in your browser" on the sheets. TinyFish (sign-in)
is optional research: `search` and `fetch_content` read, automation behind a money gate. `validate` (the app
checkout's CLI) has no problems, the type check passes, 26 script tests pass, and screenshots of the person, company
and deal sheets and Accounts look right. One app issue recorded (DECISIONS 33): a `browser:` suite's every run waits
for the browser at its start until it's connected or set to Run without it.

**0.2.0, M11's setup format, 2026-12-10.** The app's setup chat sets the desk up: `profile` (business, voice,
audience), five features (Hunter, sending by Gmail, Resend or a mail server, and replies, calendar and CRM sync off at
first), the services in the catalog's names (Hunter, Resend and Pipedrive by sign-in), four questions and "Draft your
ideal customer" as the first win. The onboarding is gone; Today shows `<SetupChecklist/>`, and Settings' connections
open the app's setup. Scripts reach services through `scripts/lib/services.mjs`. `halfdesk validate` (M11 kit) has no
problems, the type check passes, 26 script tests pass (`node --test test/scripts.test.mjs test/services.test.mjs`),
and screenshots of Today and Settings look right. Not tried in the app: sign-ins, the just-in-time waits, real keys.

**Done (Phase 3 complete).** Validate green (0 errors, 0 warnings). Every page screenshotted: demo data in light and
dark at 1024, 1280 and 1920 px, plus empty and worst-case passes. Imported in a test instance: Setup shows no
blockers, and the onboarding and CSV import work. One real Codex run (Log a call): its send gate held, was rejected
(nothing sent), then approved to the fake SMTP server. Packed as `sales-desk-0.1.0.dsuite`. The final report is
`FINAL-REPORT.md`. Blockers: none.

## App issues

Six, listed in `FINAL-REPORT.md` under "App issues found" (one already fixed in the CLI at `5566454`).
