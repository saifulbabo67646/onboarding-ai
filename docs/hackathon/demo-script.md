# Demo script — Sara, the onboarding companion with hands

**3 min demo + 2 min Q&A.** Live link:
https://onboarding-ai-azure.vercel.app/d/perxona-customer-onboarding

> ⚠️ **GOLDEN RULE: Sara hears your mic.** Anything you say to the judges
> interrupts her. **Mute 🎤 when you talk to the judges. Unmute only to talk to Sara.**

---

## ✅ Before you walk up (2 min)

1. Laptop plugged in · Wi-Fi on · **Docker running** (the presenter runs on this laptop).
2. Windows notifications OFF. Volume up so the room hears Sara.
3. Open the live link, type **your name** in the box — **do NOT press Join yet.**
4. In the Perxona demo account: make sure the key list is **empty**
   (revoke `hackathon-demo` from rehearsal).
5. Backup video ready in another tab: `Videos\mia-backup-demo-90s.mp4`.
6. Mic/headset close to your mouth.

---

## 🎤 THE SCRIPT (what you say = **bold**)

### 0:00 – 0:25 · Problem (mic MUTED, Join not pressed)

> **"Every SaaS company has the same problem: new users sign up, get lost
> in the first hour, and leave.**
>
> **The fix that actually works is a human onboarding call — someone shares
> their screen and walks you through it. In Japan it's called 導入支援.
> But it doesn't scale: it's expensive, office hours only, one language.**
>
> **So I'm a brand-new Perxona customer. I just signed up. Let's join my
> onboarding call."**

👉 **Click Join.** (Takes ~10 s to load — keep talking:)

> **"My companion is joining now — with a face, a voice, and her own computer."**

---

### 0:25 – 0:50 · Face to face (stay quiet, let Sara talk)

Sara appears **full body**, greets you by name and introduces herself.

Then she says **"let me share my screen"** → her screen fades in and she
moves to the corner. She starts a short tour of the Perxona handbook.

While she talks (mic still muted), one line to the judges:

> **"That's not a video. She's live — and that's her real desktop."**

---

### 0:50 – 1:00 · The question ⭐ (UNMUTE)

**Unmute 🎤** and ask Sara clearly:

> **"Sara, how do I create an API key in the Perxona dashboard?"**

**Mute 🎤 again** as soon as she answers.

---

### 1:00 – 2:20 · She does it live (mic MUTED, short comments only)

Sara: opens the console **in a new tab** → signs in → shows the menus →
**Management → Integration → Connect API keys** → **Create key**,
explains Secret vs Publishable → creates `hackathon-demo`.

Your comments (short, while she works):

- When she signs in:
  > **"She just typed the password — but the AI never saw it. Secrets are
  > typed straight into the page."**
- When she explains the key types:
  > **"Secret versus publishable — exactly the mistake every new developer
  > makes. She stops it before it happens."**
- When the key is created (she celebrates):
  > **"From zero to a working API key — without reading a single doc."**

---

### 2:20 – 2:45 · How it's built (mic MUTED)

> **"Her voice is ElevenLabs. Every sentence goes straight into Perxona's
> presentWithAudio — so the lip-sync, gestures and emotions match her real
> voice. She greets you face to face, and moves aside when she shares her
> screen.**
>
> **Her hands are Claude computer use, driving a real browser with human
> mouse movement. All live over LiveKit."**

---

### 2:45 – 3:00 · Close

> **"Any SaaS company pastes a link — and every new customer gets a
> companion who shares her screen and sets them up. Any hour, any language.**
>
> **Our first customer could be in this room: Perxona's own onboarding.**
>
> **I'm Saiful. Thank you."**

---

## 🆘 If something goes wrong

| Problem | What to do |
| --- | --- |
| Sara stops mid-sentence | Your mic is open → **mute**. She continues. |
| Sara is slow to act | **"She's reading her screen and planning the next click…"** (looks intentional) |
| Screen didn't appear | It appears by itself after 30 s — keep talking |
| Nothing works | **"Here's a run from earlier"** → play backup video |
| Wi-Fi | **Never apologise.** Keep talking about the problem. |

---

## ❓ Q&A answers

**"Did you build all this today?"**
> "The hands existed — my open-source onboarding agent. Today I gave her a
> face and a heart with Perxona and ElevenLabs: lip-sync from her real voice,
> emotions, the face-to-face opening. That's what makes people trust her."

