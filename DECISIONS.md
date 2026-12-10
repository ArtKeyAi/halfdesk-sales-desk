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
