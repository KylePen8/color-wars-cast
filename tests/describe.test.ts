// @vitest-environment node
import { describe, expect, it } from "vitest";
import { MAX_WORDS, describeUpdate } from "@/lib/cast/describe";
import {
  ENERGY_TAGS,
  postgameUpdate,
  pregameUpdate,
  stateAt,
  summarizeSince,
  type LiveUpdate,
} from "@/lib/cast/events";
import { sampleGameData } from "@/lib/cast/game";
import { fakeGame } from "./helpers/game";

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const body = (s: string) => s.replace(/^\[[^\]]*\]\s*/, "");
const opening = (s: string) => body(s).split(/\s+/).slice(0, 3).join(" ");
const RESULT_WORDS = /\bwins?\b|\bwon\b|\bfinal\b|\bbeats?\b/i;

/** Red pulls away, then blue storms back: a comeback, lead change and swing. */
function comebackGame(winner: "red" | "blue" | "draw" = "blue") {
  const scores: [number, number][] = [];
  for (let i = 0; i < 60; i++) scores.push([5 + i, 5]);
  for (let i = 0; i < 60; i++) scores.push([65, 5 + i * 2]);
  for (let i = 0; i < 40; i++) scores.push([65 + i, 125 + i]);
  return {
    ...fakeGame(scores, { winner, reason: "territory" }),
    stakes: {
      red: { rank: 2, points: 30, w: 10, d: 0, l: 3 },
      blue: { rank: 5, points: 21, w: 7, d: 0, l: 6 },
    },
  };
}

describe("describeUpdate", () => {
  it("starts with the energy tag, names both players and stays under 60 words on every kind", () => {
    const game = comebackGame();
    const last = game.turns.length - 1;
    const cases: [LiveUpdate, number][] = [
      [pregameUpdate(game), 0],
      [summarizeSince(game, 0, 0, 2), 0],
      [summarizeSince(game, 0, 40, 3), 40],
      [summarizeSince(game, 59, 118, 4), 118],
      [summarizeSince(game, 130, 130, 5), 130],
      [summarizeSince(game, 130, last, 6), last],
      [postgameUpdate(game, 7), last],
    ];
    for (const [update, i] of cases) {
      const text = describeUpdate(update, stateAt(game, i));
      expect(text.startsWith(ENERGY_TAGS[update.energy] + " ")).toBe(true);
      expect(words(text)).toBeLessThanOrEqual(MAX_WORDS);
      expect(body(text)).not.toMatch(/[{}[\]]/);
      expect(text).toContain("Ada");
      expect(text).toContain("Bo");
    }
  });

  it("calls the comeback with how far behind, and the swing with its number", () => {
    const game = comebackGame();
    const update = summarizeSince(game, 59, 118, 4);
    expect(update.comeback).not.toBeNull();
    expect(update.swing).not.toBeNull();
    const text = describeUpdate(update, stateAt(game, 118));
    expect(text).toContain(String(update.comeback!.behind));
    expect(text).toContain(String(update.swing!.amount));
  });

  it("gives the score only when showScore is true", () => {
    const game = comebackGame();
    const quiet = { ...summarizeSince(game, 130, 140, 4), showScore: false };
    const state = stateAt(game, 140);
    expect(describeUpdate(quiet, state)).not.toMatch(
      /Score:|It is \d|squares to/,
    );
    const scored = describeUpdate({ ...quiet, showScore: true }, state);
    expect(scored).toContain(String(state.score.red));
    expect(scored).toContain(String(state.score.blue));
  });

  it("gives both records and the stakes before the game", () => {
    const game = comebackGame();
    const text = describeUpdate(pregameUpdate(game), stateAt(game, 0));
    expect(text).toContain("10-0-3");
    expect(text).toContain("7-0-6");
    expect(text).toMatch(/seed 2/i);
    expect(text).toMatch(/seed 5/i);
  });

  it("copes with a player who has no record", () => {
    const game = fakeGame([[5, 5]]);
    const text = describeUpdate(pregameUpdate(game), stateAt(game, 0));
    expect(text).toContain("no record yet");
  });

  it("tells a story from the running stats when nothing is new, and rotates it", () => {
    const game = comebackGame();
    const a = describeUpdate(
      summarizeSince(game, 130, 130, 5),
      stateAt(game, 130),
    );
    const b = describeUpdate(
      summarizeSince(game, 130, 130, 6),
      stateAt(game, 130),
    );
    expect(opening(a)).not.toBe(opening(b));
  });

  it("starts two lines in a row differently, on the real sample game", () => {
    const game = sampleGameData();
    const last = game.turns.length - 1;
    let previous = "";
    let from = 0;
    let line = 2;
    for (let to = 0; to <= last; to = Math.min(last, to + 70)) {
      const text = describeUpdate(
        summarizeSince(game, from, to, line),
        stateAt(game, to),
      );
      expect(words(text)).toBeLessThanOrEqual(MAX_WORDS);
      expect(opening(text)).not.toBe(previous);
      previous = opening(text);
      from = to;
      line++;
      if (to === last) break;
    }
  });

  it("says who won only on the final and the wrap-up", () => {
    const game = comebackGame("blue");
    const last = game.turns.length - 1;
    for (let line = 2; line < 8; line++) {
      const to = 20 * line;
      const text = describeUpdate(
        summarizeSince(game, to - 20, to, line),
        stateAt(game, to),
      );
      expect(text).not.toMatch(RESULT_WORDS);
    }
    const final = describeUpdate(
      summarizeSince(game, 140, last, 8),
      stateAt(game, last),
    );
    expect(final).toMatch(/\bwins?\b|\bwon\b|\bover\b|\bbeats?\b|\bgame\b/i);
    expect(final).toContain("Bo");
    const wrap = describeUpdate(postgameUpdate(game, 9), stateAt(game, last));
    expect(wrap).toMatch(/Bo (won|takes|got)/);
  });

  it("calls a draw a draw", () => {
    const game = comebackGame("draw");
    const last = game.turns.length - 1;
    const text = describeUpdate(postgameUpdate(game, 9), stateAt(game, last));
    expect(text).toMatch(/draw/);
    expect(text).not.toMatch(/\bwon\b/);
  });
});
