<!-- From coreyhaines31/marketingskills skills/prospecting/references/sourcing-and-enrichment.md at 68882ca594fc09dccb6385118df4b06ded66a26e (MIT, Copyright (c) 2025 Corey Haines). Changed by Sales Desk: put the desk's free sources first, removed vendor and product names and the link to the enrichment playbook (not shipped here), and mapped verification results and the suppression list onto the desk's fields. -->

# Sourcing, Enrichment, and Verification

How to get contacts legitimately, fill in missing data without paying twice or trusting bad data, and verify every address before it reaches a sequence.

## Sourcing without scraping LinkedIn

LinkedIn is where the people are, and scraping it is where the lawsuits are (see [compliance.md](compliance.md)). In the desk, the prospector never reads LinkedIn or search results in bulk; it names buyers only from the company's own pages (team, leadership, about, press) and other public pages that print them. The user may use LinkedIn by hand for their top accounts: confirm the person still holds the role, read their recent posts, decide whether to connect. Research in your browser can read the one profile or company page they name, in their own browser and reading only (never Connect, Follow or Message); finding leads never opens it. A licensed contact database the user already pays for is fine within its terms; don't recommend one.

Other sources that don't involve LinkedIn:

| Source | Good for | Notes |
|--------|----------|-------|
| Job posts on the company's careers page or a public job board | Companies hiring in your function | Also reveals their tools |
| Directories and marketplaces | Niche lists: app store developers, agency directories, partner listings, software review categories | Check each site's terms; prefer official APIs or exports |
| Competitor customer pages | Logos and case studies | Public, but use them as accounts, not as a pitch ("I see you use X") |
| Local directories, chambers of commerce, trade associations, licensing boards | Local and SMB lists | Check each site's terms; read listings by hand, don't bulk-copy them |
| GitHub | Developer tools | Stargazers and issues on relevant public repos |
| Podcast guests, conference speakers | Leaders who talk publicly | Ready-made research material too |
| Lookalikes | "More companies like our best customers" | Start from the won deals' companies: same directories, same associations, same region |

## Enrichment: run providers in order

In the desk, enrichment is the free `enrich-leads` action (the company's own pages and its mail records) and, when the user chooses to pay, the `find-email` action behind a money gate, one person at a time. The rest of this section applies when the user adds paid providers of their own.

No single provider finds everyone, and the ones that find the most also return more wrong data. The standard approach is a **waterfall**: query providers one at a time and stop at the first confident result.

1. **Order providers by accuracy for your ICP, then by coverage.** Independent comparisons disagree wildly. Different 2025–26 benchmarks put the same tools anywhere from 25% to 87% find rates, and the highest finders sometimes had four times the false-positive rate. Run your own bake-off (below).
2. **Stop at the first result that passes verification.** Paying three providers for the same contact is the most common waste.
3. **Set a cost cap per contact** and log which provider filled each field.
4. **Mobile numbers are for Tier 1 only.** They're the most expensive field, and many are personal phones (see the phone rules in compliance.md). For EU and UK numbers, providers with human-verified European data tend to do better.
5. **Keep the enrichment result in your data, not just the sending tool**, so you can re-verify later and answer data subject requests.

Define what counts as an accepted result for each field before you start, and keep a lookup error distinct from a genuine no-match.

### Provider bake-off

Before committing to a provider or an order, test on your own ICP:
1. Take 200 contacts you already know are correct (customers, recent conversations).
2. Strip the emails and phones, then run each candidate provider.
3. Score each: **found**, **correct**, **wrong** (a confident answer that was false), **cost per correct contact**.
4. Order the waterfall by fewest wrong answers first, then by cost per correct contact.

Repeat each quarter, because providers' data quality shifts.

## Verification

Verify every address before it reaches a sequence. This is the single cheapest protection for sender reputation.

**When to verify**
- When you enrich the contact.
- Again within 7 days of sending, for any list built earlier. B2B data decays steadily (vendor estimates run around 2% a month and 20–30% a year).
- Re-verify CRM contacts every quarter, and anything older than 30–60 days before using it.

**What to do with each result** (in the desk, the person's `email_status`: `valid`, `risky`, `invalid`, `unknown`, `guessed` or `personal`)

| Result | Action |
|--------|--------|
| Valid | Send |
| Invalid, disposable, or spam trap | Suppress permanently |
| Role address (info@, sales@) | Exclude from personal sequences. Fine only for local businesses that publish it as their main contact |
| **Catch-all (accept-all)** | See below |
| Unknown | Retry once later; don't send if it's still unknown |

**Catch-all domains** accept mail for any address, so basic verification can't tell whether the person exists. They make up a large share of B2B domains (vendor estimates run 15–28%). Handle them with a policy, not a guess:
1. **Resolve them** with a verifier that goes beyond the SMTP check, when the user has one. Some verifiers only mark catch-alls "risky."
2. **Send resolved-valid catch-alls from separate, lower-volume inboxes**, so a bad batch can't damage your main sending.
3. **Send unresolved catch-alls only for Tier 1 accounts**, where the account is worth the risk, and watch bounces on that inbox closely.

**Hard limits:** keep bounces under 2% per campaign (under 1% is best in class) and pause automatically above that. See the cold-email skill's deliverability reference.

## Suppression list

Keep one suppression list, synced to every tool that sends, and check it before every send. In the desk it is the `dnc` collection (emails and domains), which the `send-email` action checks in code, plus people whose status is `do not contact`:
- Unsubscribes and opt-outs from any channel
- Hard bounces and invalid addresses
- Current customers and open deals (outbound to them is a sales-team problem)
- Competitors and partners
- People who replied "not interested," for the cooldown period you choose
- Do-not-contact requests and data deletion requests

Key it on email, LinkedIn URL, and phone number so a person removed in one channel is removed in all of them.

## Provenance

Every contact carries: the source (provider or URL), the collection date, the lawful basis for EU/UK contacts, and the last verification date and result. In the desk: `source`, `source_url`, `email_status`, and the company's dated `signals`. This answers "where did you get my email?" and makes data deletion requests possible.
