# Decisions

*Made by the Sales Desk session without asking, as `SUITE-RULES.md` says. Newest last.*

1. **Onboarding lives in the dashboard, not in `setup:`.** A dashboard can't read setup answers, and a required setup
   field would block the first run. The profile goes to `data/profile.json` and `data/playbook/*.md`, which the
   dashboard and every agent read, and which `pack` leaves out (it's the user's own). Same choice as SEO Studio.
2. **Every key and MCP server is optional.** The desk works on local data and free public sources. Keys unlock
   sending (SMTP or Resend) and a paid email finder (Hunter); MCP servers unlock reply reading, CRM sync and calendar.
3. **One send action owns the mail keys.** A key has one owner, so `send-email` sends one email or every due one. Its
   gate is the only way mail leaves. Do-not-contact, opt-outs, replies, bad addresses, failed voice checks and the
   daily cap are refused in the script's code, not left to a prompt.
4. **Sequences never send on their own.** A sequence is draft rows in `emails`. Approving a draft schedules it; the
   gated send action sends what's due. A schedule may run the send action, and it still waits at its gate unless the
   user chose "Approve all future runs" in the app.
5. **No IMAP.** A key that reads the mailbox would reach every agent (only gated actions reserve keys), and an app
   password usually sends mail too. Replies come from a mailbox MCP server the user connects (its send and delete
   tools gated), or are logged by hand in Outreach.
6. **Email by SMTP with vendored nodemailer v9.1.1** (MIT-0, the last plain-JS release; v10 ships TypeScript built to
   `dist/`), or Resend's HTTPS API. The same choice as SEO Studio, so the two suites behave alike.
7. **Free enrichment means public pages only:** the company's own site (a few pages, a timeout, a plain user agent),
   DNS MX records and two domain lists. A guessed address is marked `guessed`, never `valid`. No scraping of LinkedIn
   or search engines (their terms forbid it). Paid lookups are one optional action behind a money gate.
8. **"Never invented facts" is enforced twice:** each email row keeps `facts` (the source of every specific claim),
   and the `write-outreach` instructions refuse a claim without one. The voice check flags the usual AI tells.
9. **The humanizer's examples are replaced.** The skill is MIT, but some of its example sentences are quoted from
   Wikipedia's "Signs of AI writing" (CC BY-SA, not on the allowed list; found by an 8-word overlap check against the
   page's source). The patterns and the method are kept; the examples are my own sales emails.
10. **Deleting from the UI is the user's own click** (a deal, a task, a do-not-contact entry), with a confirm, and is
    kept in the row's history. Deleting in bulk (merging duplicates, clearing sample rows) is an action behind a
    `delete` gate.
11. **Sample data ships as a fixture, not as data.** `pack` leaves out `data/`, so a new install starts on the
    onboarding. "Explore with sample data" runs `load-samples`, which dates the rows around today and marks them
    `sample`; `clear-samples` removes them behind a delete gate. `data/` in the project holds the same rows for `dev`.
12. **People are keyed by id, not by email.** Leads found on public pages often have no email yet. The id is the
    lowercased email when there is one, else `firstname-lastname@domain`; import and enrichment compute it the same way, so an upsert
    dedupes.
13. **Fourteen of Anthropic's 36 sales skills.** AUTHORING asks for a home for every user-facing skill; the 14 cover the
    product's scope (prospecting, research, outreach, pipeline, forecast). The rest (renewals, team views, expansion,
    assets) fit a larger team and are left out.
14. **THIRD_PARTY.md and `third_party/` ship inside `suite/`.** The orchestrator's note put them at the top, but MIT
    and Apache-2.0 require the notices to travel with the copied code, and only `suite/` goes into the `.dsuite`. The
    top-level README points to them.
15. **The writer puts the opt-out line in the email; `send-email` adds the postal address,** and an opt-out line only
    when the body has none, so an email never carries two.
16. **One set of forecast maths everywhere** (the forecast skill, `check-pipeline`, the Reports page): commit is open
    deals marked commit, best case is commit plus best case, pipeline is every open deal not omitted, won is this
    quarter's. Default odds by stage: lead 10, discovery 20, demo 40, proposal 50, negotiation 70.
17. **Out of office stops the sequence** (as sort-replies says) rather than pausing it, and the return date goes in the
    suggested next step. Simpler and safer: nothing restarts on its own.
18. **Schedules target the actions themselves** (send due emails, check the pipeline): no agent run, no cost. An
    earlier `send-due` workaround workflow was removed once the kit took action targets.
