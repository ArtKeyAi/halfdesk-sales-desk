// Check pipeline: `node scripts/check-pipeline.mjs` (quick). For every open deal (not won or lost): days in its stage
// and since its last activity, and the risk flags (no next step, next step overdue, close date passed, no activity,
// stuck in a stage, no contact). Sets `risk` and `health` only; stage, amount and close date are never touched. Then
// records this week's forecast row (week = Monday's date): commit, best case, pipeline, won this quarter, target.
import { changeSet, dayOf, daysBetween, filled, finish, mondayOf, parameters, plural, quarterOf, readProfile, readRecords, rowsOf, today } from './lib/records.mjs';

const records = readRecords();
const changes = changeSet(records);
const deals = rowsOf(records, 'deals');
const activities = rowsOf(records, 'activities');
const stalledDays = Math.max(1, Math.floor(Number(parameters().stalled_days) || 14));
const day = today();
const profile = readProfile() ?? {};

/** The newest activity date per deal. */
const latest = new Map();
for (const activity of activities) {
  const at = dayOf(activity.at);
  if (!filled(activity.deal) || !at) continue;
  if (at <= day && at > (latest.get(activity.deal) ?? '')) latest.set(activity.deal, at);
}

const isOpen = (deal) => deal.stage !== 'won' && deal.stage !== 'lost';
const amount = (deal) => (typeof deal.amount === 'number' && Number.isFinite(deal.amount) ? deal.amount : 0);
const open = deals.filter(isOpen);
const report = [];
let stalled = 0;
let atRisk = 0;
let watch = 0;

for (const deal of open) {
  const flags = [];
  if (!filled(deal.next_step)) flags.push('No next step');
  else if (filled(deal.next_step_date) && dayOf(deal.next_step_date) && dayOf(deal.next_step_date) < day) flags.push('Next step overdue');
  const closePassed = filled(deal.close_date) && dayOf(deal.close_date) !== '' && dayOf(deal.close_date) < day;
  if (closePassed) flags.push('Close date passed');
  const last = [dayOf(deal.last_activity), latest.get(deal.id) ?? ''].filter(Boolean).sort().at(-1) ?? '';
  const since = daysBetween(last || deal.stage_since || deal.created, day);
  if (since !== null && since > stalledDays) {
    flags.push(last ? `No activity in ${since} days` : `No activity logged in ${since} days`);
    stalled += 1;
  }
  const inStage = daysBetween(deal.stage_since, day);
  if (inStage !== null && inStage > 2 * stalledDays) flags.push(`In ${deal.stage} for ${inStage} days`);
  if (!filled(deal.contact)) flags.push('No contact');

  const health = flags.length >= 2 || closePassed ? 'at risk' : flags.length === 1 ? 'watch' : 'on track';
  if (health === 'at risk') atRisk += 1;
  if (health === 'watch') watch += 1;
  const fields = { risk: flags.join('; '), health };
  if (last && last !== dayOf(deal.last_activity)) fields.last_activity = last;
  changes.set('deals', deal.id, fields);
  report.push({ id: deal.id, name: deal.name, stage: deal.stage, health, flags, daysInStage: inStage, daysSinceActivity: since });
}

// This week's forecast.
const sum = (list) => list.reduce((total, deal) => total + amount(deal), 0);
const commit = sum(open.filter((deal) => deal.forecast === 'commit'));
const bestCase = commit + sum(open.filter((deal) => deal.forecast === 'best case'));
const pipeline = sum(open);
const quarter = quarterOf(day);
const won = sum(deals.filter((deal) => deal.stage === 'won' && filled(deal.close_date) && dayOf(deal.close_date) >= quarter.start && dayOf(deal.close_date) <= quarter.end));
const week = mondayOf(day);
const target = typeof profile.target === 'number' && Number.isFinite(profile.target) ? profile.target : Number(profile.target);
const forecast = { week, commit, best_case: bestCase, pipeline, won, open_deals: open.length };
if (Number.isFinite(target) && target > 0) forecast.target = target;
changes.set('forecasts', week, forecast);
changes.commit();

const money = (value) => `${profile.currency && profile.currency !== 'USD' ? `${profile.currency} ` : '$'}${Math.round(value).toLocaleString('en-US')}`;
finish(
  `${plural(open.length, 'open deal')}: ${stalled} stalled, ${atRisk} at risk, ${watch} to watch. Week of ${week}: commit ${money(commit)}, best case ${money(bestCase)}, pipeline ${money(pipeline)}, won this quarter ${money(won)}${forecast.target ? ` of ${money(forecast.target)}` : ''}.`,
  { stalled, atRisk, watch, forecast, deals: report },
);
