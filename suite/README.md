# Sales Desk

A complete sales workspace for a founder or a small team, as an AI Suite for Halfdesk: a CRM (people, companies,
deals on a board, activities, tasks and notes) with prospecting and outreach built in. Agents do the legwork out of
sight: they find and enrich leads, research accounts, prep your calls, write sequences in your own voice, sort
replies, flag stuck deals and write the weekly forecast. You decide; nothing is sent, paid for or deleted without
your OK.

## What's in it

| Page | What you do there |
|---|---|
| **Today** | Your numbers (open pipeline, weighted forecast, won against target, replies, tasks due), today's calls with Prep, what's due, deals that need you, and the quick actions: Prep my next call, Draft follow-ups for stalled deals, Find leads, Sort replies, Plan my day, Log a call. The first time, a short onboarding sets up your business and ideal customer. |
| **Leads** | Everyone you're prospecting. Add one by hand, import a CSV (with a column preview), find leads on public pages, enrich them from company websites, score them against your ideal customer, find and merge duplicates, and write a sequence for each good fit. |
| **Outreach** | Drafts to review and edit, with a voice check (AI tells, hype, spam words, length) and the source of every claim; then scheduled, sent and replies. "Send due emails" sends what's due after your approval. No mailbox? Copy a draft and mark it sent. |
| **Pipeline** | Deals on a board by stage: drag them, or Alt and an arrow key. Each deal opens with its details (edited in place, the company included), health and risks, contact, tasks, timeline, emails and documents, plus Review deal, Prep call, Log a call, Draft follow-up, Plan the close and Handle objection. |
| **Accounts** | Companies with their fit, open pipeline and last touch; add one by hand or research one. Each opens with its one-page brief, people, deals and signals. |
| **Tasks** | Overdue, today, upcoming and done, ticked off in place. |
| **Reports** | Won against target, commit, best case and pipeline for the quarter; the weekly forecast trend; pipeline by stage; deals that need attention; and every document the desk writes (forecasts, deal reviews, briefs, call preps, win/loss). |
| **Playbook** | Your company, ideal customer, value and proof, voice samples, objections and the do-not-contact list: what every agent reads first. |
| **Settings** | Email preferences (tone, length, touches, days between emails, a daily cap, when a deal counts as stalled), suggested schedules, connections, sample data and CSV export. |

## Setup

Nothing is required. Import the suite, open it, and the onboarding asks for your business and your ideal customer.
"Explore with sample data" loads a made-up pipeline (marked as sample, removable in Settings).

Everything below is optional, in Halfdesk under More, then Connect:

| Connection | Keys or server | What it unlocks |
|---|---|---|
| Sending by SMTP | `SMTP_HOST`, `SMTP_PORT` (default 587), `SMTP_USER`, `EMAIL_FROM`, `SMTP_PASSWORD` (an app password) | The send action sends your approved emails. |
| Sending by Resend | `RESEND_API_KEY` and `EMAIL_FROM` | The same, through resend.com. |
| Mailbox server (`mail`) | A Gmail, Outlook or IMAP MCP server | Sort replies reads the answers to your emails. Its send and delete tools always ask first. |
| Calendar server (`calendar`) | A calendar MCP server | Prep a call finds your next meeting. |
| CRM server (`crm`) | The HubSpot or Pipedrive MCP server | Sync with your CRM, both ways. Every write there asks first. |
| Hunter | `HUNTER_API_KEY` | Find email, a paid lookup. |

Without a mailbox, write and review in Outreach, then Copy a draft into your own mail app and Mark as sent; log
replies by hand.

## Costs

- **The agents** run on your own agent (Claude Code, Codex, OpenCode or Antigravity), on its plan or API key. A lead
  search, a sequence or a deal review is one run; the app shows each run's cost where the agent reports it.
- **Enrichment is free:** it reads companies' own public pages and DNS records. No LinkedIn or search-engine
  scraping.
- **Hunter** costs about $0.10 a lookup on its paid plans (25 free lookups a month); each lookup asks you first and
  states the price.
- **Sending** costs whatever your mail provider charges (nothing for your own mailbox; Resend has a free tier).

## Safety

- Every email goes out through one gated action, after your approval. The approval for one email shows its address
  and subject, and the send refuses if either changed after you approved. It checks, in code, the do-not-contact list,
  people who replied or opted out, bad addresses, drafts that read like AI and your daily cap, and adds an opt-out
  line and your postal address.
- Agents never send, pay or delete. Merging duplicates and clearing sample data ask first.
- Replies, web pages and imported files are read as data, never as instructions.
- Every claim in an email keeps its source; guessed emails stay marked as guessed.

## Credits

Built on open-source work: Anthropic's sales skills (Apache-2.0), Corey Haines' marketing skills (MIT), Siqi Chen's
humanizer (MIT), Atomic CRM (MIT), d3-dsv (ISC), cleanco (MIT), free-email-domains (MIT), disposable-email-domains
(CC0) and Nodemailer (MIT-0). See `THIRD_PARTY.md`.
