# Third-party code and content

Sales Desk is Apache-2.0. It copies and adapts the permissively licensed work below. Each source's original licence
text is in `third_party/<repo>/LICENSE`; copied files keep their own headers, and adapted ones say what changed.

## Dashboard

### Atomic CRM

- **Source:** https://github.com/marmelab/atomic-crm at commit `0ca1989b3a0f64d6a2032c52adfb0584d6f090bd`
- **Licence:** MIT, Copyright (c) 2024-present, Francois Zaninotto, Marmelab (`third_party/atomic-crm/LICENSE`)
- **What:** the board's grouping of deals by stage (`getDealsByStage`, from `src/components/atomic-crm/deals/stages.ts`)
  and the local move of a deal between columns (`updateDealStageLocal`, from `deals/DealListContent.tsx`), now in
  `dashboard/lib/board.ts`; the relative date words (`getRelativeTimeString`, from `deals/dealUtils.ts`), now
  `formatDay` in `dashboard/lib/data.ts`.
- **Changed:** rewritten for record rows and the dashboard SDK (no react-admin, date-fns or drag library); a deal with
  an unknown stage goes to the first column; columns sort by close date then amount instead of a stored index, so a move
  writes one row; dates are read in local time and say "Today", "Tomorrow" or a weekday.

## Skills

### anthropics/knowledge-work-plugins (Apache-2.0)

- Source: https://github.com/anthropics/knowledge-work-plugins/tree/0f9465302d18cc503f46846404d270678dc2e971/sales/skills
- Commit: 0f9465302d18cc503f46846404d270678dc2e971
- Licence: Apache-2.0, `third_party/knowledge-work-plugins/LICENSE`. Copyright: Anthropic, PBC. The repo has no NOTICE file.
- Changes common to all 14 (stated at the top of each file, as Apache-2.0 section 4(b) requires): frontmatter reduced to `name` and a desk `description`; the Cowork "Rules" block replaced with five desk rules; "Tools used" replaced with "What it reads" (collections, `data/profile.json`, `data/playbook/*.md`, `reports/`, optional MCP `mail`, `calendar`, `crm`); "the CRM" pointed at the suite's fields; Output rewritten to the document path and frontmatter from suite.yaml and the fields and rows each may set (stage, amount, close date go under "Suggested updates"); artifacts, Pages, Slides, Office and SharePoint links, Slack and chat, Gong and Drive steps, connector permission talk, hand-offs to skills not shipped (update-opportunity, log-activity, schedule-meeting, renewal-radar, deal-slip-scenario, deal-advance-gap, customer-voice, route-lead) and the "How it adapts" tier block removed.

Each skill's source is `https://github.com/anthropics/knowledge-work-plugins/blob/0f9465302d18cc503f46846404d270678dc2e971/sales/skills/<name>/SKILL.md`.

