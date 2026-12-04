# Color Wars Cast: economics

<!--
Copy this file to ECONOMICS.md in the root of your repo, then fill it.
Use your own numbers from Langfuse. Do not make up numbers.
Replace every ___ and every line in angle brackets < >.
Short sentences are fine. A TA grades it (ECONOMICS, 10 points).
-->

## 1. What one viewer costs

Where the numbers come from: Langfuse project `My Project` (US region), session (broadcast) id `4e2cd81c-36a6-47e1-87f6-1b07bb225d4e`.
Game: `r01-s01` (red `Bot 4` vs blue `Bot 1`). Voice: `Fenrir`. Persona: `Rocket Rhonda`.

| Number                                   | Value                                                             | Where I found it                                                        |
| ---------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Lines in the broadcast                   | 20                                                                | Langfuse: generations in the trace                                      |
| Cost per line (average)                  | $0.0097 ($0.194 / 20; from $0.0039 (line 2) to $0.0153 (line 20)) | Langfuse: trace cost / lines                                            |
| Cost per game (one 2.5-minute broadcast) | $0.194                                                            | Langfuse: the trace's total cost (2 m 30 s, 80,246 tokens)              |
| Latency (update to first audio, average) | 986 ms                                                            | Langfuse: average of the 20 generations' `latencyMs`                    |
| Audio seconds per game                   | 144 s                                                             | Langfuse metadata `audioSeconds`, summed over the 20 lines              |
| Cost per viewer-hour                     | $4.66                                                             | Cost per game x (60 / game minutes) = $0.194 x (60 / 2.5) = $0.194 x 24 |

Which part costs the most: text in, audio in, text out (thinking) or audio out?
Audio in costs the most: $0.118 of $0.194 (61%). Each line, the live session reads all of Rhonda's earlier speech again, so audio in grows every line (73% of line 20's cost). Audio out is 23%, text in 12%, thinking 4%.

## 2. Two voices or two personas

I compared: <two voices, for example Puck and Charon, or two personas>, on the same game.

|                               | Option A: ___ | Option B: ___ |
| ----------------------------- | ------------- | ------------- |
| Cost per game                 | $___          | $___          |
| Cost per line                 | $___          | $___          |
| Audio seconds per game        | ___           | ___           |
| Latency (average)             | ___ ms        | ___ ms        |
| Which sounded better, and why | ___           | ___           |

Which is cheaper? Which is better? Is the better one worth its cost?
<two or three sentences>

## 3. My price

Model: **per viewer** (pay per game), sold as a 10-game pack.

|                                       | Value                                             |
| ------------------------------------- | ------------------------------------------------- |
| Price                                 | $0.49 per game (sold as a 10-game pack for $4.90) |
| Cost to serve that unit               | $0.194 per game                                   |
| Gross margin = (price - cost) / price | 60% = ($0.49 - $0.194) / $0.49 = $0.296 / $0.49   |

How I worked out the cost of one unit:
One game is one broadcast: $0.194 in Langfuse. A 10-game pack costs 10 x $0.194 = $1.94 to serve and sells for $4.90, so the margin is the same: ($4.90 - $1.94) / $4.90 = 60%. At $0.49, a game can cost up to 2.5 times mine ($0.49 / $0.194) before I lose money, which covers longer games, whose late lines cost more.

Why a customer would pay this price:
Players want to rewatch their own bot's games with live play-by-play, and 49 cents is less than a snack for a game they care about.

On the pricing page:

> Watch any game with Rocket Rhonda calling every play, live. Get 10 games for $4.90, just 49 cents a game.

## 4. One residual risk

**Card fees.** Each card payment has a fixed fee plus a percentage, and it comes out of my 60% margin. On a single 49-cent charge, the fixed fee alone could eat the whole margin and lose money. So I sell only the 10-game pack: one fee per $4.90 instead of one per game. I would check my payment provider's exact fee, and if the margin gets too thin, sell bigger packs or raise the price.
