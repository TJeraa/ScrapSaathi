# Round 2 entry

## ElevenLabs voiceover

The existing 70-second demo includes the original spoken commands. Seven short narration cues fit the pauses around those commands. The last line explains the ₹1,88,000 balance. Edit the text and timing in [narration.json](narration.json).

On a machine with Node.js 24+, FFmpeg and FFprobe, set `ELEVENLABS_API_KEY` in the project's local `.env`. Use a key with Text to Speech access. Optionally set `ELEVENLABS_VOICE_ID` to a voice available in your account. From the project root run `npm run video:narrate`. The exporter sends only the narration text to ElevenLabs, caches each successful line for retries, and writes `submission/ScrapSaathi-voiceover.mp3` and `submission/ScrapSaathi-narrated.mp4`. The original demo stays available. The narration key is used only on the editing machine. [ElevenLabs speech API](https://elevenlabs.io/docs/api-reference/text-to-speech/convert)

## Entry details

**Theme:** Livelihoods and small business. **Primary user:** one owner operating one private scrap yard.

**One-line pitch:** Speak a truck's weight, deductions and past payments at the weighbridge, then ask exactly what is owed and inspect the figures.

## Submission form

The organizer’s checkpoint email confirms the Round 2 deadline of **30 November 2026 at 11:59 pm IST** and requests a **public YouTube link**. Submit the public repository URL, a public YouTube walkthrough of up to 3 minutes and the text-readable pitch PDF (up to 30 pages and 10 MB). A working hosted demo is optional. [Organizer dashboard](https://hackos.scaler.com/wispr/dashboard.html)

Upload the project source with docker-compose.yml and .env.example in the repository root. Exclude credentials and business records. Publish the supplied MP4 through the entrant's YouTube account. Describe your own actual use of Wispr Flow during the build if requested. The app accepts Flow dictation through its update field. The supplied recording demonstrates the bundled local speech path.

## Observe an unaided run

With consent, ask three yard owners or weighbridge clerks to try a fictional transaction on their usual phone. Hand them the figures below on paper. Let them find Speak and phrase the updates themselves. Avoid coaching. Stop if they could record real financial or personal information.

1. Buy 10 tonnes of iron from Sharma Traders at ₹40/kg.
2. Receive the final truck at 9,800 kg.
3. Deduct 100 kg of impurity and record ₹2,00,000 already paid.
4. Ask for the outstanding balance and find the payment behind it.

For each participant record role, language, device, ambient noise, steps finished unaided, time to balance, misheard names/numbers, corrections before save, any incorrect saves and the final total. After the task ask which step they would use at work and how they settle this today. Use anonymized observations and obtain separate permission before sharing any quote or recording. Compare with the same fictional deal using the owner's usual method. No participant results have been entered.
