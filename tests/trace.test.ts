// @vitest-environment node
// traceLine() with a fake Langfuse: it records each call, sends nothing,
// and needs no keys and no network.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TracedLine } from "@/lib/live/report";

type Call = {
  name: string;
  attributes: Record<string, unknown>;
  options: {
    asType?: string;
    startTime?: Date;
    parentSpanContext?: { traceId: string; spanId: string };
  };
  trace: Record<string, unknown>;
  endTime?: Date;
};

const fake = vi.hoisted(() => ({
  calls: [] as Call[],
  current: {} as Record<string, unknown>,
}));

vi.mock("@langfuse/tracing", async () => {
  const { createHash } = await import("node:crypto");
  return {
    createTraceId: async (seed: string) =>
      createHash("sha256").update(seed).digest("hex").slice(0, 32),
    propagateAttributes: <T>(params: Record<string, unknown>, fn: () => T) => {
      const before = fake.current;
      fake.current = { ...before, ...params };
      try {
        return fn();
      } finally {
        fake.current = before;
      }
    },
    startObservation: (
      name: string,
      attributes: Record<string, unknown>,
      options: Call["options"],
    ) => {
      const call: Call = {
        name,
        attributes,
        options,
        trace: { ...fake.current },
      };
      fake.calls.push(call);
      return { end: (t?: Date) => void (call.endTime = t) };
    },
  };
});

const { traceLine } = await import("@/lib/cast/trace");

function tracedLine(broadcastId: string, line: number): TracedLine {
  return {
    broadcastId,
    gameId: "r01-s01",
    line,
    kind: "play",
    energy: "HUGE",
    update: `[HUGE MOMENT, go wild] Bot 4 and Bot 1, line ${line}.`,
    transcript: "What a swing!",
    usage: { promptTokenCount: 500, responseTokenCount: 150 },
    sentAt: "2026-12-01T10:00:00.000Z",
    firstAudioAt: "2026-12-01T10:00:00.850Z",
    endedAt: "2026-12-01T10:00:06.000Z",
    latencyMs: 850,
    audioSeconds: 6,
    model: "gemini-3.8-live",
    voice: "Fenrir",
    persona: "Rocket Rhonda",
    tokens: {
      input: 500,
      output: 150,
      total: 650,
      input_text: 300,
      input_audio: 200,
      output_text: 0,
      output_audio: 150,
      thoughts: 0,
    },
    cost: { input: 0.001, output: 0.002, total: 0.003 },
  };
}

describe("traceLine", () => {
  beforeEach(() => {
    fake.calls.length = 0;
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "pk-lf-test");
    vi.stubEnv("LANGFUSE_SECRET_KEY", "sk-lf-test");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("sends nothing without the keys", async () => {
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "");
    vi.stubEnv("LANGFUSE_SECRET_KEY", "");
    await traceLine(tracedLine("b-1", 2));
    expect(fake.calls).toHaveLength(0);
  });

  it("records one commentary-line generation with the model, text, tokens, cost and metadata", async () => {
    const line = tracedLine("b-1", 2);
    await traceLine(line);
    expect(fake.calls).toHaveLength(1);
    const [call] = fake.calls;
    expect(call.name).toBe("commentary-line");
    expect(call.options.asType).toBe("generation");
    expect(call.attributes).toMatchObject({
      model: "gemini-3.8-live",
      input: line.update,
      output: line.transcript,
      usageDetails: line.tokens,
      costDetails: line.cost,
      metadata: {
        gameId: "r01-s01",
        line: 2,
        energy: "HUGE",
        persona: "Rocket Rhonda",
        voice: "Fenrir",
        latencyMs: 850,
        audioSeconds: 6,
      },
    });
  });

  it("puts the line in its broadcast's trace, with the session id and trace name", async () => {
    await traceLine(tracedLine("b-1", 2));
    await traceLine(tracedLine("b-1", 3));
    await traceLine(tracedLine("b-2", 2));
    const [a, b, c] = fake.calls;
    expect(a.options.parentSpanContext?.traceId).toBeTruthy();
    expect(b.options.parentSpanContext?.traceId).toBe(
      a.options.parentSpanContext?.traceId,
    );
    expect(c.options.parentSpanContext?.traceId).not.toBe(
      a.options.parentSpanContext?.traceId,
    );
    expect(a.trace).toEqual({ sessionId: "b-1", traceName: "broadcast" });
    expect(c.trace).toEqual({ sessionId: "b-2", traceName: "broadcast" });
  });

  it("starts at sentAt, marks the first audio and ends at endedAt", async () => {
    await traceLine(tracedLine("b-1", 2));
    const [call] = fake.calls;
    const start = call.options.startTime!.getTime();
    const first = (call.attributes.completionStartTime as Date).getTime();
    expect(first - start).toBe(850);
    expect(call.endTime?.toISOString()).toBe("2026-12-01T10:00:06.000Z");
  });

  it("leaves out the first-audio time when no audio came", async () => {
    await traceLine({
      ...tracedLine("b-1", 2),
      firstAudioAt: null,
      latencyMs: null,
    });
    expect(fake.calls[0].attributes).not.toHaveProperty("completionStartTime");
  });
});
