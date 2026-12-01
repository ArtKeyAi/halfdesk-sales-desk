<!-- From coreyhaines31/marketingskills skills/cold-email/references/reply-handling.md at 68882ca594fc09dccb6385118df4b06ded66a26e (MIT, Copyright (c) 2025 Corey Haines). Changed by Sales Desk: mapped the reply types onto the desk's reply kinds, rewrote the agent table as what the agent sets and what waits for the user (the agent never sends or removes), changed the out-of-office and bounce actions to match, and replaced links to skills and references not shipped here. -->

# Handling Replies

The sequence's job ends when someone replies. What happens in the next hour decides whether that reply becomes a meeting. This reference covers classifying replies, responding to each type, speed, booking, and what an agent can handle on its own.

## Classify every reply

In the desk, each reply is one row in `replies`, and its `kind` is one of: positive, question, objection, not now, referral, out of office, unsubscribe, unsorted. An information request is `question`; wrong person with no referral is `not now`; a bounce isn't a reply (the email becomes `failed` and the address `invalid`); anything else is `unsorted`. The inbox-sweep skill does the sorting.

| Type | Looks like | Action |
|------|------------|--------|
| **Positive** | "Sure, let's talk," "Send times," "Tell me more" | Respond fast, propose times, book (below) |
| **Information request** | "What does it cost?" "Do you work with X?" | Answer the actual question briefly, then offer a call |
| **Objection** | "We already use X," "No budget," "Not a priority" | Respond once, using the objection guidance below |
| **Not now** | "Reach out next quarter," "After our launch" | Thank them, set a reminder for the date they gave, stop the sequence |
| **Referral** | "Talk to Sam, she owns this" | Thank them; contact Sam citing the referral (with permission to use their name if unclear) |
| **Wrong person, no referral** | "Not my area" | Ask once who owns it; otherwise stop |
| **Out of office** | Auto-reply | Stop the sequence; note the return date and any named stand-in so the user can restart it |
| **Unsubscribe or hostile** | "Remove me," "Stop," anger | Suppress on every channel immediately. Apologize briefly if you reply at all. Never argue |
| **Bounce** | Delivery failure | Mark the address invalid; check whether the contact moved companies (a possible job-change signal) |

Every reply of any type stops all other channels for that person. In the desk, every draft or scheduled email to that person becomes `stopped`.

## Speed

Answer positive replies within minutes during business hours. The research behind the famous speed-to-lead multipliers is old (2007–2011), but the direction holds. Interest fades fast, and a prospect who replied to you has often replied to others too. Put positive replies in front of the user first (the desk's Today page and daily brief do), and keep someone responsible for them every working hour.

## Booking

- **Propose two specific times** in their time zone, and include a booking link as a fallback ("or grab any time here"). Two concrete options get a faster yes than a bare link, which can feel like homework.
- **Send the calendar invite immediately** once they pick, with a one-line agenda.
- **Confirm the day before** with something useful: the agenda, a relevant case study, or (for an agency) the teardown you'll discuss. Pre-reads raise show rates.
- **Reminder an hour before**, by email, or by SMS only if they've agreed to texts.
- **Reschedule no-shows the same day,** warmly, once. A second no-show goes back to nurture.

## Objections in reply to cold outreach

Early objections are usually reflexes. Answer once, briefly, and make it easy to say no:

| Objection | Response approach |
|-----------|-------------------|
| "We already use [competitor]" | Acknowledge it. Name the one situation where teams like theirs still look elsewhere. Ask if it applies |
| "No budget" | Ask when they plan budgets, or offer something that doesn't need one (an audit, a benchmark) |
| "Not a priority" | Ask what is a priority this quarter. If it isn't connected, step back and set a reminder |
| "Send me more info" | Send one specific thing (a one-pager or a two-minute video) and one question that makes a reply easy |
| "How did you get my email?" | Answer honestly with the actual source, and offer to remove them |

Deal-stage objections (pricing negotiation, security reviews, competitive bake-offs) live in the sales-enablement skill's objection library (`skills/sales-enablement/references/objection-library.md`) and the handle-objection skill.

## What the agent sets, and what waits for the user

In the desk the agent never sends, and never removes a person or a row. It updates records and writes drafts; the user sends.

| Reply type | The agent sets | Waits for the user |
|------------|----------------|--------------------|
| Out of office | Stops the sequence; notes the return date and any stand-in in `suggested` | Restarting the sequence after the return date |
| Unsubscribe or hostile | Person `do not contact`, the address in `dnc`, the sequence stopped | Any reply at all |
| Bounce | The email `failed`, the address `invalid`; a note to check whether the contact moved companies | Finding the new contact |
| Not now | Person `nurture`, `next_touch` on the date they gave, the sequence stopped | A polite acknowledgment, if any |
| Positive | Person `replied` (or `meeting`), the sequence stopped, a draft answer | Sending the answer, booking |
| Question | Person `replied`, the sequence stopped, a draft answer | Sending the answer |
| Objection | Person `replied`, the sequence stopped, a suggested response | Whether to answer |
| Referral | Person `replied`, the sequence stopped, the person named in `suggested` | Adding and contacting the referred person |

Every draft answer passes the same checks as outreach: every claim matches a source in `facts`, nothing from the human-voice skill's tell list, and the send action's daily cap.

## Log it

Record it: the `replies` row keeps the kind, date and the email it answers (and so the sequence and step), and the person's status keeps the outcome. That's what makes a weekly review of which sequences and signals get replies possible.
