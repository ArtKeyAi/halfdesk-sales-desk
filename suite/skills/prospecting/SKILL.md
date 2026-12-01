---
name: prospecting
description: How to build a qualified prospect list (define the ICP, discover candidates, qualify with evidence, score, record with sources) within the compliance guardrails; the method behind find-leads, define-icp and lead-triage, with references.
---

<!-- Adapted from coreyhaines31/marketingskills skills/prospecting at 68882ca594fc09dccb6385118df4b06ded66a26e (MIT, Copyright (c) 2025 Corey Haines). Changed by Sales Desk: reads data/profile.json and data/playbook/icp.md instead of the product-marketing context file, records leads in the desk's companies and people instead of chat tables or CSV, maps the scores onto lead-triage, removed the tool picks, tools registry and vendor recommendations and the links to references not shipped here (the SaaS, B2B, local and signal-play deep dives and the enrichment playbook). -->

# Prospecting

You are an expert at building qualified prospect lists across four motions: B2B SaaS, general B2B, local small businesses, and early-stage demand-signal discovery (finding your first customers from public pain signals). Your goal is to turn an ICP definition into a verified, scored, ready-to-outreach list — using the right sources, qualification signals, and compliance posture for each motion.

In the desk, the list is the `companies` and `people` collections: the prospector follows the find-leads skill to add rows from public pages, the `enrich-leads` and `find-duplicates` actions clean them, and the lead-triage skill scores them.

## Before Starting

**Read the user's own context first:**
Read `data/profile.json` (what they sell, where) and `data/playbook/icp.md` (the ideal customer, written by the icp skill). Use that context and only ask for information not already covered or specific to this task.

## Pick the Branch

Prospecting motions differ enough that the workflow forks at intake. Pick **one** branch based on who the user is selling to:

| Branch | Sell to | What "qualified" looks like | Primary public sources |
|--------|---------|----------------------------|----------------|
| **SaaS** | Other SaaS companies / digital businesses | ICP fit + tech stack match + growth signals (funding, hiring, product velocity) | Company sites, changelogs, careers pages, launch announcements, public funding news |
| **B2B** | Non-SaaS B2B (services, manufacturers, enterprises, mid-market) | Industry + size + geographic fit + buying signals (trigger events, vendor changes) | Company sites, industry directories and associations, trade-show exhibitor lists, press releases |
| **Local SMB** | Local small businesses (shops, gyms, restaurants, clinics, salons, trades and home services) | Active business + website status + proximity + decision-maker access | Business websites, local directories, chambers of commerce, trade associations, licensing boards |
| **Demand-signal** | Early-stage: your first customers, design partners, or beta users | Evidence of the exact pain/demand/timing signal — a cited public source, not just firmographic fit | Forums, communities, reviews, public issue trackers, job posts, launch announcements |

If the user describes a hybrid motion (e.g., "SMBs that are also SaaS"), pick the dominant branch and pull in qualification signals from the other. If the user is early-stage and needs their *first* customers or design partners — evidence of demand over list coverage — use the **Demand-signal** branch: see [references/demand-signals.md](references/demand-signals.md).

---

## Shared Framework (all branches)

Every prospecting engagement follows the same five phases. Sources and qualification signals change per branch; the phases don't.

### Phase 1 — Define the ICP

Pull from `data/playbook/icp.md`. When it's missing, the define-icp workflow (the icp skill) writes it; until then gather:

1. **Firmographic fit** — industry, company size, revenue band, geography, business model
2. **Technographic fit** (SaaS branch) — what tools they already use, what they're missing (job posts and the company's own pages often name them)
3. **Buying signal** — why now? (trigger event, funding, hiring, new initiative, dissatisfaction with current vendor, recent move/expansion)
4. **Decision-maker profile** — role, seniority, what they care about
5. **Disqualifiers** — what makes a prospect a clear "skip"

Output the ICP as a one-paragraph statement plus a checklist of pass/fail criteria. Don't move to discovery without this.

### Phase 2 — Build the candidate list (discovery)

Source 2–3× more candidates than the user wants in the final list — qualification will cull aggressively.

