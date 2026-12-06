import { generateText, Output } from "ai";
import { z } from "zod";

export interface AiGatewayCheck {
  ok: boolean;
  model: string;
  latencyMs: number;
  auth: "api-key" | "oidc" | "none";
  error?: string;
}

/**
 * Makes one tiny structured-output call through the Vercel AI Gateway, with the
 * same model and the same Output.object path the essay grader uses, so a
 * passing check means essay grading can reach the model.
 */
export async function checkAiGateway(oidcHeader: string | null): Promise<AiGatewayCheck> {
  const model = process.env.AI_GATEWAY_MODEL ?? "google/gemini-2.5-flash";
  const auth = process.env.AI_GATEWAY_API_KEY
    ? "api-key"
    : process.env.VERCEL_OIDC_TOKEN || oidcHeader
      ? "oidc"
      : "none";
  const started = Date.now();

  try {
    const { output } = await generateText({
      model,
      output: Output.object({ schema: z.object({ status: z.enum(["ok"]) }) }),
      prompt: 'Return {"status":"ok"}.',
      maxOutputTokens: 200,
    });
    return {
      ok: output.status === "ok",
      model,
      latencyMs: Date.now() - started,
      auth,
    };
  } catch (error) {
    return {
      ok: false,
      model,
      latencyMs: Date.now() - started,
      auth,
      // eslint-disable-next-line no-control-regex
      error: (error instanceof Error ? error.message : String(error)).replace(/\u001b\[\d+m/g, "").trim(),
    };
  }
}
