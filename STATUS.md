# Status

**Phase 2 (build), in progress.** On the dev kit template. suite.yaml, the SOP, four subagents and all ten dashboard pages (Today with onboarding, Leads, Outreach, Pipeline board, Accounts, Tasks, Reports, Playbook, Settings, Activity) are written and type-check. Skills and scripts are being written in parallel. Next: scripts and demo data in, then dev, screenshots, reviews, test instance, agent run, pack. Blockers: none.

## App issues

1. **Fixed in CLI `5566454`:** `proposeSchedule` took only workflow targets, though AUTHORING.md showed action targets. The suite now schedules the send and pipeline-check actions directly.