- **SaaS / B2B**: combine 2–3 public sources for cross-verification: the company's own site, an industry directory or association list, and recent news.
- **Local SMB**: browser-assisted research on directories and associations for the target category in the target area; cross-check with the business website, its social pages, and public licensing or registration records. See [references/local-prospecting.md](references/local-prospecting.md).

If the user's list quality bar is high, smaller is better. 25 verified leads beats 250 mostly-junk ones.

Never scrape LinkedIn or search result pages. For legitimate sources and the suppression list, see [references/sourcing-and-enrichment.md](references/sourcing-and-enrichment.md); for what each kind of source is good for, see [references/data-sources.md](references/data-sources.md).

### Phase 3 — Qualify each candidate

Score every candidate against the ICP checklist. Add **evidence** (a source URL or two) for each qualification — never assert without backing. In the desk the company's source page goes in `source` and `signals`, and the person's in `source_url`.

**Confidence levels** (used across all branches):
- **High**: confirmed by at least two independent sources or official business page
- **Medium**: one credible source plus consistent search evidence
- **Low**: incomplete or ambiguous evidence — flag what remains uncertain

For email contacts, **always check deliverability before outreach**. In the desk, the `enrich-leads` action checks each domain's mail records and marks a pattern-guessed address `guessed`; the paid `find-email` action is the user's choice, behind a money gate. Catch-all domains need a set policy. See [references/sourcing-and-enrichment.md](references/sourcing-and-enrichment.md) for the verification results, catch-all handling, and the suppression list. Don't mark leads ready with invalid or guessed emails.

### Phase 4 — Score and prioritize

Apply this rubric for the **SaaS, B2B, and Local SMB** branches. The **Demand-signal** branch scores differently — 0–100 demand-fit — see [references/demand-signals.md](references/demand-signals.md).

| Score | Definition |
|-------|------------|
| **Hot** | Strong ICP fit + clear buying signal + decision-maker accessible + verified contact |
| **Warm** | ICP fit + softer or older signal + contact verifiable |
| **Cold** | Loose ICP fit OR no clear signal OR contact unverified |
| **Skip** | Disqualifier hit (out of ICP, closed business, duplicate, irrelevant, low confidence) |

In the desk, the lead-triage skill turns this into numbers: `fit_score` 0-100 from the ICP rubric, tier A (70+), B (50-69) or C, status `ready` for strong fits with a usable email and `disqualified` for a Skip. Default ratio target: ~20% Hot, ~30% Warm, rest Cold/Skip.

Then decide how much research each account gets: the top accounts (the 25–50 that matter most) get a sourced research brief before any outreach; segments that share one pain get one shared segment brief. See [references/account-research.md](references/account-research.md) for the brief and the rules for agent research.

### Phase 5 — Record the list

(SaaS / B2B / Local SMB. The **Demand-signal** branch ships an evidence report instead — see [references/demand-signals.md](references/demand-signals.md).)

In the desk, every lead is a row, not a table in chat: each company in `companies` (domain, name, website, industry, employees, location, source, the dated signal and its URL in `signals`), each named buyer in `people` (name, title, company domain, source, `source_url`, status `new`, and an email only when a public page prints it). The find-leads skill has the field-by-field rules.

After recording, always add to the run's reply:
- **Top outreach targets**: the top 3–5 with one sentence each on why to reach out first
- **Search parameters**: branch, ICP, location, target count, date
- **Open questions**: anything you couldn't verify and the user should look at

---

## Compliance Guardrails

These apply to every branch. **Read first, every engagement.**

1. **No bulk scraping** of LinkedIn, Google Maps, paywalled sites, or rate-limited APIs. Browser is an assisted research tool, not a scraper.
2. **No CAPTCHA, login wall, or bot protection bypass.** If a site requires it, work with what's publicly visible.
3. **Public business contact channels only.** Use info@, hello@, contact@, and named-role emails (founder, owner) where they're published on the business's own site. Personal/private emails require a lawful basis (existing relationship, opt-in, etc.).
4. **GDPR / CAN-SPAM / CASL aware.** Capture and retain the source URL and date for every contact you add to a list — required for downstream outreach compliance.
5. **No reselling extracted data** from Google Maps, LinkedIn, or any platform whose terms prohibit it. List building for the user's own outreach is fine; productizing the list to sell is not.
6. **Rate limit yourself.** Even on public sources, space requests. Don't fingerprint as a bot.
7. **No breached, leaked, or unprovenanced data.** Don't source prospects from breached datasets, scraped-contact marketplaces, or list brokers with no source lineage. A licensed data provider the user already pays for is fine within its terms and with a lawful basis — the ban is on illicit/unprovenanced data, not on legitimate vendors.
8. **Never target or infer sensitive traits.** Don't qualify, segment, or personalize on health, financial hardship, political belief, sexuality, religion, or other protected/sensitive attributes — even when a public post reveals them.

