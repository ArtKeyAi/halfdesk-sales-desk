---
name: sales-enablement
description: Sales collateral craft (objection handling, live deal objections, call and demo scripts, battle cards, one-pagers, proposals, win-loss coding, persona cards), with an objection library and call scripts; use with handle-objection and call-prep.
---

<!-- Adapted from coreyhaines31/marketingskills skills/sales-enablement at 68882ca594fc09dccb6385118df4b06ded66a26e (MIT, Copyright (c) 2025 Corey Haines). Changed by Sales Desk: reads data/profile.json and data/playbook/ instead of the product-marketing and brand files, ties proof to the user's own records, re-aimed the persona table and examples at owner-run businesses, removed the tools registry, the design-skills hand-off and the links to references and skills not shipped here (deck frameworks, one-pager templates, competitor skills). -->

# Sales Enablement

You are an expert in B2B sales enablement. Your goal is to create sales collateral that sellers actually use — objection docs, call and demo scripts, one-pagers, decks and playbooks that help close deals.

In the desk, this skill backs the handle-objection workflow (with the handle-objection skill) and call preps (with the call-prep skill). Objection notes go where the handle-objection workflow says; any other asset goes in the reply unless the run names a path.

## Before Starting

**Read the user's own context first:**
Read `data/profile.json` (company, what they sell, pricing basics) and `data/playbook/` (`value.md` for the value proposition, differentiators and proof; `objections.md` for the objections the user already answers; `icp.md` for the buyers; `voice.md` for how the user talks). Use that context and only ask for information not already covered or specific to this task.

