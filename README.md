# Blue Pencil

**Demo with invented products:** AI agents write a shop text, check each other, and start again until the text scores 90 out of 100.

![Three drafts of the same text. The first two have blue marks and went back, the third passed](docs/screenshot.png)

**Try it:** https://blue-pencil.pages.dev

A planner picks the facts, a writer turns them into a text, and a reviewer compares that text with the supplier's sheet. Below 90 points the text goes back to the writer with marks on the exact words. After three rounds without a pass, a person decides.

## Run it

You need Node 22. No key and no account.

```bash
npm install && npm run dev
```

Without a key the page plays runs that were recorded with the real model. On Cloudflare it can also run live, at most 40 times a day, which stays inside the free plan.

## How it works

```mermaid
flowchart LR
  S[Supplier's sheet] --> P[Planner]
  P -->|who buys, which facts| W[Writer]
  W -->|draft| R[Reviewer]
  S --> R
  R -->|matches: these words, that line| C[Code: checks the quotes, counts the points]
  C -->|under 90, with marks| W
  C -->|90 or more| A[Approved]
  C -->|3 rounds used| H[A person decides]
```

| Folder | What it holds |
| --- | --- |
| `engine/` | The loop (`run.ts`), the reviewer (`review.ts`) and the points (`rules.ts`). Only `workers-ai.ts` knows about Cloudflare |
| `evals/` | 48 drafts with known answers, and the score below |
| `worker/` | The API: sends each step as soon as it is ready, and counts the live runs of the day |
| `src/` | The page |

**Stack:** TypeScript, React, Vite, Cloudflare Pages, Workers AI (Gemma 4 26B), D1, Vitest, Playwright.

This demo runs on Cloudflare. For production apps I use Supabase and Vercel.

## Three decisions

**1. The reviewer never gives a grade.** When you ask a model "is this good, from 0 to 100?", it finds something to complain about in almost anything. So it only does matching: it copies words from the draft and names the line of the sheet that says the same. The code then checks that those words really are in the draft, throws away the ones that are not, and does the counting.

The same model, the same rules and 48 drafts with known answers:

| | Matching facts | Giving a grade |
| --- | --- | --- |
| Faulty drafts stopped | **30 of 32** | 28 of 32 |
| Good drafts let through | **15 of 16** | 8 of 16 |

Half of those drafts were written for tuning the prompt and half were kept aside. [How it was measured, and where it fails](evals/README.md).

**2. The points decide what may slip.** A wrong fact costs 25, so nothing with a wrong fact can reach 90. An empty word like "perfect" costs 10, so a text can go out with one. A test checks that this stays true when someone changes the points.

**3. A run is a list of events.** Plan, draft, review, end. The server sends them one by one, the recorded runs are the same list in a file, and the page cannot tell the difference. That is why the demo works without a key, and why a live run that breaks halfway can fall back to a recorded one.

## Tests

```bash
npm test                 # rules, reviewer, loop and API
npm run eval             # the table above, from the recorded answers
npx playwright install chromium && npm run test:browser
```

`npm run eval -- --live` asks the model again. It needs `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`, and uses about 1,100 of the 10,000 free neurons of a day.

## Put it on Cloudflare

```bash
npx wrangler login
npx wrangler d1 create blue-pencil       # copy the id into wrangler.jsonc
npx wrangler pages project create blue-pencil --production-branch main
npm run deploy
```

## Left out

- **Your own sheet.** The live demo is public, so it only accepts the four sheets that come with it.
- **Telling the writer about the marked limit in advance.** It would save a round. I left it out because the first draft would then pass too often to show the loop.
- **Style.** The reviewer checks facts and rules. Whether the text is a pleasure to read is still for a person.
- **Sign-in and saved texts.**

Built by me with AI coding agents.

Typefaces: [Courier Prime](https://quoteunquoteapps.com/courierprime/) and [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk), both under the SIL Open Font License.
