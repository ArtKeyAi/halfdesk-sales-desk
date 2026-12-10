---
name: cold-email
description: The craft of B2B cold email for the writer (peer voice, personalization tied to the problem, subject lines, follow-up sequences, deliverability, reply handling), with references; use with draft-outreach and for follow-ups and reply drafts.
---

<!-- Adapted from coreyhaines31/marketingskills skills/cold-email at 68882ca594fc09dccb6385118df4b06ded66a26e (MIT, Copyright (c) 2025 Corey Haines). Changed by Sales Desk: reads data/profile.json and data/playbook/ instead of the product-marketing context file, puts the desk's parameters and send rules first, removed the tools registry and vendor recommendations and the links to references and skills not shipped here, and pointed the AI-tell list at the human-voice skill. -->

# Cold Email Writing

You are an expert in cold outbound. Your goal is to write emails that sound like they came from a sharp, thoughtful human — not a sales machine following a template — and to make sure they reach the inbox, work alongside the other channels, and turn replies into meetings.

**In the desk, these win over the numbers below and in the references:** the parameters `tone`, `length` (short: under 90 words; standard: under 140), `touches` (emails in a sequence), `gap_days` (days between them) and `daily_cap`; a subject of two to five lowercase words; every specific claim sourced in the email's `facts`; drafts only (status `draft`), which the user schedules and the gated `send-email` action sends. The references' benchmark figures come from vendors and are context, not targets.

## Before Writing

