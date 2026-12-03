import {
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  streamResponse,
  type ResponsesInputItem,
} from "@lovable.dev/ai-gateway";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { buildSetupAssistantPrompt } from "@/lib/setup-knowledge";

const requestSchema = z.object({
  language: z.enum(["de", "en"]).default("de"),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1500),
      }),
    )
    .min(1)
    .max(20),
});

function formatGatewayError(err: unknown, language: "de" | "en"): { status: number; message: string } {
  if (err instanceof PaymentRequiredError) {
    return {
      status: 402,
      message:
        language === "en"
          ? "The help assistant is temporarily paused because workspace credits are exhausted. You can still forward your question to the developer below."
          : "Der Hilfe-Assistent ist vorübergehend pausiert (Guthaben aufgebraucht). Du kannst deine Frage aber direkt darunter an den Entwickler weiterleiten.",
    };
  }
  if (err instanceof RateLimitError) {
    return {
      status: 429,
      message:
        language === "en"
          ? "Too many questions right now. Please wait a moment and try again."
          : "Gerade sind sehr viele Anfragen aktiv. Bitte warte einen kurzen Moment und versuch es erneut.",
    };
  }
  if (err instanceof GatewayError) {
    return {
      status: err.httpStatus && err.httpStatus >= 400 ? err.httpStatus : 502,
      message:
        language === "en"
          ? "The help assistant could not answer right now. You can forward your question to the developer below."
          : "Der Hilfe-Assistent konnte gerade nicht antworten. Du kannst deine Frage direkt darunter an den Entwickler weiterleiten.",
    };
  }
  return {
    status: 500,
    message:
      language === "en"
        ? "Unexpected error while answering. Please try again or forward your question."
        : "Unerwarteter Fehler beim Antworten. Bitte erneut versuchen oder Frage weiterleiten.",
  };
}

export const Route = createFileRoute("/api/setup-assistant")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let parsed: z.infer<typeof requestSchema>;
        try {
          const raw = await request.json();
          const result = requestSchema.safeParse(raw);
          if (!result.success) {
            return Response.json(
              { error: "Invalid request payload" },
              { status: 400 },
            );
          }
          parsed = result.data;
        } catch {
          return Response.json({ error: "Invalid JSON body" }, { status: 400 });
        }

        const input: ResponsesInputItem[] = parsed.messages.map((m) =>
          m.role === "user"
            ? { role: "user", content: m.content }
            : {
                role: "assistant",
                content: [{ type: "output_text", text: m.content, annotations: [] }],
              },
        );

        const instructions = buildSetupAssistantPrompt(parsed.language);

        let gatewayStream;
        try {
          gatewayStream = await streamResponse(
            {
              model: "openai/gpt-6-astra",
              instructions,
              input,
              reasoning: { effort: "low" },
            },
            { signal: request.signal },
          );
        } catch (err) {
          console.error("[setup-assistant] stream start failed:", err);
          const { status, message } = formatGatewayError(err, parsed.language);
          return Response.json({ error: message }, { status });
        }

        const encoder = new TextEncoder();
        const sse = new ReadableStream<Uint8Array>({
          async start(controller) {
            const send = (payload: Record<string, unknown>) => {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
            };
            try {
              for await (const event of gatewayStream) {
                if (event.type === "response.output_text.delta" && typeof event.delta === "string") {
                  send({ type: "delta", text: event.delta });
                }
              }
              send({ type: "done" });
            } catch (err) {
              if (!request.signal.aborted) {
                console.error("[setup-assistant] stream error:", err);
                const { message } = formatGatewayError(err, parsed.language);
                send({ type: "error", message });
              }
            } finally {
              controller.close();
            }
          },
        });

        return new Response(sse, {
          status: 200,
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
          },
        });
      },
    },
  },
});