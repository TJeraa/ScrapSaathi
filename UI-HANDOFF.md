# ScrapSaathi UI handoff

## What the product does

A trader speaks a deal, a weighbridge operator reports the truck's net weight, and the trader records deductions and payments. ScrapSaathi connects those updates to the same supplier and agreement. At any point the trader should be able to ask “Sharma ji ka kitna paisa baaki hai?” and see the amount outstanding and the calculation behind it.

Design for a person outdoors holding a phone in one hand. They may switch between Punjabi, Hindi and English in one sentence. A short, answerable question, a large number, and a clearly labelled action matter more here than a long transcript.

## Start with the reference screens

Open the included index.html. The layout, components, transitions, icons and responsive styling are editable source. The first view is a worked example with a payment already recorded. Use **Start a purchase example** for the sequence below.

| Screen | What the user sees and does |
| --- | --- |
| Your yard | Ask Saathi suggests a question for the current agreement. Its record shows supplier, material, weight, rate and money. The worklist links directly to a delivery discrepancy, expected truck and latest update. |
| Voice session | Show the supplier context, listening state and the words heard. Turn those words into a structured draft. On review, show the financial consequence, **Save** and **Correct**. A balance query opens an answer with links to its supplier and calculation. |
| Records | Search by supplier or material, filter by agreement status and open a record. Each row carries the supplier, weight, amount and status. |
| Agreement detail | Show the original terms, a line-by-line reconciliation and dated events. Expand an event to see the source phrase. |
| Suppliers | Look up a counterparty, check the outstanding balance and open its underlying agreement. |
| Language & help | Select a language, try a purchase and open microphone help as needed. Additional demo phrases and failure cases live behind a disclosure in the voice session. |

On a wide laptop, the conversation and agreement share the main column, with the worklist alongside. At 1050 px or narrower the worklist moves below. At 760 px or narrower, bottom navigation exposes Home, Records, Speak and Suppliers.

## The reference transaction

| Spoken update | Review question or action | Expected result |
| --- | --- | --- |
| “Sharma ji se 10 tonne loha khareeda hai, 40 rupaye kilo ke hisaab se.” | Check supplier, iron scrap, 10,000 kg and ₹40/kg. Save agreement. | Expected value ₹4,00,000. |
| “Sharma ji ki gaadi aa gayi, net weight 9,800 kilo hai.” | Show the 200 kg shortfall and ask whether more is coming. Choose final for this walkthrough. | Delivered value ₹3,92,000. A partial delivery leaves the agreement open. |
| “Isme 100 kilo impurity ki katauti laga do.” | Review the deduction against the received weight. | 9,800 − 100 = 9,700 payable kg. At ₹40/kg the supplier is owed ₹3,88,000. |
| “Sharma ji ko 2 lakh de diye.” | Review and record a payment that already happened. | ₹3,88,000 − ₹2,00,000 = **₹1,88,000 outstanding**. |
| “Sharma ji ka kitna paisa baaki hai?” | Answer from the saved record and show the supporting figures. | ₹1,88,000. Asking a question leaves the balance intact. |

Keep the missing 200 kg separate from the 100 kg impurity deduction. The delivered weight already accounts for the shortfall. Subtracting it again understates the payable amount.

## Voice and visual behaviour

- **Ready → listening → processing.** The microphone pulses during listening. A rotating ring and written status identify processing. Keep an accessible touch path for every action.
- **Understood → review → saved.** Display the supplier, quantity, units, rate and relevant total. A draft needs explicit confirmation. Give a brief saved cue after confirmation.
- **Uncertain → clarify → review.** Retain known fields and ask one specific question. Include both options for an ambiguous number, supplier or agreement. Poor audio prompts the user for the missing weight. A connection failure leaves the draft labelled unsaved.
- **Answering a question.** Return a balance and the agreement it came from. Offer a route to inspect the arithmetic.
- **Feedback.** The prototype uses short vibration patterns on supported devices and honours reduced motion. Keep status text visible through every transition.

Use white for the page, steel gray (#E8ECEE) for the voice surface, charcoal (#27343B) for text, copper (#EB8248) for the microphone and primary actions, and blue (#2E6186) for saved states. Amber (#815914) marks a question requiring review and rust (#A9473E) marks an error. Use large sans serif type, 56 px main actions, and Indian digit grouping. System fonts supply Hindi and Punjabi glyphs in the offline edition.

## Where to make changes

| File or function | Responsibility |
| --- | --- |
| index.html | Local entry point. Loads the stylesheet and script beside it. |
| styles.css | Layout, typography, mobile navigation, component colours, waveform and reduced-motion rules. The final voice-desk section styles the current home. |
| app.js — home(), nextVoiceIntent() | Current agreement, worklist, contextual prompt and next suggested action. |
| app.js — session(), draft(), issueCard() | Voice states, proposed financial records, corrections and clarification choices. |
| app.js — voiceIntent(), confirm(), handleAction() | Simulated phrase timing, confirmations and user actions. |
| app.js — transactions(), detail(), supplierDetail() | Search, record history, arithmetic and supplier balance. |

## From prototype to working product

The local prototype uses scripted phrases, visual speaking states and one browser's localStorage. Language selection is a demo preference. Live transcription, spoken responses, full interface translations, shared accounts and a durable transaction history are implementation work.

For the first working slice, replace the purchase sample with microphone capture and transcription. Extract supplier, material, quantity, unit and rate from the transcript. Resolve the supplier against known records, convert tonnes to kilograms and show the same review card. Keep the original words beside the normalized values.

For financial use, keep the editable draft separate from confirmed records. Persist an agreement ID, supplier ID, event type, timestamp, normalized figures and source transcript for each confirmed event. Store money in paise and calculate values deterministically. Append corrections as events, retain partial deliveries separately and make save retries idempotent. The current prototype mutates a single example and reconstructs its timeline from a stage number. Its storage is suitable for demonstrating the interface.

A local acceptance check is to complete the five-row walkthrough, refresh the page, and open the Sharma supplier record. The balance should read ₹1,88,000. Then restart the example, choose a partial delivery and check that the next prompt asks for another delivery.
