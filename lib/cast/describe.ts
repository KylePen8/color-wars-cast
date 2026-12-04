// Module 6, Step 2: what the live commentator is told. Each time it finishes
// a line, the app sums up what happened since (lib/cast/events.ts) and sends
// your text to the commentator, who answers it out loud.
//
// Follows specs/module-6/spec.md section 1. Plain rules, no AI: it picks the
// best one or two facts, names both players, gives the score only when asked,
// and rotates its wording by `update.line` so two lines in a row start
// differently. It reads only `update` and `state`, and only the final and the
// wrap-up read the result, so it cannot spoil the game.
import {
  ENERGY_TAGS,
  type LiveState,
  type LiveUpdate,
} from "@/lib/cast/events";
import type { Side, Standing } from "@/lib/cast/types";

/** The most words an update may have, the tag included. */
export const MAX_WORDS = 60;

const other = (side: Side): Side => (side === "red" ? "blue" : "red");

/** One of `options`, chosen by the line number, so the wording rotates. */
function pick<T>(options: T[], line: number): T {
  const n = options.length;
  return options[((line % n) + n) % n];
}

const squares = (n: number) => `${n} square${n === 1 ? "" : "s"}`;

const times = (n: number) =>
  n === 1 ? "once" : n === 2 ? "twice" : `${n} times`;

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Builds the sentences for one update from the players' names. */
function speaker(update: LiveUpdate, state: LiveState) {
  const { line } = update;
  const red = state.red;
  const blue = state.blue;
  const name = (side: Side) => (side === "red" ? red : blue);

  /** Who is ahead, and by how much, for a gap (red minus blue). */
  const gap = (g: number) =>
    g > 0 ? `${red} up ${g}` : g < 0 ? `${blue} up ${-g}` : "dead level";

  /** "Ada adds 12 squares", "Bo loses 3 squares" or "Ada holds steady". */
  const moves = (side: Side, g: number) =>
    g > 0
      ? `${name(side)} adds ${squares(g)}`
      : g < 0
        ? `${name(side)} loses ${squares(-g)}`
        : `${name(side)} holds steady`;

  const record = (s: Standing | null) =>
    s
      ? `seed ${s.rank}, ${s.w}-${s.d}-${s.l}, ${s.points} points`
      : "no record yet";

  const score = () => {
    const r = state.score.red;
    const b = state.score.blue;
    return pick(
      [
        `It is ${r} for ${red}, ${b} for ${blue}.`,
        `Score: ${red} has ${r}, ${blue} has ${b}.`,
        `${red} has ${r} squares to ${b} for ${blue}.`,
      ],
      line,
    );
  };

  const pregame = () => {
    const { red: rs, blue: bs } = state.stakes;
    const intro = pick(
      [
        `${red} (${record(rs)}) takes red. ${blue} (${record(bs)}) takes blue.`,
        `On red, ${red}: ${record(rs)}. On blue, ${blue}: ${record(bs)}.`,
        `Red is ${red}, ${record(rs)}. Blue is ${blue}, ${record(bs)}.`,
      ],
      line,
    );
    const stakes =
      rs && bs
        ? `Seed ${rs.rank} against seed ${bs.rank}, with rank and points on the line.`
        : "Rank and points are on the line.";
    return [intro, stakes];
  };

  const start = () =>
    pick(
      [
        `The game is on! ${red} plays red, ${blue} plays blue.`,
        `And they are off: ${red} on red, ${blue} on blue.`,
        `Here we go, ${red} against ${blue}, the board wide open.`,
      ],
      line,
    );

  const comeback = (c: NonNullable<LiveUpdate["comeback"]>) => {
    const s = name(c.side);
    const o = name(other(c.side));
    return pick(
      [
        `What a comeback! ${s} was ${squares(c.behind)} behind ${o} and now leads.`,
        `${s} erases a ${c.behind}-square hole and goes past ${o}!`,
        `From ${squares(c.behind)} down, ${s} roars back in front of ${o}!`,
      ],
      line,
    );
  };

  const leadChange = (changes: LiveUpdate["leadChanges"]) => {
    const side = changes[changes.length - 1].side;
    const s = name(side);
    const o = name(other(side));
    const sentence = pick(
      [
        `${s} takes the lead from ${o}.`,
        `New leader: ${s} moves ahead of ${o}.`,
        `${o} loses the lead, and ${s} is in front.`,
      ],
      line,
    );
    return changes.length > 1
      ? `${sentence} The lead changed ${changes.length} times in that stretch.`
      : sentence;
  };

  const swing = (sw: NonNullable<LiveUpdate["swing"]>) => {
    const s = name(sw.side);
    const o = name(other(sw.side));
    return pick(
      [
        `${s} moves the gap by ${squares(sw.amount)} in a few turns against ${o}.`,
        `A ${sw.amount}-square swing for ${s} in just a few turns, and ${o} feels it.`,
        `In a hurry, ${s} pulls ${squares(sw.amount)} out of the gap on ${o}.`,
      ],
      line,
    );
  };

  const gained = () =>
    pick(
      [
        `${moves("red", update.gained.red)} and ${moves("blue", update.gained.blue)}.`,
        `Since the last look, ${moves("red", update.gained.red)}, and ${moves("blue", update.gained.blue)}.`,
        `On the board, ${moves("blue", update.gained.blue)} while ${moves("red", update.gained.red)}.`,
      ],
      line,
    );

  const gapThenNow = () => {
    const now = state.score.red - state.score.blue;
    return `The gap was ${gap(update.gapThen)}, now ${gap(now)}.`;
  };

  const flipsAndBombs = () => {
    const parts: string[] = [];
    if (update.flipped > 0)
      parts.push(`${squares(update.flipped)} changed color`);
    if (update.bombs > 0)
      parts.push(
        `${update.bombs} bomb${update.bombs === 1 ? "" : "s"} went off`,
      );
    return parts.length > 0 ? `On the board, ${parts.join(" and ")}.` : null;
  };

  /** Stories from the running stats, for an update with nothing new. */
  const stories = () => {
    const out: string[] = [];
    const st = state.stalled;
    if (st)
      out.push(
        `${name(st.side)} has not added a square in ${st.turns} turns, and ${name(other(st.side))} keeps painting.`,
      );
    const m = state.momentum;
    out.push(`Lately ${red} has ${squares(m.red)} to ${m.blue} for ${blue}.`);
    const ll = state.longestLead;
    if (ll)
      out.push(
        `${name(ll.side)} has led ${name(other(ll.side))} for as long as ${ll.turns} turns in a row.`,
      );
    const bs = state.biggestSwing;
    if (bs)
      out.push(
        `The biggest swing so far is ${squares(bs.amount)} for ${name(bs.side)} against ${name(other(bs.side))}.`,
      );
    out.push(
      state.leadChanges > 0
        ? `${red} and ${blue} have traded the lead ${times(state.leadChanges)}.`
        : `${red} and ${blue} have not swapped the lead yet.`,
    );
    out.push(
      `${state.painted}% of the board is painted, with ${red} and ${blue} still pushing.`,
    );
    const left = state.lastTurn - state.turn;
    out.push(`${left} turns to go between ${red} and ${blue}.`);
    return out;
  };

  /** Only for the final and the wrap-up: who won, from the official result. */
  const result = (kind: "final" | "postgame") => {
    const winner = state.result?.winner ?? null;
    if (winner === "red" || winner === "blue") {
      const w = name(winner);
      const l = name(other(winner));
      return kind === "final"
        ? pick(
            [
              `It is over! ${w} wins against ${l}.`,
              `That is the game: ${w} beats ${l}.`,
              `${w} has won it, and ${l} falls short.`,
            ],
            line,
          )
        : pick(
            [
              `That is a wrap: ${w} won against ${l}.`,
              `So ${w} takes this one over ${l}.`,
              `Looking back, ${w} got the better of ${l}.`,
            ],
            line,
          );
    }
    if (winner === "draw")
      return `It is over, and ${red} and ${blue} finish level: a draw.`;
    return `It is over between ${red} and ${blue}.`;
  };

  /** One fact about how the game went, for the wrap-up. */
  const recap = () => {
    const bs = state.biggestSwing;
    if (bs)
      return `The biggest swing was ${squares(bs.amount)} for ${name(bs.side)}.`;
    if (state.leadChanges > 0)
      return `The lead changed hands ${times(state.leadChanges)}.`;
    const ll = state.longestLead;
    if (ll) return `${name(ll.side)} led for ${ll.turns} turns in a row.`;
    return null;
  };

  return {
    score,
    pregame,
    start,
    comeback,
    leadChange,
    swing,
    gained,
    gapThenNow,
    flipsAndBombs,
    stories,
    result,
    recap,
  };
}