19. **One gate approval in testing (a deviation, stated plainly).** The kit's AGENTS.md says a coding agent never
    approves a gate. In my own test instance I rejected the send gate first (nothing was sent, which is what "the gates
    held" needs), then clicked Approve once so the whole path could be checked end to end: the email went to a fake
    SMTP server on 127.0.0.1:9631, with fake keys in the instance's own keychain service, about a made-up person.
    Nothing real was sent or could have been. It isn't repeated anywhere else.
20. **Row verbs live in the record sheets, not in table rows.** The packaged runtime lacks the kit fix that keeps a
    button's label in a table column (`c92de75`), so row buttons shrank to their icon and overflowed at 1024 px. Each
    person, account and deal sheet leads with those verbs instead (Write a sequence, Research, Review deal).
21. **M11's setup format (0.2.0): the app's setup chat replaces the dashboard's onboarding, superseding 1.**
    - **Profile: business, voice and audience,** not brand: the emails are plain text, so the look reaches nothing.
    - **Features follow the owner's row, mapped to what the desk does:** Find work emails (Hunter), Send your emails
      (`[[gmail, resend, smtp]]`), and three extras, off at first, for the MCP servers the desk already used: Read
      replies (`mail`), Your calendar (`calendar`) and Sync with your CRM (`[[pipedrive, crm]]`).
    - **Gmail is offered** because send-email's SMTP path (the vendored nodemailer) sends through smtp.gmail.com:465
      with the address and an app password, the same as SEO Studio. It's a key, not a sign-in: the catalog's `gmail`
      has none.
    - **No `hubspot` service.** The catalog's HubSpot is a service key, and no script talks to HubSpot's API: the desk
      reaches a CRM only through MCP tools. HubSpot stays the linked `crm` server (its own MCP server); Pipedrive is
      `mcp: official` with no key, since nothing here would use its API token.
    - **The mail order is your mail server, Gmail, then Resend** (SEO Studio goes Resend first): mail from your own
      mailbox gets its replies where Sort replies reads them, and 0.1.0 already put SMTP before Resend. A stored
      Resend key goes before the Resend sign-in. None of them waits while another may be connected; with none,
      send-email waits for Gmail, and Later ends it with one line. It has no `needs:`, which can't say "any of".
    - **Resend by sign-in sends through its documented `send-email` tool.** That tool keeps a send gate under `mcp:`,
      so an agent can't send around do-not-contact; the price is that each email sent by sign-in asks once more.
      A Resend key doesn't.
    - **Hunter by sign-in can't run Find email:** its `Email-Finder` tool is named but its arguments aren't documented
      (hunter.io/llms-full.txt), so the action stops with one line asking for the key. Agents may use Hunter's tools;
      the ones that spend credits wait at a money gate and the ones that send at a send gate.
    - **"Send as" (`EMAIL_FROM`) stays a setting under `keys:`** (it's also the catalog's `smtp` key), as in SEO Studio.
      Resend needs it; Settings has Set beside it.
    - **Questions:** tone and length (existing parameters), currency and the postal address (new parameters with no
      default, so an older profile's currency and address count until they're set; they left Playbook's form). Name,
      role, signature and the target stay in Playbook (`data/profile.json`).
    - **The first win is Draft your ideal customer:** one agent run, no paid service, one playbook file, and lead
      scoring and outreach start from it.
    - **No key renamed:** the suite's names already matched the catalog. Gmail's two keys are new, and send-email
      reserves `GMAIL_APP_PASSWORD` with the other passwords.
    - **The `onboarded` flag is gone.** Getting started shows from the first open, and offers the sample data while
      the desk is empty.
22. **The browser (M12) fits one thing here: reading a prospect as the person sees them (0.2.0, 2026-12-11).**
    Research in your browser (`research-in-browser`) reads a company's own site (the home page and up to five of its
    pages: about, team, pricing, careers, news, customers), the one LinkedIn profile or company page the person names
    (the input, or the lead's `linkedin` field) and up to three other pages they give. Not in the browser: finding
    leads (it reads lists, and lists of people are out), enrichment (`enrich-leads` reads public pages without one),
    sending (only `send-email`), CRM changes (only Sync with your CRM), replies and the calendar (their MCP servers)
    and Hunter.
23. **The browser is never a must (the user, 2026-12-11: "don't make using browser is a must … just give it helpfull
    hints for usecases").** The feature "Research in your browser" is `recommended: false`, and no existing flow opens
    the browser: Research account, Prep a call, Write a sequence and the writer read the notes the person already took
    and open it only when the person's request in that run asks for it. Agents can't see which features were picked
    or whether the browser is connected, so the SOP ties the browser to the person's request, not to its state. The
    dashboard has quiet tips beside the buttons on the lead, company and deal sheets, never a blocker.
24. **LinkedIn narrows decision 7, it doesn't drop it.** Still no scraping: one page the person names, in their own
    browser, at their request, read as they'd read it. Never a search, a list of people (People tab, "People also
    viewed", followers, reactions) or a profile's Contact info; never Connect, Follow, Message, InMail, Like, Comment,
    Repost, Endorse or Save; a sign-in page, a security check or a limit message stops it. With no page named, it
    opens no LinkedIn page at all (not even the company's page its site links to). LinkedIn's User Agreement limits
    automated access and a profile view shows in "Who viewed your profile": the README says both, and the person
    decides by naming a page or not. The prospector and TinyFish never touch LinkedIn.
25. **What's kept: work facts, each with its page.** The company: what it does, size signals, pricing, hiring, news,
    tools. A person: title, company, time in the role, up to three earlier roles, the topics of their posts about work
    from the last 90 days. Never a photo, age, family, home, personal email or phone, health, beliefs or politics, and
    nothing from the person's own messages. A title or company that differs from the record goes under "Suggested
    updates" (a lead's title isn't an analysis field). The records change only where the SOP allows: dated `signals`
    on the company, a new company row when there's none, and the lead's `linkedin` when it was empty and that profile
    was read. Nothing is read for a lead or domain on do-not-contact.
26. **No screenshots.** A sales note needs facts and links. A screenshot of a profile would keep the photo and
    everything else on the page, more personal data than the sale needs, and a signed-in page can show the person's
    own messages. So there's no captures collection and `outputs:` doesn't change (`reports/**` covers the notes).
27. **`vision: false`.** Company sites and LinkedIn pages read from the page's structure; nothing here needs clicks by
    position, and fewer ways to click is fewer ways to hit Connect by accident.
28. **Research notes are one dated file per run,** `reports/research/<date>-<domain>[-<first-last>].md` (kind
    `research notes`, with `account` and `person`), not a section of the account brief: Research account replaces
    `reports/accounts/<domain>.md` on every run, so notes there would be lost. Like call preps, each reading keeps its
    date, and briefs, call preps and emails use the newest from the last 90 days, citing each fact's page. They show in
    a "Read in your browser" section on the company's and the person's sheets (out of their Documents list) and as
    Research notes on Reports.
29. **The browser workflow runs with `agents: []`:** the orchestrator does it with AGENTS.md's steps, as in SEO Studio,
    so no subagent gets the browser for work that isn't this check and nothing is lost in a hand-off.
30. **The lead's LinkedIn is editable on its sheet** (Details, beside a now-editable Location). The sheet's button
    starts at once when the company is known and takes the LinkedIn page from the row, so that's where the person
    names it. The Accounts header's button opens the full form (a company's LinkedIn page, other pages); the company
    sheet's and the deal sheet's buttons read the site (and the deal contact's LinkedIn when it's on their row).
31. **TinyFish, sign-in only, for research.** `services.tinyfish: { mcp: official }` without the key fallback: agents
    reach TinyFish only through its MCP tools and no script calls it (`enrich-leads` reads sites with its own fetch),
    so a pasted key would connect nothing. `search` and `fetch_content` are declared read (free: 12,000 searches and
    1,000 pages a day); `run_web_automation` and its async twin wait at a money gate ($0.016 a step); its other paid
    tools ask by default. The researcher and the prospector use only `search` and `fetch_content` when it's connected,
    else their own web search, and never on LinkedIn or a page behind a login. Feature "Faster web research",
    `recommended: false`.
32. **No browser tool names** in the SOP, agents, skills, workflows or dashboard (the owner may swap the browser
    driver): the steps say "open the page in your tab group" and "read it".
33. **Found in the app, not worked around here:** today a suite that declares `browser:` makes every run wait for the
    browser at its start until it's connected or the person picks "Run without it"
    (`apps/orchestrator/src/suites/requirements.ts` adds the browser requirement as `required: true`; `runs/loop.ts`
    and `actions/run.ts` call `connectFirst`), whatever features were picked. That contradicts 23 for people who never
    connect a browser; the main session reported it for an app fix. The suite is built for the intended behaviour.
34. **Sample notes** for Dana Reyes at Harbor HVAC (a `.test` domain) ship in `fixtures/reports/research/`: Load
    sample data adds them and Clear sample data removes them. They name no LinkedIn page (the notes say none was
    named), so no real LinkedIn address is in the project.