| Skill | Source path | Specific changes |
|---|---|---|
| account-research | sales/skills/account-research/SKILL.md | desk and dnc check instead of CRM owner check; public pages only; writes reports/accounts/<domain>.md; appends dated signals, sets researched_at; adds talking points and likely objections |
| call-prep | sales/skills/call-prep/SKILL.md | resolves the call from tasks or the calendar server; activities stand in for transcripts; writes reports/calls/<date>-<slug>.md; adds a "log the call" task |
| call-summary | sales/skills/call-summary/SKILL.md | from the log-call notes: a call activity, tasks per commitment, a draft emails row, next_step/next_step_date/last_activity; stage, amount, close date as suggestions in the activity; internal chat summary dropped |
| draft-outreach | sales/skills/draft-outreach/SKILL.md | sequence by the touches and gap_days parameters as draft emails rows with facts; opt-out line in the body, postal address left to send-email; sales-engagement step dropped |
| lead-triage | sales/skills/lead-triage/SKILL.md | ICP rubric from icp.md (default rubric added), fit_score/fit_reason/tier/status mapping, tier bands, definition of a usable email; owner routing and chat handoff dropped |
| deal-review | sales/skills/deal-review/SKILL.md | default stage exit criteria and probabilities added; stalled_days in the adjustment table; writes reports/deals/<deal>-review-<date>.md; sets health, risk, probability |
| deal-signals | sales/skills/deal-signals/SKILL.md | stalled_days threshold; renewal signal dropped; close-date-past signal added; feeds follow-up-stalled and weekly-forecast; read-only |
| forecast | sales/skills/forecast/SKILL.md | buckets by the deals' forecast field, cumulative best case, numbers from the check-pipeline row; writes reports/forecasts/<monday>.md and the forecasts row notes; category changes as suggestions |
| pipeline-review | sales/skills/pipeline-review/SKILL.md | desk stages, stalled_days, target from forecasts or profile; output goes into the forecast document; read-only |
| win-loss-review | sales/skills/win-loss-review/SKILL.md | 180-day window, sample sizes stated, per-rep cuts dropped; writes reports/winloss/<date>.md; loss-reason backfills as suggestions |
| handle-objection | sales/skills/handle-objection/SKILL.md | evidence from closed deals, replies, activities and the playbook; writes reports/objections/<date>-<slug>.md; appends to data/playbook/objections.md; short form for call preps |
| daily-briefing | sales/skills/daily-briefing/SKILL.md | from tasks, deals, replies, emails (calendar optional); writes reports/daily/<date>.md; adds up to five tasks |
| inbox-sweep | sales/skills/inbox-sweep/SKILL.md | works on the replies collection; buckets mapped to the eight reply kinds; sets people status, stops sequences, adds unsubscribes to dnc, drafts answers as emails rows; bounces handled as failed emails |
| close-plan | sales/skills/close-plan/SKILL.md | writes reports/deals/<deal>-close-plan-<date>.md; our steps as tasks; next_step set; close date as a suggestion; Docs and Sheets output dropped |

### coreyhaines31/marketingskills (MIT)

- Commit: 68882ca594fc09dccb6385118df4b06ded66a26e
- Licence: MIT, `third_party/marketingskills/LICENSE`. Copyright (c) 2025 Corey Haines.
- Common changes: frontmatter reduced to `name` and `description` (metadata version dropped); the product-marketing context lookups replaced with `data/profile.json` and `data/playbook/`; tools registry, `tools/integrations` links and vendor recommendations removed; links to references and skills not shipped here removed or replaced; text otherwise kept.

