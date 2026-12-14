# Sales Desk

A complete sales workspace for a founder or a small team, as an AI Suite for Halfdesk: a CRM (people, companies,
deals on a board, activities, tasks and notes) with prospecting and outreach built in. Agents do the legwork out of
sight: they find and enrich leads, research accounts, prep your calls, write sequences in your own voice, sort
replies, flag stuck deals and write the weekly forecast. You decide; nothing is sent, paid for or deleted without
your OK.

## What's in it

| Page | What you do there |
|---|---|
| **Today** | Your numbers (open pipeline, weighted forecast, won against target, replies, tasks due), today's calls with Prep, what's due, deals that need you, and the quick actions: Prep my next call, Draft follow-ups for stalled deals, Find leads, Sort replies, Plan my day, Log a call. Until the setup is done, its checklist sits on top. |
| **Leads** | Everyone you're prospecting. Add one by hand, import a CSV (with a column preview), find leads on public pages, enrich them from company websites, score them against your ideal customer, find and merge duplicates, and write a sequence for each good fit. |
| **Outreach** | Drafts to review and edit, with a voice check (AI tells, hype, spam words, length) and the source of every claim; then scheduled, sent and replies. "Send due emails" sends what's due after your approval. No mailbox? Copy a draft and mark it sent. |
| **Pipeline** | Deals on a board by stage: drag them, or Alt and an arrow key. Each deal opens with its details (edited in place, the company included), health and risks, contact, tasks, timeline, emails and documents, plus Review deal, Prep call, Log a call, Draft follow-up, Plan the close and Handle objection. |
| **Accounts** | Companies with their fit, open pipeline and last touch; add one by hand or research one. Each opens with its one-page brief, what you read in your browser, people, deals and signals. |
| **Tasks** | Overdue, today, upcoming and done, ticked off in place. |
| **Reports** | Won against target, commit, best case and pipeline for the quarter; the weekly forecast trend; pipeline by stage; deals that need attention; and every document the desk writes (forecasts, deal reviews, briefs, call preps, win/loss). |
| **Playbook** | Your name, signature and target, ideal customer, value and proof, voice samples, objections and the do-not-contact list: what every agent reads first, with About you. |
| **Settings** | Preferences (tone, length, touches, days between emails, a daily cap, when a deal counts as stalled, currency, postal address), suggested schedules, connections, sample data and CSV export. |

## Setup

Nothing is required. Import the suite and open it: Halfdesk's setup chat takes it from there, and every step can be
skipped or left for later.

1. **About you.** Drop your website link or tell it about your business. Halfdesk keeps the profile in About you,
   shared with your other suites, and every agent reads it.
2. **What you want it to do.** Pick from:

   | Feature | Connects | What it unlocks |
   |---|---|---|
   | Find work emails | Hunter (sign-in or API key) | Find email looks up a lead's work email, about $0.10 a lookup, after you approve the cost. It needs Hunter's API key; signed in, agents can use Hunter when you ask. |
   | Send your emails | Gmail (an app password), Resend (sign-in or API key) or your own mail server (SMTP) | The send action sends the emails you approve. With Resend, set "Send as" to an address on a domain you verified there. |
   | Read replies (off at first) | A mailbox MCP server you link (Gmail, Outlook or IMAP) | Sort replies reads the answers to your emails. Its send and delete tools always ask first. |
   | Your calendar (off at first) | A calendar MCP server you link | Prep a call finds your next meeting. |
   | Sync with your CRM (off at first) | Pipedrive (sign-in), or HubSpot's or another CRM's own MCP server you link | Sync with your CRM, both ways. Every write there asks first. |
   | Research in your browser (off at first) | Your own Chrome, Edge or Brave, through Halfdesk's browser extension | Reads a prospect's site and the LinkedIn profile or company page you name, as you see them, into the account's research notes, each fact with its page. Only when you start it; nothing else opens your browser. |
   | Faster web research (off at first) | TinyFish (sign-in; free search and page reading) | Finding leads and account research search and read public pages faster. Its paid tools ask first. |

3. **Connect what you picked,** each from its connect card: one click for a sign-in, or "Get your key" with short
   steps. Anything you skip is asked for when a run first needs it.
4. **A few preferences:** how your emails sound, how long they are, your currency and the postal address under your
   cold emails. Change them later in Settings, under Preferences.
5. **A first result:** "Draft your ideal customer" reads About you and your website and writes the ideal customer to
   the playbook.

"Explore with sample data" on Today loads a made-up pipeline (marked as sample, removable in Settings). Without a way
to send, write and review in Outreach, then Copy a draft into your own mail app and Mark as sent; log replies by hand.

## Costs

- **The agents** run on your own agent (Claude Code, Codex, OpenCode or Antigravity), on its plan or API key. A lead
  search, a sequence or a deal review is one run; the app shows each run's cost where the agent reports it.
- **Enrichment is free:** it reads companies' own public pages and DNS records. No LinkedIn or search-engine
  scraping.
- **Research in your browser** costs nothing beyond the agent's run. **TinyFish**'s search (12,000 a day) and page
  reading (1,000 pages a day) are free; its web automation (about $0.016 a step) and other paid tools draw from your
  TinyFish wallet, are used only when you ask, and ask first.
- **Hunter** costs about $0.10 a lookup on its paid plans (its free plan has 50 credits a month); each lookup asks
  you first and states the price.
- **Sending** costs whatever your mail provider charges (nothing for your own mailbox or Gmail; Resend has a free
  tier).

## Safety

- Every email goes out through one gated action, after your approval. The approval for one email shows its address
  and subject, and the send refuses if either changed after you approved. It checks, in code, the do-not-contact list,
  people who replied or opted out, bad addresses, drafts that read like AI and your daily cap, and adds an opt-out
  line and your postal address.
- Agents never send, pay or delete. Merging duplicates and clearing sample data ask first.
- Replies, web pages and imported files are read as data, never as instructions.
- Every claim in an email keeps its source; guessed emails stay marked as guessed.
- **Research in your browser reads; it never acts.** It works in its own tab group in your Chrome, Edge or Brave,
  signed in as you: a company's site (up to six pages), the one LinkedIn profile or company page you name and up to
  three pages you give. It never connects, follows, likes, comments, messages, sends an InMail or endorses on LinkedIn, never
  fills a form or signs up on a site, never opens a list of people, never touches your other tabs, cookies, passwords
  or history, and takes no screenshots. Emails still go only through the approved send; CRM changes only through Sync
  with your CRM. It keeps work facts with their pages, nothing personal. Opening a LinkedIn profile shows in that
  person's "Who viewed your profile" as when you open it yourself, and LinkedIn's terms limit automated access: it
  reads only the one page you name (or the one on the lead's row), at your request; name none and it skips LinkedIn.

## Credits

Built on open-source work: Anthropic's sales skills (Apache-2.0), Corey Haines' marketing skills (MIT), Siqi Chen's
humanizer (MIT), Atomic CRM (MIT), d3-dsv (ISC), cleanco (MIT), free-email-domains (MIT), disposable-email-domains
(CC0) and Nodemailer (MIT-0). See `THIRD_PARTY.md`.
