# Sales Desk: final report

## What was built

A CRM with prospecting and outreach for a founder or a small team (`suites\sales-desk\suite`, packed as
`sales-desk-0.1.0.dsuite`, 148 files, no data). Validate: 0 errors, 0 warnings.

**Pages:** Today (KPIs, quick actions, calls with Prep, tasks, deals that need you, replies, pipeline by stage, getting
started; a five-step onboarding on first run), Leads (CSV import with a column preview, find, enrich, score,
duplicates), Outreach (drafts edited in place with a voice check and sources, scheduled, sent, replies), Pipeline
(drag-and-drop board with keyboard moves, or a table), Accounts, Tasks, Reports (forecast, weekly trend, pipeline by
stage, deals that need attention, every document), and Playbook, Settings, Activity at the foot. Deal, person and
company sheets open from anywhere, with inline editing, timeline, tasks, emails and documents.

**Data:** 9 collections (companies, people, deals, activities, tasks, emails, replies, dnc, forecasts).
**Verbs:** 17 workflows (four subagents: prospector, researcher, writer, analyst) and 11 actions.
**Gates:** `send` (send-email, which owns SMTP_PASSWORD and RESEND_API_KEY and refuses do-not-contact, replied and
opted-out people, invalid addresses, AI-sounding drafts and anything over the daily cap in code), `money`
(find-email, Hunter, $0.10 a lookup), `delete` (merge-duplicates, clear-samples); MCP mail send and delete tools gated.
Every key and MCP server is optional.

## Sources copied (all in `suite/THIRD_PARTY.md`, licences in `suite/third_party/`)

- anthropics/knowledge-work-plugins `sales/` (Apache-2.0): 14 skills, adapted with change notices.
- coreyhaines31/marketingskills (MIT): cold-email, prospecting, sales-enablement and references.
- blader/humanizer (MIT): human-voice, every example rewritten (its Wikipedia quotes, CC BY-SA, removed).
- marmelab/atomic-crm (MIT): the board's grouping and move logic, relative dates, import column names.
- d3-dsv (ISC), cleanco terms (MIT), free-email-domains (MIT), disposable-email-domains (CC0), nodemailer v9.1.1 (MIT-0).

## Screenshots

`C:\Users\Yossuf\Desktop\dashagent\suites\sales-desk\screenshots\`: `demo\` (every page at 1024, 1280 and 1920 px,
light and dark), `empty\`, `worst\`, and `app\` (the test instance).

## Tested

- 17 script tests (`node --test test/scripts.test.mjs`) against a fake SMTP server (9631) and a fake site (9634),
  including the send refusals, threading, the footer and the cap; every ungated action through `dashagent run`; the
  gated ones exit 4 at their gate.
- Every page on demo, empty and worst-case data; fixes for each break found.

TEST-INSTANCE-RESULTS

## Not tested, and why

- Resend and Hunter success paths: real paid APIs; only their refusals without keys are tested.
- Mailbox, calendar and CRM MCP servers: none connected (they need the user's accounts).
- Real web prospecting (find-leads) with an agent: it would spend the user's plan on a long run.

## App issues found

1. `proposeSchedule` took only workflow targets while AUTHORING.md showed action targets (fixed in the CLI at
   `5566454`).
2. The packaged runtime lacks `c92de75` (a sticky table column keeps its button's label): row buttons shrink to their
   icon. Worked around by keeping row verbs in the record sheets.
3. The frame blocks `<form onSubmit>` (no `allow-forms`), reported by SEO Studio; Sales Desk uses buttons and Enter
   keys instead.
4. A table column without `render` reads `row[key]`, not `row.fields[key]`, for record rows: easy to get wrong, worth a
   line in AUTHORING.md.
