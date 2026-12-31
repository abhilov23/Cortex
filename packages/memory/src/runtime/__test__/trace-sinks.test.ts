import { describe, expect, it, vi } from "vitest";
import { createOtlpTraceSink } from "../trace-sinks";

describe("createOtlpTraceSink", () => {
  it("posts valid OTLP/HTTP JSON resourceSpans with deterministic traceId and attributes", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({}), { status: 200 }),
    );
    const sink = createOtlpTraceSink({
      endpoint: "http://localhost:4318/v1/traces",
      serviceName: "my-agent",
      headers: { "x-otlp-token": "secret" },
      fetchImpl,
    });

    await sink.onTrace({
      id: "tr_1",
      kind: "retrieval",
      timestamp: new Date("2026-12-31T12:00:00.000Z"),
      durationMs: 12.5,
      summary: "Retrieved 3 memories",
      correlationId: "req_abc",
      scope: { namespace: "prod", userId: "u_1", agentId: "a_1" },
      payload: { selectedCount: 3 },
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe("http://localhost:4318/v1/traces");
    expect((init?.headers as Record<string, string>)["x-otlp-token"]).toBe("secret");

    const parsed = JSON.parse(String(init?.body)) as {
      resourceSpans: Array<{
        resource: { attributes: Array<{ key: string; value: { stringValue?: string } }> };
        scopeSpans: Array<{
          spans: Array<{
            traceId: string;
            spanId: string;
            name: string;
            status: { code: number };
            attributes: Array<{ key: string; value: { stringValue?: string; doubleValue?: number } }>;
          }>;
        }>;
      }>;
    };
    const span = parsed.resourceSpans[0]!.scopeSpans[0]!.spans[0]!;
    expect(span.traceId).toMatch(/^[0-9a-f]{32}$/);
    expect(span.spanId).toMatch(/^[0-9a-f]{16}$/);
    expect(span.name).toBe("cortex.retrieval");
    expect(span.status.code).toBe(1);
    expect(
      span.attributes.find((a) => a.key === "cortex.correlation_id")?.value.stringValue,
    ).toBe("req_abc");
    expect(
      span.attributes.find((a) => a.key === "cortex.scope.user_id")?.value.stringValue,
    ).toBe("u_1");
  });
});