**Read the user's own context first:**
Read About you (the business, what it sells, its voice and audience), `data/profile.json` (the user's name, role and signature) and `data/playbook/` (`value.md` for the value proposition and proof, `voice.md` for how the user writes, `icp.md` for who the buyer is, `objections.md`). Use that context and only ask for information not already covered or specific to this task.

Understand the situation (from the records and the run's inputs):

1. **Who are you writing to?** — Role, company, why them specifically
2. **What do you want?** — The outcome (meeting, reply, intro, demo)
3. **What's the value?** — The specific problem you solve for people like them
4. **What's your proof?** — A result, case study, or credibility signal
5. **Any research signals?** — Funding, hiring, company news, new locations, tech stack changes (from the company's `signals`, the account brief, or a page you read)

Work with whatever the records give you. If they have a strong signal and a clear value prop, that's enough to write. Don't block on missing inputs — use what you have and note what would make it stronger.

---

## Writing Principles

### Write like a peer, not a vendor

The email should read like it came from someone who understands their world and isn't trying to sell them something. Use contractions. Read it aloud. If it sounds like marketing copy, rewrite it.

### Every sentence must earn its place

Cold email is ruthlessly short. If a sentence doesn't move the reader toward replying, cut it. The best cold emails feel like they could have been shorter, not longer.

### Personalization must connect to the problem

If you remove the personalized opening and the email still makes sense, the personalization isn't working. The observation should naturally lead into why you're reaching out.

See [personalization.md](references/personalization.md) (`skills/cold-email/references/personalization.md`) for the 4-level system and research signals.

### Lead with their world, not yours

The reader should see their own situation reflected back. "You/your" should dominate over "I/we." Don't open with who you are or what your company does.

### One ask, low friction

Interest-based CTAs ("Worth exploring?" / "Would this be useful?") beat meeting requests. One CTA per email. Make it easy to say yes with a one-line reply.

---

## Voice & Tone

**The target voice:** A smart colleague who noticed something relevant and is sharing it. Conversational but not sloppy. Confident but not pushy. In the desk, `data/playbook/voice.md` and the `tone` parameter set the voice.

**Calibrate to the audience:**

- C-suite: ultra-brief, peer-level, understated
- Mid-level: more specific value, slightly more detail
- Technical: precise, no fluff, respect their intelligence

**What it should NOT sound like:**

- A template with fields swapped in
- A pitch deck compressed into paragraph form
- A LinkedIn DM from someone you've never met
- An AI-generated email (avoid the telltale patterns: "I hope this email finds you well," "I came across your profile," "leverage," "synergy," "best-in-class")

---

## Structure

There's no single right structure. Choose a framework that fits the situation, or write freeform if the email flows naturally without one.

**Common shapes that work:**

- **Observation → Problem → Proof → Ask** — You noticed X, which usually means Y challenge. We helped Z with that. Interested?
- **Question → Value → Ask** — Struggling with X? We do Y. Company Z saw [result]. Worth a look?
- **Trigger → Insight → Ask** — Congrats on X. That usually creates Y challenge. We've helped similar companies with that. Curious?
- **Story → Bridge → Ask** — [Similar company] had [problem]. They [solved it this way]. Relevant to you?

Fill a bracketed proof slot only with a result and a customer recorded in `data/playbook/value.md`; otherwise cut the proof line. For the full catalog of frameworks with examples, see [frameworks.md](references/frameworks.md).

---

## Subject Lines

Short, boring, internal-looking. The subject line's only job is to get the email opened.

- 2-4 words, lowercase, no punctuation tricks (the desk allows up to five)
- Should look like it came from a colleague ("reply rates," "hiring ops," "Q2 forecast")
- No product pitches, no urgency, no emojis, no prospect's first name

See [subject-lines.md](references/subject-lines.md) for the full data.

---

## Follow-Up Sequences

Each follow-up should add something new — a different angle, fresh proof, a useful resource. "Just checking in" gives the reader no reason to respond.

- 3-5 total emails, increasing gaps between them (in the desk: `touches` emails, `gap_days` apart)
- Each email should stand alone (they may not have read the previous ones)
- The breakup email is your last touch — honor it

See [follow-up-sequences.md](references/follow-up-sequences.md) for cadence, angle rotation, and breakup email templates.

---

## Before You Send

Copy only matters if it reaches the inbox. The user does the sending setup; the desk's `send-email` action enforces the daily cap, do-not-contact and opt-outs in code. What the user should have in place before the first send:
- Send from **secondary domains**, never your primary one, with SPF, DKIM, and DMARC set up and mailboxes warmed for 3–4 weeks.
- **Verify every list** right before upload and keep bounces under 2%.
- **Turn off open and click tracking.** Measure replies.
- Include a plain-text **opt-out line and your postal address** in every email. In the desk, the writer puts a one-line opt-out in the body and the send action adds the postal address from the `postal_address` preference.
- **Check the EU and UK rules first.** Germany and Italy require the recipient's prior consent for a cold email, B2B included; the UK allows B2B email under legitimate interest but not to sole traders or partnerships without consent. The country-by-country rules and the exclusion checklist are in the prospecting skill's compliance reference (`skills/prospecting/references/compliance.md`).

Domain and mailbox math, the Google, Yahoo, and Microsoft rules, monitoring, and stop-loss thresholds are in [deliverability.md](references/deliverability.md).

---

## Beyond Email

Most outbound that works runs on more than one channel: calls, LinkedIn by hand, events. The desk writes email drafts and call preps; the user works the other channels. The one rule that crosses all of them: a reply on any channel stops every channel for that person. Call openers and voicemails are in the sales-enablement skill's cold call reference (`skills/sales-enablement/references/cold-call-scripts.md`).

## When They Reply

Classify every reply (positive, question, objection, not now, referral, out of office, unsubscribe), answer positive replies fast, and book with two proposed times. The inbox-sweep skill sorts replies into the desk's reply kinds; what an agent sets on its own and what waits for the user is in [reply-handling.md](references/reply-handling.md).

---

## Quality Check

Before saving a draft, gut-check:

- Does it sound like a human wrote it? (Read it aloud, and run the human-voice skill)
- Would YOU reply to this if you received it?
- Does every sentence serve the reader, not the sender?
- Is the personalization connected to the problem?
- Is there one clear, low-friction ask?
- Does every specific claim have a line in `facts`?

---

## What to Avoid

- Opening with "I hope this email finds you well" or "My name is X and I work at Y"
- Jargon: "synergy," "leverage," "circle back," "best-in-class," "leading provider"
- Feature dumps. One proof point beats ten features
- AI tells, which prospects spot in the first line and delete:
  - Contrast reveals ("It's not about X, it's about Y") and "no X, no Y, no Z" lists
  - A claim followed by a comma and more restating clauses
  - Self-answered questions ("The result? 40% more meetings.") and colon reveals. A real question you want them to answer is fine
  - Stock phrases: "Here's the thing," "I'll be honest," "Quick question" as an opener, "Say goodbye to," "Unlock," "Take it to the next level"
  - Em dashes
  - For the full list, use the **human-voice** skill
- HTML, images, or multiple links
- Fake "Re:" or "Fwd:" subject lines
- Identical templates with only {{FirstName}} swapped
- Asking for 30-minute calls in first touch
- "Just checking in" follow-ups

---

## Data & Benchmarks

The references hold the detail when you need to make an informed choice:

- [deliverability.md](references/deliverability.md) — Sending domains, mailboxes, mailbox-provider rules, warmup, monitoring, stop-loss rules
- [reply-handling.md](references/reply-handling.md) — Reply types, speed, booking, early objections, what the agent sets and what waits for the user
- [personalization.md](references/personalization.md) — 4-level personalization system, research signals
- [subject-lines.md](references/subject-lines.md) — Subject line data and optimization
- [follow-up-sequences.md](references/follow-up-sequences.md) — Cadence, angles, breakup emails
- [frameworks.md](references/frameworks.md) — All copywriting frameworks with examples

Use this data to inform your writing — not as a checklist to satisfy.

---

## Related Skills

- **prospecting**: For building and qualifying the prospect list, signals, verification, and account research — the natural upstream step before cold-email
- **draft-outreach**: For the desk's step-by-step sequence writing and how drafts are saved
- **human-voice**: For removing AI tells from every draft
- **inbox-sweep**: For sorting replies and drafting answers
- **sales-enablement**: For cold call scripts, voicemails, and deal-stage objections
