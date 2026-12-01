# Third-party code and content

Sales Desk is Apache-2.0. It copies and adapts the permissively licensed work below. Each source's original licence
text is in `third_party/<repo>/LICENSE`; copied files keep their own headers, and adapted ones say what changed.

<!-- sections: dashboard, skills, scripts -->

## Dashboard

### Atomic CRM

- **Source:** https://github.com/marmelab/atomic-crm at commit `0ca1989b3a0f64d6a2032c52adfb0584d6f090bd`
- **Licence:** MIT, Copyright (c) 2024-present, Francois Zaninotto, Marmelab (`third_party/atomic-crm/LICENSE`)
- **What:** the board's grouping of deals by stage (`getDealsByStage`, from `src/components/atomic-crm/deals/stages.ts`)
  and the local move of a deal between columns (`updateDealStageLocal`, from `deals/DealListContent.tsx`), now in
  `dashboard/lib/board.ts`; the relative date words (`getRelativeTimeString`, from `deals/dealUtils.ts`), now
  `formatDay` in `dashboard/lib/data.ts`.
- **Changed:** rewritten for record rows and the dashboard SDK (no react-admin, date-fns or drag library); a deal with
  an unknown stage goes to the first column; columns sort by close date then amount instead of a stored index, so a move
  writes one row; dates are read in local time and say "Today", "Tomorrow" or a weekday.
