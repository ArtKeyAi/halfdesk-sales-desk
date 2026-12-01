<!-- From coreyhaines31/marketingskills skills/prospecting/references/data-sources.md at 68882ca594fc09dccb6385118df4b06ded66a26e (MIT, Copyright (c) 2025 Corey Haines). Changed by Sales Desk: put the free sources first, removed the integration links, the tools registry, the email-verifier and visitor-identification partner sections and the bundled-CLI mention, pointed Hunter at the find-email action, and rewrote the sequencing for the desk's actions. The remaining tool notes are kept as background for users who already have those tools. -->

# Prospecting Data Sources

Source selection guide for prospecting across all branches. The desk runs on free public sources; paid tools are background for a user who already has them. Never recommend a paid tool.

---

## Free / browser-only (the desk's default)

- **Business websites + About, team, careers and press pages** — primary source for any claim
- **Industry directories, associations, certified-installer and dealer locators, trade-show exhibitor lists** — discovery for B2B and local businesses
- **Public business and licensing registries** — whether a business is active and where it operates
- **News sites + press releases** — trigger event monitoring (new locations, leadership changes, acquisitions, funding)
- **Crunchbase free tier** — funding events
- **Wappalyzer browser extension** — tech stack at a glance
- **Subprocessor and DPA pages** — the vendors a company says process its customers' data; search `"subprocessors" "<vendor>"` to find users of a tool
- **Google Maps** (manual, no bulk extraction) — for Local SMB discovery
- **LinkedIn** (manual, by the user, no scraping) — company pages, confirming a person's role

Slower than tooled-up workflows, but produces high-quality smaller lists if the user is willing to do the work.

In the desk, the `enrich-leads` action reads each company's own site and its mail (MX) records for free; the `find-email` action (Hunter, paid per lookup behind a money gate) is the user's choice for one person at a time.

---

## Tool selection by goal

| Goal | Free route | Tools a user may already have | Notes |
|------|-----------|-------------------------------|-------|
| **Build initial firmographic list (B2B / SaaS)** | Directories, associations, company sites | Apollo, ZoomInfo, Clay | Paid databases trade accuracy for breadth |
| **Decision-maker mapping** | The company's team and leadership pages, press releases | LinkedIn Sales Navigator (manual), Apollo, ZoomInfo | Never bulk scrape LinkedIn |
| **Tech stack qualification (SaaS)** | Job posts, the account's own subprocessors page, Wappalyzer | BuiltWith | A subprocessors page is free and first-party but covers only vendors that touch customer data |
| **Funding signals (SaaS)** | Press releases, Crunchbase free tier | Crunchbase Pro, Pitchbook | |
| **Email pattern discovery** | Emails printed on the company's own site | Hunter (the desk's `find-email`), Snov, Apollo | Pattern guessing — followed by verification |
| **Email deliverability verification** | The domain's MX records (`enrich-leads`) | A verification service | Always verify before adding to outreach lists |
| **Trigger event monitoring** | Google Alerts, Feedly, news searches | LinkedIn Sales Nav alerts | Free options are sufficient for most |
| **Local business discovery** | Google Maps (manual), Yelp, Facebook Pages, local directories | | Browser-assisted, not bulk-extracted |

---

## Apollo

**Use for**: General B2B / SaaS firmographic + contact data, when the user already has it.

**Watch out for**:
- Data freshness varies — re-verify before scoring as "Hot"
- Email accuracy ~60–80% — always validate
- Bulk export limits apply

---

## Clay

**Use for**: Multi-source enrichment, waterfall lookups, custom scoring logic, when the user already has it.

**Watch out for**:
- Per-credit pricing can spike on large lists
- Complexity overhead — easy to over-engineer workflows

---

## ZoomInfo

**Use for**: Enterprise B2B + intent data. Mid-market+ buyer profiles.

**Watch out for**:
- Expensive, and usually a multi-year contract
- Overkill for SMB prospecting

---

## Waterfall aggregators

**Use for**: Email and phone enrichment through one API call that queries several providers in sequence.

**Watch out for**:
- Coverage and false-positive rates vary by ICP; run the bake-off in [sourcing-and-enrichment.md](sourcing-and-enrichment.md) before committing
- Verify results anyway; finding an address isn't the same as confirming it

---

## Hunter / Snov

**Use for**: Email pattern discovery + lightweight verification on small lists. In the desk, Hunter is the `find-email` action: one person per lookup, a stated cost, and the user's approval every time.

**Watch out for**:
- Both are pattern-guessing tools — accuracy depends on the target company's email pattern being inferable
- A found address isn't a verified one; check deliverability before outreach

---

## LinkedIn Sales Navigator

**Use for**: Manual decision-maker discovery, by the user. The gold standard for B2B / SaaS prospecting but only when used as a research tool.

**Hard rules**:
- **Never bulk scrape**. LinkedIn aggressively bans scrapers. Account ban risk is real and permanent.
- Use Sales Nav as a research interface — open profiles, read, take notes, capture key data manually.
- Data tools that claim LinkedIn data via partnerships / public mirroring — verify the source legitimacy before assuming compliance.

---

## BuiltWith / Wappalyzer

**Use for**: Tech stack qualification (SaaS branch).

- **BuiltWith**: wide coverage, historical data (when the stack changed); bulk lookups are paid.
- **Wappalyzer**: free browser extension, lighter coverage, faster for one-off lookups.

Cross-reference both for high-confidence tech stack signals.

---

## Crunchbase

**Use for**: Funding signals (SaaS branch).

- Free tier shows recent funding events
- Coverage is best for VC-backed companies; bootstrapped + small businesses underrepresented
- Self-reported data — verify funding amounts independently

---

## GitHub (stargazers / forks / watchers)

**Use for**: Developer-intent prospecting, especially for dev-tool SaaS — stargazers of competitor or category-defining repos are in-market signal.

- Public API, no scraping concerns
- Forks are a stronger signal than stars (intent to modify, not just bookmark)
- Only ~5–20% of users publish email, and most are individuals, not company contacts; work out their company from the profile's `company` field
- Very-popular repos (100K+ stars) are mostly noise; smaller targeted repos (5K–25K) give better signal density

---

## Single-site reading

**Use for**: Reading content from a **prospect's own website** that you already found through discovery. Not for scraping the platforms where you found it.

- **OK**: reading a single business's own website (`joescoffeeshop.com`) that you found through manual discovery
- **NOT OK**: pointing a tool at `google.com/maps`, LinkedIn search results, Yelp listings, or any platform whose ToS prohibits bulk extraction

Discovery happens on platforms (manual browser-assisted research). Extraction happens on individual public business sites.

---

## Visitor identification

Pixel-based tools identify anonymous visitors to the user's own site as companies or people. High intent, but with privacy and GDPR considerations (verify the privacy policy disclosures; person-level identification raises higher concerns than company-level). The desk doesn't use them.

---

## The desk's sequence

1. **Define ICP** in `data/playbook/icp.md` (the define-icp workflow; no tools needed)
2. **Discover** companies and named buyers on public pages (the find-leads workflow and skill)
3. **Enrich** with the `enrich-leads` action (company pages, mail records, guessed addresses marked `guessed`)
4. **Dedupe** with the `find-duplicates` action
5. **Score** with the lead-triage skill
6. **Optional**: `find-email` for a top lead with no usable email, if the user approves the cost
7. **Hand off** to the cold-email and draft-outreach skills for outreach copy
