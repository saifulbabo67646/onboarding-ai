# Demo script — Mia, the onboarding companion with hands

3 minutes on stage + 2 minutes Q&A. Read top to bottom on your phone.

---

## ✅ 5 minutes before stage

1. Laptop plugged in, Wi-Fi on, Docker running.
2. Notifications OFF (Windows Focus mode). Volume up so the room hears Mia.
3. Open the demo link → type your name → **Join**.
4. Let Mia start, then **mute your mic** (Mia keeps going quietly).
5. Backup video open in another tab.
6. Headphones or handheld mic close to your mouth (prevents echo).
7. Unmute right before you walk up.

---

## 🎤 THE SCRIPT

### 0:00 – 0:25 · Cold open (no slides, no name yet)

Look at the screen, not the audience.

> **"Mia, we're live in front of the judges. Say hi."**

*(Mia greets, her cursor starts moving on the Perxona handbook.)*

Turn to the judges:

> **"Every companion today can talk. Mia can also *show* you.
> She has hands."**

---

### 0:25 – 0:55 · Problem + customer

> **"This morning, Chris onboarded fifty of us onto Perxona — in person.
> It worked because a human shared their screen.**
>
> **SaaS companies can't do that for every new user.
> In Japan it's called 導入支援 — one-to-one onboarding support —
> and it's one of the biggest costs in B2B software.**
>
> **Docs and chatbots *tell* you what to do. Nobody *shows* you.
> That's exactly where new users give up."**

**Customer:** Head of Customer Success at a B2B SaaS company with more
new customers than their team can personally walk through.

---

### 0:55 – 2:05 · Live demo (3 beats)

**Beat 1 — She works (~20 s)**

> **"Watch the cursor. This isn't a recording.
> She sees the screen and moves the mouse like a person."**

**Beat 2 — Interrupt her (~30 s) ⭐ the money moment**

Wait until she is mid-sentence AND moving the mouse. Cut in loudly:

> **"Wait, Mia — where do I put my secret key so it's safe?"**

*(Voice stops, face switches to listening, she answers and points.)*

To the judges:

> **"She stopped, listened, and changed course.
> That's a conversation — not a video."**

**Beat 3 — Thinking (~15 s)**

While she is reading the screen:

> **"See the amber border? She's thinking —
> Claude is reading her screen right now.
> With a face, you always know what your companion is doing."**

---

### 2:05 – 2:35 · How it works (Perxona + ElevenLabs only)

> **"Her voice is ElevenLabs. Every sentence goes straight into
> Perxona's presentWithAudio — so the lip-sync, gestures and emotions
> match her real voice.**
>
> **Her brain is Claude computer use, driving a real browser
> with human mouse physics. All live, over LiveKit."**

---

### 2:35 – 3:00 · Close

> **"Any SaaS company pastes a link, and every new user gets a companion
> who shares her screen — any hour, any language.**
>
> **Our first customer might be in this room:
> Perxona's own developer onboarding.**
>
> **I'm Saiful. Thank you."**

---

## 🆘 If something goes wrong

| What happens | What you say / do |
| --- | --- |
| Mia is slow | "Right now she's reading her screen and planning the next move…" (looks intentional) |
| She interrupts herself | Lower speaker volume, mic closer to mouth |
| Nothing works | "Let me show you a run from an hour ago" → play backup video |
| Wi-Fi | **Never apologise.** Keep talking about the problem. |

---

## ❓ Q&A answers

**"Did you build all this today?"**
> "The hands existed — my open-source onboarding agent.
> Today I gave her a face and a voice with Perxona and ElevenLabs.
> That companion layer is what makes people trust her."

**"Why not a video tutorial?"**
> "A video can't answer *your* question about *your* screen.
> Mia can — and you can interrupt her."

**"Why does it need an avatar? (vs a chat box)"**
> "A chat box gives you a wall of text and leaves.
> Mia points at the exact button, shows when she's listening or thinking,
> and feels like a person sitting next to you."

**"What does a session cost?"**
> Check one finished session in the dashboard + Anthropic usage page before demos, quote the real number.

**"Is it safe with customer logins?"**
> "Logins are encrypted and typed straight into the page.
> The AI never sees them. Every session gets its own throwaway desktop."

**"What's next?"**
> "Japanese and Chinese — ElevenLabs already speaks them.
> Then measuring activation rate per session: that's what we sell on."

---

## 📝 Submission form text (copy-paste)

**Project name:** Onboarding AI — Mia, the companion with hands

**Description:**
Mia is an AI onboarding companion who joins a live call, shares her own
screen and walks new users through a product — pointing, clicking and
explaining, and stopping to answer questions whenever she is interrupted.
Built for B2B SaaS teams who can't give every new customer a human
screen-share onboarding session.

**How we used Perxona Connect Kit and ElevenLabs:**
Mia's voice is ElevenLabs. The worker splits each spoken line into
sentences and sends every sentence's ElevenLabs audio to the browser,
where the Perxona `<sv-presenter>` plays it with `presentWithAudio` — so
lip-sync, gestures and facial expression match the real voice (no second
TTS). The avatar also mirrors what the agent is doing: `setThinking` while
Claude reads the screen, `setListening` when the visitor speaks,
`interruptPresentation` the instant she is interrupted, and an `emotion`
on lines the model marks as excited, curious or surprised.
