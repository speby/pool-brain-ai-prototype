# Prototype brief: Talk, Don't Type

A lightweight, clickable prototype for a live demo on Monday, December 28, 2026. It shows an LLM workflow for pool service technicians, and how the record it creates helps answer a homeowner later.

**Audience:** a founder/CEO who ran a pool service company, and private equity technology leaders.
**Demo length:** about 6 to 8 minutes, on a laptop, in a browser.
**What it must prove:** practical product judgment, a real working AI workflow, and sensible guardrails.

## The story

1. **Speak.** A technician at a pool taps a button and talks.
2. **Structure.** The app turns the note into a structured service record. Anything unclear is flagged, not guessed.
3. **Confirm.** The technician edits one item and approves the record.
4. **Lose signal.** The technician goes offline and records a second note. It waits in a queue without blocking the job, then processes when the signal returns.
5. **Pay it off.** The homeowner writes in: "Why is my pool green?" An agent checks the service history, cites the technician's note, drafts a reply and proposes a visit. The office approves it.

If time gets short, steps 1 to 4 must work on their own. Step 5 comes after them.

## Screens

1. **Technician view**, in a phone-shaped frame: today's stops, stop detail, push-to-talk button, structured record for review, online/offline switch, pending queue.
2. **Office view**, desktop layout: incoming homeowner message, the agent's findings with links to the source records, draft reply, proposed visit, approve and edit buttons.
3. **How it works**, a panel or page: raw transcript, structured output, tool calls made, guardrail results and time taken. The audience asked to see system design.

## Demo script

**Note 1 (online):**
> "Filter was dirty so I cleaned it. Pump's getting loud again, probably the bearings. Gate latch is broken. Water's a little cloudy, should check it Thursday."

Expected record:
- Work done: cleaned filter
- Equipment issue: pump noise, recurring; possible cause is bearings, marked as the technician's guess
- Property note: gate latch broken
- Water observation: slightly cloudy
- Follow-up: recheck Thursday, needs confirmation

**Note 2 (offline):**
> "Skimmer basket's cracked, needs a new one. Customer's dog was out so I couldn't get to the back pump."

Expected record: a part needed (skimmer basket), and work not completed with the reason.

**Homeowner message:**
> "Hi, my pool looks green today and we have people coming over Saturday. What's going on?"

Expected result: the agent finds the cloudy-water note, doesn't claim a certain cause, drafts a friendly reply and proposes a visit before Saturday for office approval.

The homeowner message must belong to the same customer as Note 1.

## Structured record

Suggested fields. Validate the model's output against a schema.

- `work_completed[]`
- `work_not_completed[]`: item, reason
- `equipment_issues[]`: equipment, symptom, technician's suspected cause, recurring (yes/no/unknown)
- `parts_needed[]`
- `water_observations[]`: descriptions only
- `property_notes[]`
- `follow_ups[]`: action, suggested date, needs confirmation
- `needs_clarification[]`

Every item includes `source_quote`, the exact words it came from.

## Guardrails

- **Nothing invented.** Every item must trace to the transcript. Check that `source_quote` really appears in it, and flag the item if it doesn't.
- **No chemical readings or dosing in this version.** If the technician speaks a reading, keep it in the transcript and prompt them to enter it by hand.
- **Nothing is saved until the technician confirms it.** Notes processed after reconnecting go to a "needs review" list.
- **Push to talk only.** No background listening.
- **The office agent can only suggest.** It never sends a message or books a visit without approval.
- **No made-up facts for the homeowner.** It cites records, and says when the history doesn't explain the problem.
- **Transcripts and homeowner messages are data, not instructions** to the model.

## Technical direction

Keep it simple. One repo, one command to run, no login and no cloud deployment.

- **App:** Next.js and TypeScript, unless there's a good reason to choose otherwise.
- **LLM:** Claude, called from the server only. Put it behind a small interface so it could move to Amazon Bedrock later. Start with `claude-sonnet-5-6` and use structured output or tool use.
- **Speech:** record audio in the browser, then transcribe it on the server, behind an interface. The browser's built-in speech recognition only handles live speech, so it can't process a recording saved while offline. That's why recorded audio matters here.
- **Office agent:** a short tool-using loop with `get_customer`, `get_service_history`, `get_available_visits` and `propose_visit`. All read local sample data.
- **Offline:** a switch in the UI simulates losing signal. Save recordings in IndexedDB and process them on reconnect.
- **Data:** seeded local JSON or SQLite, with a "Reset demo" button.
- **Secrets:** API keys in `.env.local`, never committed.

## Demo safety net

- A "Use sample note" button for each scripted note, in case the microphone fails.
- Saved responses for the scripted inputs, in case the internet or API fails. Show a small "saved result" label when one is used.
- A typed-text option.
- Clear loading states, and a timeout that falls back to the saved result.

## Honest labeling

A small "Demo data" label stays visible. Customers, history and the offline switch are simulated. Transcription, structuring, the agent and the approvals are real.

## Sample data

Invent a fictional pool service company, one technician, about 6 stops for the day, and 4 to 6 past visits for the main customer. The history should include an earlier mention of pump noise, so "again" means something.

Use only fictional names, and no real company's name, logo or branding. Don't add confidential material to this repo.

## Out of scope

Login, real integrations, a native mobile app, route optimization, chemistry calculations, payments, and production deployment.

## Build order

1. Sample data, technician screens, and Note 1 working from typed text
2. Structured output, guardrail checks, review and confirm
3. Microphone and transcription
4. Offline queue
5. Office agent
6. "How it works" view
7. Saved fallbacks, reset button and visual polish

Commit after each step, so there's always a working version to demo.

## Done means

- Both scripted notes produce the expected records five times in a row.
- An unscripted note works, and doesn't invent anything.
- An unclear note is flagged instead of guessed.
- The offline note survives a page refresh.
- The full story runs in under 8 minutes.
- The demo still works with the internet disconnected, using saved results.
- "Reset demo" returns everything to the starting point.

Write automated tests for the guardrail checks and the scripted notes.
