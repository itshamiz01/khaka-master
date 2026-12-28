# Working Agreement — how prompts get reviewed

You said: *"I will give you some prompts, you can see if those prompts are good, then follow them; and if we can make things better, do it yourself."*

This is how I'll do that, so it's predictable instead of me guessing each time.

---

## 1. What I check in every prompt (the 5-point gate)

| # | Check | If it fails |
|---|---|---|
| 1 | **Scope** — does it name one feature/screen, or is it a soup of ten? | I split it into milestones and tell you the order |
| 2 | **Conflict** — does it contradict a frozen decision (`docs/PLAN.md` §4) or an already-shipped behaviour? | I stop, flag the conflict, propose the cheapest compliant path, and wait if it's structural |
| 3 | **Data** — does it need new tables/columns? If yes, does it fit the multi-artisan schema? | I design the migration first and show you what changes |
| 4 | **Testability** — can you verify it on your phone in under a minute? | I add explicit acceptance criteria before building |
| 5 | **Value** — does it move a customer through the order loop, or is it decoration? | I'll build it if you still want it, but I'll say plainly that it's decoration and what it costs |

### My four verdicts
- **✅ Build** — clear, in scope, fits the schema.
- **🔧 Build, adjusted** — intent is right, execution is wrong. *Example: "add a popup asking for phone number on load" → built as an inline, post-first-scroll prompt instead; a load-time popup on 3G loses more customers than it captures.*
- **❓ Ask** — one blocking ambiguity; I ask at most 3 questions, never more.
- **⛔ Push back** — I think it hurts the product. I explain why, offer the better version, and build yours if you still want it after that. Your call, not mine — but you'll get my honest read, not silent compliance.

---

## 2. What a good prompt looks like

**Minimum viable prompt** (this is enough — I'll fill the gaps):
> *"Gallery pe filter add karo for colour, and design number se search ho."*

**Great prompt** (gets built right the first time):
> **Feature:** colour filter on `/designs`
> **Why:** customers ask "safed/silver work hai?" and can't find it
> **Data:** designs need a `colour_family` field (red/green/blue/ivory/gold/multi)
> **Done when:** tapping "Ivory" shows only ivory designs; filter survives refresh; works in Hindi.

Missing pieces don't block me — I'll state my assumption in one line and proceed. What *does* block me is a prompt that could mean two very different things.

---

## 3. Definition of Done (every feature, no exceptions)

A feature is not done until all of these hold:

- [ ] Works on a 360px-wide Android phone, one-handed
- [ ] Empty state, loading state, and error state exist (not just the happy path)
- [ ] No hardcoded English — strings in `messages/en.json` + `hi.json`
- [ ] RLS policy covers it (a customer cannot read another customer's row)
- [ ] Money in paise, tabular figures, `₹1,80,000` formatting
- [ ] `npm run build` and typecheck pass; status-machine tests still green
- [ ] Deployed to a preview URL you can open on your phone

If a prompt asks for something that skips one of these, I'll do it anyway but tell you which box is unchecked.

---

## 4. Things I will never do silently

Because each one is expensive or embarrassing to undo:

1. Change a **frozen decision** (money format, `artisan_id`, append-only events, closed status enum, RLS).
2. **Delete production data** or drop a column — I'll deprecate (`deleted_at`, `_legacy`) and migrate instead.
3. **Add a paid dependency** or a vendor requiring your card/details.
4. **Ship a customer-facing string** in English only.
5. **Break a working flow** to add a new one.
6. **Fake a feature's completeness** — if payments are simulated, the UI says so until real keys land.

---

## 5. Decision log

Every decision that changes the plan gets an entry — in the commit message and in `docs/PLAN.md` where relevant:

```
DECISION 2026-12-30: shippingslab → pincode-based (was flat ₹80)
WHY: flat rate loses money on sarees to the North-East
IMPACT: site_settings.shipping_slabs, checkout total calc
```

So in six months, "why is it like this?" has an answer.

---

## 6. Cadence I recommend

| You do | I do |
|---|---|
| Send a prompt / "build M2" | Grade it (5-point gate) → build → deploy preview → tell you what to test on your phone |
| Test on phone, reply with what's wrong | Fix in the same thread, no re-explaining needed |
| Nothing for a while | Nothing — I won't invent scope |

**Best rhythm:** one milestone at a time, tested on a real phone before the next one starts. The failure mode for projects like this is never "not enough features" — it's 20 half-built features and no working order flow.