**"Why an avatar? Why not a chat box?"**
> "A chat box gives you text and leaves. Sara looks at you, shares her screen,
> points at the exact button — and you can see when she's listening or
> thinking. It feels like a person sitting next to you."

**"Who pays for this?"**
> "Customer Success teams at B2B SaaS companies — they pay per onboarding
> session instead of hiring more onboarding staff."

**"Is it safe with logins?"**
> "Logins are encrypted and typed straight into the page. The AI never sees
> them, and every session gets its own throwaway desktop."

**"What's next?"**
> "Japanese — ElevenLabs already speaks it. Then measuring activation rate
> per session, which is what we sell on."

---

## 📝 Submission form (copy-paste)

**Project name:** Onboarding AI — Sara, the companion with hands

**Live URL:** https://onboarding-ai-azure.vercel.app/d/perxona-customer-onboarding
**GitHub:** https://github.com/saifulbabo67646/onboarding-ai (PR #11)

**Description:**
Sara is an AI onboarding companion for SaaS products. She meets new
customers face to face as a 3D avatar, then shares her own screen and sets
them up live — opening the product, signing in, clicking through, and
stopping to answer questions whenever she's interrupted. Built for B2B SaaS
teams who can't give every new customer a human screen-share onboarding call.

**How we used Perxona Connect Kit and ElevenLabs:**
Sara's voice is ElevenLabs. The worker splits each spoken line into
sentences and streams every sentence's ElevenLabs audio to the browser,
where Perxona's `<sv-presenter>` plays it with `presentWithAudio`, so
lip-sync, gestures (Motion Director) and facial emotion match her real
voice. The avatar mirrors what the agent is doing: full-body face-to-face
greeting on a transparent scene, then a hand-off to a half-body "webcam"
tile when she shares her screen; `setThinking` while Claude reads the
screen, `setListening` when the customer speaks, `interruptPresentation`
the instant she is interrupted, and an `emotion` on lines the model marks as
excited, curious or joyful.

---

## 💼 Business Q&A (market, competitors, model)

**"How big is the market?"** *(don't invent numbers — anchor + bottom-up)*
> "The closest category is digital adoption — product tours and in-app
> guidance. It's big enough that SAP bought WalkMe for about 1.5 billion
> dollars. But we're really replacing something more expensive: the human
> onboarding call. Every B2B SaaS company with a Customer Success team pays
> people to share their screen with new customers. That's the budget we go after."

**"Who are your competitors?"**
> "Three groups, each missing a piece:
> - **Product tours** — WalkMe, Pendo, Appcues, Whatfix: scripted tooltips.
>   Someone has to build every tour, and they break when the UI changes.
> - **AI avatar videos** — Synthesia, HeyGen: a face, but pre-recorded.
>   You can't ask a question.
> - **AI support chat** — Intercom Fin and others: they answer, but in text,
>   and they can't touch the product.
>
> Sara is the only one that's live, has a face and a voice, takes real
> actions in the real product, and can be interrupted. No script to build:
> you give her a goal."

**"Why now?"**
> "Three things only became good enough recently: AI that can reliably use a
> computer, realtime voice that sounds human, and realtime avatars like
> Perxona that lip-sync in the browser. Put together, a live onboarding call
> becomes software."

**"How do you make money?"**
> "Per onboarding session, or a monthly plan per product. It's priced against
> the cost of a human onboarding call — much cheaper, and it runs 24/7 in any
> language."

**"What does one session cost you?"**
> Check the dashboard + Anthropic usage page before demos and quote the real
> number. If you don't have it: *"A few dollars per session today, mostly the
> AI model, and it's dropping fast — still far below a person's hour."*
> (Only say this if you checked.)

**"What's your moat?"**
> "The hard part isn't the model, it's the live pipeline: human-like mouse
> movement, interruptions that feel natural, secrets the AI never sees, a
> fresh desktop per session, and the avatar in sync with voice and actions.
> And every session teaches us how each product is really used."

**"What are the risks?"**
> "The AI can click the wrong thing — so it works on a demo account, every
> session is sandboxed, and it explains what it's doing so the customer
> stays in control. And cost per session, which falls every few months."

**"Who's your first customer?"**
> "SaaS companies with a self-serve sign-up and a Customer Success team
> drowning in onboarding calls. Developer platforms like Perxona are perfect:
> today Chris onboarded fifty of us in person."