/**
 * One short update about `update`, in plain English, starting with its
 * energy tag. Uses only `update` and `state` (what has happened so far).
 */
export function describeUpdate(update: LiveUpdate, state: LiveState): string {
  const say = speaker(update, state);
  // `required` always goes in. `extra` is dropped first if it runs long.
  const required: string[] = [];
  const extra: string[] = [];

  switch (update.kind) {
    case "pregame":
      required.push(...say.pregame());
      break;
    case "start":
      required.push(say.start());
      break;
    case "final":
    case "postgame": {
      required.push(say.result(update.kind));
      const fact = update.kind === "postgame" ? say.recap() : null;
      if (fact) extra.push(fact);
      break;
    }
    case "play": {
      const { comeback, leadChanges, swing, gained } = update;
      if (comeback) required.push(say.comeback(comeback));
      else if (leadChanges.length > 0)
        required.push(say.leadChange(leadChanges));
      if (swing) required.push(say.swing(swing));
      const flips = say.flipsAndBombs();
      if (required.length === 0) {
        if (gained.red !== 0 || gained.blue !== 0) {
          required.push(say.gained());
          extra.push(say.gapThenNow());
        } else if (flips) {
          required.push(`${flips} ${state.red} and ${state.blue} trade blows.`);
        } else {
          // Nothing new: tell a story from the running stats.
          const stories = say.stories();
          required.push(pick(stories, update.line));
          extra.push(
            pick(
              stories,
              update.line + Math.max(2, Math.floor(stories.length / 2)),
            ),
          );
        }
      }
      if (flips && !required.some((s) => s.startsWith(flips)))
        extra.unshift(flips);
      break;
    }
  }

  const tag = ENERGY_TAGS[update.energy];
  const scoreLine = update.showScore ? [say.score()] : [];
  const build = (parts: string[]) =>
    [tag, ...required, ...scoreLine, ...parts].join(" ");

  // Drop extras from the end until it fits; then, as a last resort, trim.
  const kept = [...extra];
  let text = build(kept);
  while (wordCount(text) > MAX_WORDS && kept.length > 0) {
    kept.pop();
    text = build(kept);
  }
  if (wordCount(text) > MAX_WORDS)
    text = text.split(/\s+/).slice(0, MAX_WORDS).join(" ");
  return text;
}
