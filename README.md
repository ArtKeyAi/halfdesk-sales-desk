# Sales Desk (developer project)

> An AI Suite for [Halfdesk](https://halfdesk.io), the free, open-source desktop app that turns your AI workflows into real
> apps for your business. [Suite page](https://halfdesk.io/suites/sales-desk) · [Download Halfdesk](https://halfdesk.io/download) ·
> [Halfdesk on GitHub](https://github.com/ArtKeyAi/halfdesk)

The source of **Sales Desk**, an AI Suite for Halfdesk: a CRM with prospecting and outreach, where agents do the
legwork and nothing is sent without your OK. What it does, its setup, keys and costs: [`suite/README.md`](suite/README.md).

The suite is in `suite/`. Everything at the top is for building it: `PLAN.md` (the product and the tasks),
`DECISIONS.md`, `STATUS.md`, `AGENTS.md` (for a coding agent), `tools/` and `test/` (dev-only, not shipped).

```sh
npm install                  # once: installs the halfdesk CLI
npx halfdesk validate       # checks the suite the way the app will
npx halfdesk dev            # the dashboard on a local page, live, on sample data (--data empty | worst)
npx halfdesk pack           # writes the .dsuite
```

- `node tools/make-demo.mjs` regenerates the demo data in `suite/data/`, dated around today.
- `node test/smtp-sink.mjs` is a fake SMTP server on 127.0.0.1:9631 for testing the send action;
  `node test/fake-site.mjs` serves a fake company website on 127.0.0.1:9634 for enrichment.

Third-party code and licences: `suite/THIRD_PARTY.md` and `suite/third_party/`.
