import { afterEach, describe, expect, it } from "vitest";
import { getAiGatewayModel } from "./ai-gateway-check";

describe("getAiGatewayModel", () => {
  const original = process.env.AI_GATEWAY_MODEL;
  afterEach(() => {
    process.env.AI_GATEWAY_MODEL = original;
  });

  it("strips a leading BOM and whitespace", () => {
    process.env.AI_GATEWAY_MODEL = "﻿google/gemini-2.5-flash \n";
    expect(getAiGatewayModel()).toBe("google/gemini-2.5-flash");
  });

  it("falls back to the default when empty", () => {
    process.env.AI_GATEWAY_MODEL = "﻿ ";
    expect(getAiGatewayModel()).toBe("google/gemini-2.5-flash");
  });
});