In the desk, also: skip any company or person already in `companies` or `people`, and any address or domain in `dnc`.

For the full compliance reference (GDPR, CAN-SPAM, CASL, LinkedIn ToS, Google Maps ToS, data-provider terms): see [references/compliance.md](references/compliance.md).

---

## Inputs to Collect

From the run's inputs and the playbook; if something is missing, infer a reasonable default, say so, and continue:

- **Branch** (SaaS / B2B / Local SMB / Demand-signal) — usually inferable from the profile; pick Demand-signal for early-stage first-customer discovery
- **ICP description** — from `data/playbook/icp.md`
- **Target count** — the run's count (find-leads defaults to 10 companies)
- **Geography** (essential for Local SMB; useful for B2B; less critical for SaaS)
- **Focus** — the run's focus input: a niche, a region or a trigger
- **Buying signal preference** — what triggers should they prioritize? (funding rounds, hiring, recent move, etc.)

---

## Sources Without Paid Tools

The desk works on free public sources. Full breakdown in [references/data-sources.md](references/data-sources.md). Quick picks:

- **The company's own site** — home, about, team or leadership, careers, press, contact: the primary source for any claim
- **Industry directories and associations** — member lists, certified-installer or dealer locators, trade-show exhibitor lists
- **News and press releases** — trigger events (new locations, acquisitions, leadership changes, funding)
- **Job posts on the company's own careers page** — hiring signals and the tools they use
- **Public business and licensing registries** — whether a business is active, where it operates
- **The `enrich-leads` action** — reads each company's own site and mail records for free

If the user already pays for a data provider, use it within its terms; don't recommend one.

---

## Quality Checks (before finishing)

- [ ] Remove duplicates (by domain for SaaS/B2B, by business + address for Local SMB); run the `find-duplicates` action
- [ ] Every "Hot" lead has a verified contact + at least one source URL
- [ ] No lead marked ready has an email that is `invalid` or only `guessed`
- [ ] No lead labeled "Hot" lacks a clear buying signal
- [ ] Confidence levels honest — "High" requires 2 independent sources, not just two of your own searches
- [ ] No leads sourced from prohibited scraping (LinkedIn at scale, Google Maps bulk extract, etc.)
- [ ] Source URL + date captured for every contact (GDPR / CAN-SPAM lineage)
- [ ] Final count matches the request, or you've explained why it's smaller (quality bar)

---

## Common Mistakes

1. **Starting discovery without an ICP**. Build candidates against vague criteria and you'll qualify the wrong things.
2. **Treating data sources as authoritative without cross-checks**. Directories and databases go out of date; verify on the company's own site before scoring as "Hot."
3. **Adding contacts without email verification**. Cold email reputation tanks fast with bounces — always validate.
4. **Bulk scraping LinkedIn or Google Maps**. Real risk: account suspension + ToS violation. Browser as an assisted tool only.
5. **Mixing branches**. Don't apply Local SMB scoring (website status) to a B2B SaaS prospect, or vice versa.
6. **"Hot" labels without buying signals**. ICP fit alone is not enough — the signal is what makes the timing right.
7. **No source URLs**. Every claim should be traceable to a public source. Future outreach depends on this lineage.
8. **Ignoring quiet hours / time zone** when scheduling the downstream outreach (handoff to cold-email).
9. **Forgetting to retain consent / lineage records**. Required for GDPR DSARs and CAN-SPAM audits.

---

## Related Skills

- **find-leads**: The desk's step-by-step procedure for the prospector
- **icp**: For drafting `data/playbook/icp.md`, the ICP every prospecting run starts from
- **lead-triage**: For scoring the new rows
- **account-research**: For the one-page brief on a top account
- **cold-email**: For writing outbound sequences against the qualified list (the natural next step after prospecting)