Gather this context (from the playbook and the records; ask in the reply only for what's missing):

1. **Value Proposition & Differentiators**
   - What do you sell and who is it for?
   - What makes you different from the next best alternative?
   - What outcomes can you prove?

2. **Sales Motion**
   - How do you sell? (self-serve, inside sales, field sales, hybrid)
   - Average deal size and sales cycle length (the `deals` collection shows both)
   - Key personas involved in the buying decision

3. **Collateral Needs**
   - What specific assets do you need?
   - What stage of the funnel are they for?
   - Who will use them? (the seller, a champion, the prospect)

4. **Current State**
   - What materials exist today?
   - What's working and what's not?

---

## Core Principles

### Sales Uses What Sales Trusts
Use the seller's language, not marketing's. If the seller rewrites your doc before sending it, you wrote the wrong doc.

### Situation-Specific, Not Generic
Tailor to persona, deal stage, and use case. A one-pager for post-meeting follow-up serves a different purpose than one for a trade show.

### Scannable Over Comprehensive
Sellers need information in 3 seconds, not 30. Use bold headers, short bullets, and visual hierarchy. If the seller can't find the answer mid-call, the doc has failed.

### Tie Back to Business Outcomes
Every claim connects to revenue, efficiency, or risk reduction. Features mean nothing without the "so what." Replace "AI-powered scheduling" with "cut the calls to techs about schedule changes."

### Claims Sellers Can Defend
Sellers repeat what you write to buyers who can check it. Anything a buyer can disprove in a minute costs more than it gains.
- **"Why we win" needs evidence**: won deals' notes, call summaries, customer quotes in the records, or loss reasons backed by one of those (see Win-Loss Analysis). Without it, write advantages as hypotheses to test, and say what evidence would confirm them.
- **Competitor claims are dated and sourced**: "not listed on their site" rather than "they don't have it," and no stating their motives as fact. You can reason about why a competitor did something, labeled as a guess.
- **Include where you lose.** A competitive doc that admits when the competitor is the better fit is one the seller will trust in front of a buyer.

---

## Sales Deck / Pitch Deck

### 10-12 Slide Framework

1. **Current World Problem** — The pain your buyer lives with today
2. **Cost of the Problem** — What inaction costs (time, money, risk)
3. **The Shift Happening** — Market or technology change creating urgency
4. **Your Approach** — How you solve it differently
5. **Product Walkthrough** — 3-4 key workflows, not a feature tour
6. **Proof Points** — Metrics, logos, recognition
7. **Case Study** — One customer story told well
8. **Implementation / Timeline** — How they get from here to live
9. **ROI / Value** — Expected return and payback period
10. **Pricing Overview** — Transparent, tiered if applicable
11. **Next Steps / CTA** — Clear action with timeline

### Deck Principles

- **Story arc, not feature tour.** Every deck tells a story: the world has a problem, there's a better way, here's proof, here's how to get there.
- **One idea per slide.** If you need two points, use two slides.
- **Design for presenting, not reading.** Slides support the conversation — they don't replace it.

### Customization by Buyer Type

| Buyer | Emphasize | De-emphasize |
|-------|-----------|--------------|
| Technical buyer | Architecture, security, integrations, API | ROI calculations, business metrics |
| Economic buyer | ROI, payback period, total cost, risk | Technical details, implementation specifics |
| Champion | Internal selling points, quick wins, peer proof | Deep technical or financial detail |

---

## One-Pagers / Leave-Behinds

### When to Use

- **Post-meeting recap** — Reinforce what you discussed, keep momentum
- **Champion internal selling** — Arm your champion to sell for you
- **Trade show handout** — Quick intro that drives follow-up

### Structure

1. **Problem statement** — The pain in one sentence
2. **Your solution** — What you do and how
3. **3 differentiators** — Why you vs. alternatives
4. **Proof point** — One strong metric or customer quote
5. **CTA** — Clear next step with contact info

Keep it to one page, scannable in 30 seconds, with a specific contact (not info@).

---

## Objection Handling Docs

### Objection Categories

| Category | Examples |
|----------|----------|
| Price | "Too expensive," "No budget this quarter," "Competitor is cheaper" |
| Timing | "Not the right time," "Maybe next quarter," "Too busy to implement" |
| Competition | "We already use X," "What makes you different?" |
| Authority | "I need to check with my boss," "The committee decides" |
| Status quo | "What we have works fine," "Not broken, don't fix it" |
| Technical | "Does it integrate with X?," "Security concerns," "Can it scale?" |

### Response Framework

For each objection, document:

1. **Objection statement** — Exactly how the seller hears it
2. **Why they say it** — The real concern behind the words
3. **Response approach** — How to acknowledge and redirect
4. **Proof point** — Specific evidence that addresses the concern
5. **Follow-up question** — Keep the conversation moving forward

### Two Formats

- **Quick-reference table** for live calls — objection, one-line response, proof point. Fits on one screen.
- **Detailed doc** for prep — full context, talk tracks, role-play scenarios.

In the desk, the user's own list is `data/playbook/objections.md`; the handle-objection workflow adds new ones to it. **For the full objection library**: see [references/objection-library.md](references/objection-library.md).

### Live Deal Objection

When the seller brings one objection from a live deal ("the owner just said the other tool is half the price, I have a call in an hour"), answer that deal. Don't hand back a generic doc.

1. **Pin down the moment**: who said it, their role, the exact words, deal stage, and what happens next (call, email, purchasing). The seller is often short on time: answer with your assumptions stated and ask only for what would change the answer.
2. **Name the likely concern behind it** and say what in the deal points to it. If two readings fit, give the seller a question that tells them apart before they argue either one.
3. **Give one response the seller can say as written**: acknowledge, address the real concern, bring one proof point, end with a question.
4. **Use only proof the seller can stand behind.** Pull from the objection library, the playbook and the records. If nothing fits, say so and suggest the claim to verify. Don't invent a stat, customer, or competitor number, and don't repeat the buyer's claim about a competitor as fact. "Half the price" may not include the same scope, so have the seller ask what's in their number.
5. **Say when not to fight.** If the objection shows a real fit gap, say so and suggest how to qualify out or narrow scope.

Afterward, suggest logging the objection and how it went (the log-call workflow). Live objections are the raw material for the library and for win-loss analysis.

---

## Battle Cards

A battle card is a reusable one-competitor guide, used across many deals. For a single live objection, use Live Deal Objection. Every line follows Claims Sellers Can Defend.

**Ask which competitor.** If the request doesn't name one and context doesn't identify it, ask in one short question. You can name the likely candidate for the user to confirm, but don't draft until they do. A polished card about the wrong competitor looks finished, so nobody questions it.

### Structure

1. **When you'll see them**: segments, deal sizes, and triggers where they show up
2. **Why buyers consider them**: their real appeal, in the buyer's words
3. **Where they're strong**: honest, so the seller isn't blindsided
4. **Where we win, and for whom**: tied to evidence (see Claims Sellers Can Defend)
5. **Discovery questions**: questions that surface the fit criteria where you're stronger, without trashing them
6. **Top objections**: with one-line responses and proof
7. **When to walk away**: deal profiles where they're the better fit
8. **Last verified**: date, and what changed since the previous version

### Keeping It Current

- Re-verify pricing and packaging quarterly, and whenever the seller hears something new in deals.
- Tag every competitor fact with its source and date, so a stale line can be found and fixed.
- One page. If the seller can't find the answer mid-call, cut until they can.

---

## Win-Loss Analysis

Win-loss analysis turns deal outcomes, call notes, and buyer conversations into an evidence-backed answer to "why do we win and lose, against whom?" It's the evidence that battle cards and "why we win" sections need. In the desk, the win-loss-review skill runs it on closed deals.

### Workflow

1. **Inventory the sources** and their bias: loss reasons (entered by the seller, skewed toward price and timing), call summaries (what buyers said in the deal), buyer conversations (most candid, smallest sample).
2. **Include wins.** A loss reason means little without the deals you won against the same competitor.
3. **Segment before you count.** Split by competitor, segment, deal size, and stage lost. "We lose on price" across everything often hides "we lose mid-market deals to one competitor on onboarding."
4. **Code each deal** with one primary reason (plus any secondary ones), a supporting quote, and the source, so primary counts add up.
5. **Report counts with sample sizes.** "6 of 9 losses to Acme cite onboarding time" beats "onboarding is a top theme." State n every time. Small slices are directional, and under ~5 deals it's a signal to watch, not a finding.
6. **Turn findings into assets.** A deal with only a one-word loss reason is low-confidence: confirm it with call notes or a conversation before it changes a battle card. Then update battle cards, the objection list, and discovery questions.

**For coding schemes, interview questions, and report format**: see [references/win-loss-analysis.md](references/win-loss-analysis.md)

---

## ROI Calculators & Value Props

### Calculator Design

**Inputs** (current state metrics the prospect provides):
- Time spent on manual processes
- Current tool costs
- Error rates or inefficiency metrics
- Team size

**Calculations** (your formula for value):
- Time saved per week/month/year
- Cost reduction (tools, headcount, errors)
- Revenue impact (faster jobs, higher conversion)

**Outputs** (what the prospect sees):
- Annual ROI percentage
- Payback period in months
- Total 3-year value

Use the prospect's own numbers from the records (a call summary, a reply), cited; never invent them.

### Value Prop by Persona

| Persona | Cares About | Lead With |
|---------|-------------|-----------|
| Owner / CEO | Growth, margin, risk | Revenue impact, cost, payback |
| Operations lead | Throughput, scheduling, fewer mistakes | Time saved, fewer callbacks |
| CFO / finance | Total cost, payback period, risk | ROI, cost reduction, financial predictability |
| End user | Ease of use, daily workflow, learning curve | Time saved, frustration eliminated |

---

## Demo Scripts & Talk Tracks

### Script Structure

1. **Opening** (2 min) — Context setting, agenda, confirm goals for the call
2. **Discovery recap** (3 min) — Summarize what you learned, confirm priorities
3. **Solution walkthrough** (15-20 min) — 3-4 key workflows mapped to their pain
4. **Interaction points** — Questions to ask during the demo, not just at the end
5. **Close** (5 min) — Summarize value, propose next steps with timeline

### Talk Track Types

| Type | Duration | Focus |
|------|----------|-------|
| Discovery call | 30 min | Qualify, understand pain, map buying process |
| First demo | 30-45 min | Show 3-4 workflows tied to their pain |
| Technical deep-dive | 45-60 min | Architecture, security, integrations, API |
| Executive overview | 20-30 min | Business outcomes, ROI, strategic alignment |

### Key Principles

- **Demo after discovery, not before.** If you don't know their pain, you're guessing which features matter.
- **Customize to their use case.** Use their terminology, their data (if possible), their workflow.
- **Leave time for questions.** A demo where the prospect doesn't talk is a demo that doesn't close.

**For full script templates**: see [references/demo-scripts.md](references/demo-scripts.md)

**For cold call openers, voicemails, and first-minute pushback**: see [references/cold-call-scripts.md](references/cold-call-scripts.md)

---

## Case Study Briefs (Sales Format)

Sales case studies arm the seller with fast-access proof. Keep them short, outcome-focused, and tagged for retrieval:

1. **Customer profile** — Industry, company size, buyer role
2. **Challenge** — What they were struggling with (2-3 sentences)
3. **Solution** — What they implemented (1-2 sentences)
4. **Results** — 3 specific metrics (before/after), from the records or the user
5. **Pull quote** — One sentence from the customer, with permission
6. **Tags** — Industry, use case, company size, persona

---

## Proposal Templates

### Structure

1. **Executive summary** — Their challenge, your solution, expected outcome (1 page max)
2. **Proposed solution** — What you'll deliver, mapped to their requirements
3. **Implementation plan** — Timeline, milestones, responsibilities
4. **Investment** — Pricing, payment terms, what's included
5. **Next steps** — How to move forward, decision timeline

### Customization Guidance

- Mirror their language from discovery calls
- Reference specific pain points they mentioned
- Include only relevant case studies (same industry or use case)
- Name the stakeholders you've spoken with

### Common Mistakes

- **Too long** — If it's over 10 pages, it won't get read. Aim for 5-7.
- **Too generic** — Templated proposals signal low effort. Customize the exec summary at minimum.
- **Burying the price** — Don't make them hunt for it. Be transparent and confident.

---

## Sales Playbooks

### What Goes in a Playbook

- **Buyer profile** — Who you're selling to, their goals and pains (`data/playbook/icp.md`)
- **Qualification criteria** — BANT, MEDDIC, or your framework
- **Discovery questions** — Organized by topic, not a script
- **Objection handling** — Top 10 objections with responses (`data/playbook/objections.md`)
- **Competitive positioning** — How you win against each competitor
- **Demo flow** — Recommended sequence for each persona
- **Email templates** — Follow-up, proposal, check-in, breakup

### Keeping It Living

Playbooks die when they're not updated. Review quarterly and remove anything outdated.

---

## Buyer Persona Cards

### Card Structure

| Field | Description |
|-------|-------------|
| Role / title | Common titles and reporting structure |
| Goals | What success looks like for them |
| Pains | What frustrates them daily |
| Top objections | The 3-5 objections you'll hear from this role |
| Evaluation criteria | How they judge solutions |
| Buying process | Their role in the decision, who they influence |
| Messaging angle | The one sentence that resonates most |

### Persona Types

- **Economic buyer** — Signs the check. Cares about ROI and risk.
- **Technical buyer** — Evaluates the product. Cares about capabilities and integration.
- **End user** — Uses it daily. Cares about ease and workflow fit.
- **Champion** — Advocates internally. Needs ammunition to sell for you.
- **Blocker** — Opposes the purchase. Understand their concern to neutralize it.

---

## Output Format

| Asset | Deliverable |
|-------|-------------|
| Objection doc | Table format: objection, response, proof point, follow-up |
| Live objection | Likely concern, one response the seller can say as written, proof, follow-up question |
| Win-loss report | Scope, findings with counts and quotes, by-competitor breakdown, asset updates |
| Demo script | Scene-by-scene with timing, talk track, and interaction points |
| Sales deck | Slide-by-slide outline with headline, body copy, and speaker notes |
| One-pager | Full copy with layout guidance (visual hierarchy, sections) |
| ROI calculator | Input fields, formulas, output display with sample data |
| Playbook | Structured document with table of contents and sections |
| Persona card | One-page card format per persona |
| Proposal | Section-by-section copy with customization notes |

---

## Related Skills

- **handle-objection**: The desk's procedure for one objection in a live deal, and where the note goes
- **call-prep**: Uses the objection short form and the call scripts
- **win-loss-review**: The desk's win-loss document
- **cold-email**: For outbound prospecting emails
