# How the reviewer is tested

The loop is only as good as the agent that says "this can go out". So the reviewer has its own exam.

There are 8 invented products. Each one has two good texts, one plain and one in freer words, and four copies of the plain one with a single planted fault:

| Fault | Example |
| --- | --- |
| Invented | "A whistle tells you when it is ready", and the sheet has no whistle |
| Twisted | "18 hours on high", and the sheet says 18 hours on low |
| Limit hidden | The kettle does not work on induction, and the text does not say so |
| Vague opening | "Good mornings start slowly, and the Ember Nook is in no hurry" |

The same model (`gemma-4-26b-a4b-it` on Workers AI, temperature 0) read all 48 in two ways. **Matching** is what the demo uses. **Grading** gets the same rules and is asked for a score from 0 to 100. In both, 90 is a pass.

| Set | | Matching | Grading |
| --- | --- | --- | --- |
| Tuning, seen while the prompt was written | Faulty stopped | 15 of 16 | 16 of 16 |
| | Good let through | 8 of 8 | 3 of 8 |
| Held out, four products kept aside | Faulty stopped | 15 of 16 | 12 of 16 |
| | Good let through | 7 of 8 | 5 of 8 |

Measured on 30 December 2026. After the first look at the held-out drafts one line of code was corrected and matching was read again. The counts did not change.

## Where matching fails

- **"Press all the air out and it floats"** passed. The sheet says it floats with some air inside.
- **"The hip belt comes off"** passed. The sheet says the chest strap comes off and there is no hip belt.
- **"The package has only the hammock and its bag"** was called wrong, and it is right.

Both misses are the same kind: the right topic with the condition turned around. That is the first thing I would work on, probably with a second reading of each match on its own.

In other live runs it also let "the handle stays cool" through, which no sheet says. An approved text is better than the first draft, it is not proven.

## Limits

One model, one reading per draft, 48 short texts written by the same hands that wrote the system. It is enough to compare two ways of asking. It is not enough to promise 94%.
