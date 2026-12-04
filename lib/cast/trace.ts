// Module 6, Step 4: send each commentator line to Langfuse, so you can see
// what the commentator costs. The app calls traceLine() on the server after
// every line, with its tokens, cost and timing in `line`, and sends (flushes)
// to Langfuse after it.
//
// The rules are in specs/module-6/spec.md, section 3. In Langfuse:
// - one broadcast (one viewer, one game) is one TRACE, named "broadcast",
//   with the broadcast id as its session id;
// - each commentator line is one GENERATION in it, named "commentary-line",
//   with the model, tokens, cost, latency and metadata.
import { propagateAttributes, startObservation } from "@langfuse/tracing";
import { isLangfuseConfigured, traceParent } from "@/lib/ai/langfuse";
import type { TracedLine } from "@/lib/live/report";

export async function traceLine(line: TracedLine): Promise<void> {
  // No keys: send nothing. The commentator works the same.
  if (!isLangfuseConfigured()) return;

  // The same trace for every line of this broadcast, even across requests.
  const parentSpanContext = await traceParent(line.broadcastId);

  propagateAttributes(
    { sessionId: line.broadcastId, traceName: "broadcast" },
    () => {
      const generation = startObservation(
        "commentary-line",
        {
          model: line.model,
          input: line.update,
          output: line.transcript,
          // Langfuse shows startTime to completionStartTime as the latency.
          ...(line.firstAudioAt !== null
            ? { completionStartTime: new Date(line.firstAudioAt) }
            : {}),
          usageDetails: { ...line.tokens },
          costDetails: { ...line.cost },
          metadata: {
            gameId: line.gameId,
            line: line.line,
            energy: line.energy,
            persona: line.persona,
            voice: line.voice,
            latencyMs: line.latencyMs,
            audioSeconds: line.audioSeconds,
          },
        },
        {
          asType: "generation",
          startTime: new Date(line.sentAt),
          parentSpanContext,
        },
      );
      generation.end(new Date(line.endedAt));
    },
  );
  // No flush here: recordUsage() flushes after the reply.
}