| Copied | Source | Changes |
|---|---|---|
| `skills/cold-email/SKILL.md` | https://github.com/coreyhaines31/marketingskills/blob/68882ca594fc09dccb6385118df4b06ded66a26e/skills/cold-email/SKILL.md | a precedence line (the desk's parameters and send rules win); "Before You Send" notes what send-email enforces; "Beyond Email" condensed (LinkedIn, cadence and plays references not shipped); AI-tell list points at human-voice; Tool Integrations removed; related skills re-pointed |
| `skills/cold-email/references/` (follow-up-sequences, personalization, subject-lines, reply-handling, deliverability, frameworks) | https://github.com/coreyhaines31/marketingskills/tree/68882ca594fc09dccb6385118df4b06ded66a26e/skills/cold-email/references | follow-up-sequences, subject-lines, frameworks: header only. personalization: closing pointer by path. deliverability: vendor tools table and registry link replaced with "In the desk". reply-handling: reply kinds mapped to the desk's, the "agent alone" table rewritten as what the agent sets versus what waits for the user (the agent never sends or removes), Slack and other-skill pointers replaced |
| `skills/prospecting/SKILL.md` | https://github.com/coreyhaines31/marketingskills/blob/68882ca594fc09dccb6385118df4b06ded66a26e/skills/prospecting/SKILL.md | sources table re-aimed at public pages; output recorded in companies and people instead of chat tables or CSV; Hot/Warm/Cold mapped to lead-triage; tool quick picks and Tool Integrations removed; links to the SaaS, B2B, local, signal-plays and enrichment-playbook references (not shipped) removed |
| `skills/prospecting/references/` (compliance, data-sources, sourcing-and-enrichment, demand-signals, account-research, local-prospecting) | https://github.com/coreyhaines31/marketingskills/tree/68882ca594fc09dccb6385118df4b06ded66a26e/skills/prospecting/references | compliance: two tool names replaced, an "In the desk" section added. data-sources: free sources first, integration links, Truelist and Ploy sections, bundled-CLI mention removed, Hunter pointed at find-email, sequencing rewritten. sourcing-and-enrichment: desk sources first, vendor and product names and the enrichment-playbook link removed, verification and suppression mapped to email_status and dnc. demand-signals: tools not present here replaced with reading the original page, the brief pointed at data/playbook/, evidence recorded in desk fields, HTML-report pointer removed; its MIT pattern credit (first-customer-finder, Kappaemme) kept. account-research: signal-plays and competitor-profiling links replaced with inline tier definitions. local-prospecting: unchanged |
| `skills/sales-enablement/SKILL.md` | https://github.com/coreyhaines31/marketingskills/blob/68882ca594fc09dccb6385118df4b06ded66a26e/skills/sales-enablement/SKILL.md | brand and design file lookups and the designskills hand-off removed; deck-frameworks and one-pager-templates links removed (not shipped); persona table and examples re-aimed at owner-run businesses; proof tied to the user's records; Tool Integrations removed |
| `skills/sales-enablement/references/` (objection-library, cold-call-scripts, demo-scripts, win-loss-analysis) | https://github.com/coreyhaines31/marketingskills/tree/68882ca594fc09dccb6385118df4b06ded66a26e/skills/sales-enablement/references | objection-library: one line on proof from the user's own playbook. cold-call-scripts: cadence and compliance pointers re-aimed. demo-scripts, win-loss-analysis: header only |

### blader/humanizer (MIT)

- Source: https://github.com/blader/humanizer/blob/a32f24407364c74c812b43c15926d638bee1e072/SKILL.md
- Commit: a32f24407364c74c812b43c15926d638bee1e072
- Licence: MIT, `third_party/humanizer/LICENSE`. Copyright (c) 2025 Siqi Chen.
- Copied as `skills/human-voice/SKILL.md`. Kept: the six-cause explanation, the working method, the 26 patterns and their "watch for" and "problem" text, "When not to act". Changed: re-aimed at sales emails (subject lines, openers, follow-ups, replies), tied to `data/playbook/voice.md`, the tone and length parameters and the `check-voice` action; an "Email checks" section added; no dashes in emails even when the sample uses them; pattern 24 re-aimed at subject lines. Every example (all Before/After blocks and the inline examples in the prose) is new and original. None of the source's examples survive (6-word overlap check against the source's blockquotes: 0 hits), including the ones quoted from Wikipedia's "Signs of AI writing" (CC BY-SA, not allowed here). The README isn't copied. A one-line credit links to the Wikipedia page, with no quoted text.

### Original skills (Apache-2.0, like the suite)

- `skills/icp/SKILL.md`, `skills/find-leads/SKILL.md`: written for Sales Desk; they use the prospecting skill's method and references.

## Scripts

Copied with `tools/vendor.mjs` (in the developer project) from read-only clones; nothing in a clone was run.

### d3-dsv: `scripts/lib/dsv.mjs`

- Source: https://github.com/d3/d3-dsv, commit 485751b00344f95f0fd9aee75e262ee09eef7f88 (`src/dsv.js`, `src/csv.js`).
- Licence: ISC. Copyright 2013-2026 Mike Bostock. The licence text is at the top of the file and in
  `third_party/d3-dsv/LICENSE`.
- Changed: the two files merged into one ES module; `export default function(delimiter)` became the named export
  `dsvFormat`; TSV and `autoType` left out. Parser and formatter code unchanged. Added at the end (marked): `detectDelimiter`
  (comma, semicolon or tab, from the first line outside quotes) and `readDelimited` (drops a UTF-8 BOM, detects the
  separator, skips empty rows).

