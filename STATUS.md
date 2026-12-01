# Status

**Phase 2 (build), in progress.** On the dev kit template. suite.yaml, the SOP, four subagents and all ten dashboard pages (Today with onboarding, Leads, Outreach, Pipeline board, Accounts, Tasks, Reports, Playbook, Settings, Activity) are written and type-check. Skills and scripts are being written in parallel. Next: scripts and demo data in, then dev, screenshots, reviews, test instance, agent run, pack. Blockers: none.

## App issues

1. **`proposeSchedule` takes only workflow targets** (kit 0.1.0, `dashboard/src/react/actions.d.ts`: its target is `{ workflow, inputs?, record? }`), while AUTHORING.md's Schedules section shows `target: { kind: 'action', name, inputs }`. Workaround: a `send-due` workflow that runs the send action, and the daily pipeline check folded into `plan-my-day`.
