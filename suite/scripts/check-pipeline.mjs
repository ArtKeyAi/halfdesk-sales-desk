// Check pipeline: `node scripts/check-pipeline.mjs` (quick). For every open deal (not won or lost): days in its stage
// and since its last activity, and the risk flags (no next step, next step overdue, close date passed, no activity,
// stuck in a stage, no contact). Sets `risk` and `health` (and a stage's default `probability` when a deal has none);
// risks a deal review wrote stay in `risk`, and while they are all it holds, the review's health isn't lowered. Stage,
// amount and close date are never touched. Then records this week's forecast row (week = Monday's date): commit, best
// case, pipeline, won this quarter, target.
import { changeSet, currencyOf, dayOf, daysBetween, filled, finish, mondayOf, parameters, plural, quarterOf, readProfile, readRecords, rowsOf, today } from './lib/records.mjs';

const records = readRecords();
const changes = changeSet(records);
const deals = rowsOf(records, 'deals');
const activities = rowsOf(records, 'activities');
const params = parameters();
const stalledDays = Math.max(1, Math.floor(Number(params.stalled_days) || 14));
const day = today();
const profile = readProfile() ?? {};
const currency = currencyOf(params, profile);

/** The newest activity date per deal. */
const latest = new Map();
for (const activity of activities) {
  const at = dayOf(activity.at);
  if (!filled(activity.deal) || !at) continue;
  if (at <= day && at > (latest.get(activity.deal) ?? '')) latest.set(activity.deal, at);
}

/** Default probabilities by stage, for open deals that have none. */
const STAGE_PROBABILITY = { lead: 10, discovery: 20, demo: 40, proposal: 50, negotiation: 70 };

/** The flags this check writes, so a later run can tell them from risks a review wrote. */
const MECHANICAL = [/^No next step$/, /^Next step overdue$/, /^Close date passed$/, /^No activity (?:logged )?in \d+ days$/, /^In .+ for \d+ days$/, /^No contact$/];
const LEVEL = { 'on track': 0, watch: 1, 'at risk': 2 };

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

  const computed = flags.length >= 2 || closePassed ? 'at risk' : flags.length === 1 ? 'watch' : 'on track';
  // Risks a review wrote (anything this check doesn't write itself) stay in `risk`, and its own flags are replaced
  // each run. While the risk line holds only a review's words, the health it set is the review's, so this check only
  // raises it; once this check's own flags are in the line, the stored health may be its own, and it is recomputed.
  const parts = String(deal.risk ?? '').split(';').map((part) => part.trim()).filter(Boolean);
  const reviewed = parts.filter((part) => !MECHANICAL.some((pattern) => pattern.test(part)));
  const reviewOnly = reviewed.length > 0 && reviewed.length === parts.length;
  const health = reviewOnly && LEVEL[deal.health] > LEVEL[computed] ? deal.health : computed;
  if (health === 'at risk') atRisk += 1;
  if (health === 'watch') watch += 1;
  const fields = { risk: [...reviewed, ...flags].join('; '), health };
  // A deal without a probability gets its stage's default (the deal-review skill's table).
  if (typeof deal.probability !== 'number' && STAGE_PROBABILITY[deal.stage] !== undefined) fields.probability = STAGE_PROBABILITY[deal.stage];
  changes.set('deals', deal.id, fields);
  report.push({ id: deal.id, name: deal.name, stage: deal.stage, health, flags, daysInStage: inStage, daysSinceActivity: since });
}

// This week's forecast: commit = open deals in commit; best case = commit plus open best case; pipeline = every open
// deal not omitted; won = deals won with a close date this quarter. Only won is limited to the quarter.
const sum = (list) => list.reduce((total, deal) => total + amount(deal), 0);
const commit = sum(open.filter((deal) => deal.forecast === 'commit'));
const bestCase = commit + sum(open.filter((deal) => deal.forecast === 'best case'));
const inPipeline = open.filter((deal) => deal.forecast !== 'omitted');
const pipeline = sum(inPipeline);
const quarter = quarterOf(day);
const won = sum(deals.filter((deal) => deal.stage === 'won' && filled(deal.close_date) && dayOf(deal.close_date) >= quarter.start && dayOf(deal.close_date) <= quarter.end));
const week = mondayOf(day);
// The forecast compares a quarter: a monthly target counts three times.
const target = Number(profile.target) * (profile.targetPeriod === 'month' ? 3 : 1);
const forecast = { week, commit, best_case: bestCase, pipeline, won, open_deals: inPipeline.length };
if (Number.isFinite(target) && target > 0) forecast.target = target;
changes.set('forecasts', week, forecast);
changes.commit();

const money = (value) => `${currency !== 'USD' ? `${currency} ` : '$'}${Math.round(value).toLocaleString('en-US')}`;
finish(
  `${plural(open.length, 'open deal')}: ${stalled} stalled, ${atRisk} at risk, ${watch} to watch. Week of ${week}: commit ${money(commit)}, best case ${money(bestCase)}, pipeline ${money(pipeline)}, won this quarter ${money(won)}${forecast.target ? ` of ${money(forecast.target)}` : ''}.`,
  { stalled, atRisk, watch, forecast, deals: report },
);