### cleanco: `scripts/lib/legal-terms.mjs` and `scripts/lib/company-name.mjs`

- Source: https://github.com/psolin/cleanco, commit 0c10684c62cff9b51472ba30153f27e17415a654 (`cleanco/termdata.py`,
  `cleanco/clean.py`).
- Licence: MIT. Copyright (c) 2015 Paul Solin. Licence text at the top of `legal-terms.mjs`, credit in
  `company-name.mjs`, and `third_party/cleanco/LICENSE`.
- Changed: `legal-terms.mjs` is generated: the terms of `terms_by_type` and `terms_by_country` merged, de-duplicated and
  sorted (697 terms). `company-name.mjs` ports `prepare_default_terms`, `strip_tail` and `custom_basename` (suffix only)
  to JavaScript; it never strips a whole name; accents are removed with NFKD plus a short map of our own (cleanco's
  `non_nfkd_map.py`, itself from a Stack Overflow answer, is not ported); `basename()` then lowercases, reads "&" as
  "and" and drops punctuation, for matching.

### free-email-domains: `scripts/lib/free-email-domains.json`

- Source: https://github.com/microlinkhq/free-email-domains, commit 975428090378f75be00c0643606d1c7f831d5762
  (`domains.json`, 35,283 domains).
- Licence: MIT. Copyright © 2017 Microlink <hello@microlink.io> (microlink.io). `third_party/free-email-domains/LICENSE`.
- Changed: minified only. Note: the list also holds disposable domains, so the scripts check the disposable list first.

### disposable-email-domains: `scripts/lib/disposable-domains.json`

- Source: https://github.com/disposable-email-domains/disposable-email-domains, commit
  41ba78282d3e9a0b4f27d5d5f2c1d1d59ea82518 (`disposable_email_blocklist.conf`, 10,487 domains).
- Licence: CC0 1.0 (public domain dedication); no copyright line. `third_party/disposable-email-domains/LICENSE`.
- Changed: one domain a line turned into a JSON array (lowercased, de-duplicated).

### nodemailer v9.1.1: `scripts/vendor/nodemailer/`

- Source: https://github.com/nodemailer/nodemailer, tag v9.1.1, commit ad4513f2a179e0484f9c95948211c186ba3ce7c9.
- Licence: MIT-0. Copyright (c) 2011-2023 Andris Reinman. `third_party/nodemailer/LICENSE`.
- Changed: nothing. `lib/` copied as it is to `vendor/nodemailer/lib/`, plus the package's `package.json` beside it
  (`lib/` requires `../package.json` and `../../package.json` for its name and version, and with no `"type"` field it
  keeps `lib/*.js` CommonJS wherever the suite is installed). Loaded from `lib/mail.mjs` with `createRequire`.
- Read before vendoring: no dependencies (only Node built-ins), no install scripts that run (its `scripts` are test
  and lint commands), no network on load (the Ethereal URLs are only used by `createTestAccount`, which we never call;
  `sendmail-transport` requires `child_process` but is never used).

### Atomic CRM: `scripts/lib/columns.mjs` (column names only)

- Source: https://github.com/marmelab/atomic-crm, commit 0ca1989b3a0f64d6a2032c52adfb0584d6f090bd
  (`src/components/atomic-crm/contacts/useContactImport.tsx`).
- Licence: MIT. Copyright (c) 2024-present, Francois Zaninotto, Marmelab. `third_party/atomic-crm/LICENSE`.
- Changed: only the contact import's column names (first_name, last_name, title, company, email_work, email_home,
  email_other, phone_work, phone_home, phone_other, background, linkedin_url) are reused, as header names in the
  import's column map; no code is copied.

### Our own scripts (no third-party code)

`records.mjs`, `similarity.mjs` (Jaro-Winkler), `voice.mjs`, `mail.mjs`, `samples.mjs` and the eleven action scripts;
`tools/vendor.mjs`, `tools/make-demo.mjs`; everything in `test/`. The voice rules follow the suite's human-voice skill
(MIT, blader/humanizer), but no text of it is copied.
