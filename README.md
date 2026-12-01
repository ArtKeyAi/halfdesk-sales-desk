# Sales Desk (developer project)

The source of **Sales Desk**, an AI Suite for Dashagent: a CRM with prospecting and outreach, where agents do the
legwork and nothing is sent without your OK. What it does, its setup, keys and costs: [`suite/README.md`](suite/README.md).

The suite is in `suite/`. Everything at the top is for building it: `PLAN.md` (the product and the tasks),
`DECISIONS.md`, `STATUS.md`, `AGENTS.md` (for a coding agent), `tools/` and `test/` (dev-only, not shipped).

```sh
npm install                  # once: installs the dashagent CLI
npx dashagent validate       # checks the suite the way the app will
npx dashagent dev            # the dashboard on a local page, live, on sample data (--data empty | worst)
npx dashagent pack           # writes the .dsuite
```

- `node tools/make-demo.mjs` regenerates the demo data in `suite/data/`, dated around today.
- `node test/smtp-sink.mjs` is a fake SMTP server on 127.0.0.1:9631 for testing the send action;
  `node test/fake-site.mjs` serves a fake company website on 127.0.0.1:9634 for enrichment.

Third-party code and licences: `suite/THIRD_PARTY.md` and `suite/third_party/`.
