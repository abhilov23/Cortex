import type { TraceRecord, TraceSink } from "@abhilov/cortex-core";

export function createJsonlTraceSink(
  writeLine: (line: string) => void = (line) => console.log(line),
): TraceSink {
  return {
    onTrace(record: TraceRecord) {
      const serialized = {
        ...record,
        timestamp: record.timestamp.toISOString(),
      };
      writeLine(JSON.stringify(serialized));
    },
  };
}

export interface WebhookTraceSinkOptions {
  url: string;
  headers?: Record<string, string>;
  fetchImpl?: typeof fetch;
}

export function createWebhookTraceSink(
  options: WebhookTraceSinkOptions,
): TraceSink {
  const fetchImpl = options.fetchImpl ?? fetch;
  return {
    async onTrace(record: TraceRecord) {
      await fetchImpl(options.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...options.headers,
        },
        body: JSON.stringify({
          ...record,
          timestamp: record.timestamp.toISOString(),
        }),
      });
    },
  };
}

export interface OtlpTraceSinkOptions {
  /** OTLP/HTTP JSON traces endpoint, e.g. https://api.honeycomb.io/v1/traces or http://localhost:4318/v1/traces */
  endpoint: string;
  serviceName?: string;
  headers?: Record<string, string>;
  fetchImpl?: typeof fetch;
}

function deterministicHex(seed: string, length: number): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i += 1) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  let out = "";
  while (out.length < length) {
    h1 = Math.imul(h1 ^ (h1 >>> 15), 0x2c1b3c6d) >>> 0;
    h2 = Math.imul(h2 ^ (h2 >>> 13), 0x297a2d39) >>> 0;
    out += h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
  }
  return out.slice(0, length);
}

/**
 * Zero-dependency OpenTelemetry OTLP/HTTP JSON TraceSink.
 * Compatible with Jaeger, Grafana Tempo, Honeycomb, Langfuse, and any OTel Collector.
 */
export function createOtlpTraceSink(options: OtlpTraceSinkOptions): TraceSink {
  const fetchImpl = options.fetchImpl ?? fetch;
  const serviceName = options.serviceName ?? "cortex-agent";

  return {
    async onTrace(record: TraceRecord) {
      const startMs = record.timestamp.getTime();
      const durationMs = Math.max(0, record.durationMs ?? 0);
      const startNano = BigInt(Math.round(startMs)) * 1_000_000n;
      const endNano =
        startNano + BigInt(Math.max(1_000, Math.round(durationMs * 1_000_000)));
      const traceSeed = record.correlationId ?? record.id;
      const traceId = deterministicHex(traceSeed, 32);
      const spanId = deterministicHex(`${traceSeed}:${record.id}`, 16);

      const attributes: Array<{
        key: string;
        value: { stringValue?: string; doubleValue?: number; intValue?: string };
      }> = [
        { key: "cortex.kind", value: { stringValue: record.kind } },
        { key: "cortex.trace_id", value: { stringValue: record.id } },
        { key: "cortex.summary", value: { stringValue: record.summary } },
        { key: "cortex.duration_ms", value: { doubleValue: durationMs } },
      ];

      if (record.correlationId) {
        attributes.push({
          key: "cortex.correlation_id",
          value: { stringValue: record.correlationId },
        });
      }
      if (record.scope?.namespace) {
        attributes.push({
          key: "cortex.scope.namespace",
          value: { stringValue: record.scope.namespace },
        });
      }
      if (record.scope?.userId) {
        attributes.push({
          key: "cortex.scope.user_id",
          value: { stringValue: record.scope.userId },
        });
      }
      if (record.scope?.agentId) {
        attributes.push({
          key: "cortex.scope.agent_id",
          value: { stringValue: record.scope.agentId },
        });
      }
      if (record.error) {
        attributes.push({
          key: "cortex.error",
          value: { stringValue: record.error },
        });
      }

      const body = {
        resourceSpans: [
          {
            resource: {
              attributes: [
                { key: "service.name", value: { stringValue: serviceName } },
                {
                  key: "telemetry.sdk.name",
                  value: { stringValue: "@abhilov/cortex-memory" },
                },
              ],
            },
            scopeSpans: [
              {
                scope: { name: "cortex.runtime" },
                spans: [
                  {
                    traceId,
                    spanId,
                    name: `cortex.${record.kind}`,
                    kind: 1,
                    startTimeUnixNano: startNano.toString(),
                    endTimeUnixNano: endNano.toString(),
                    attributes,
                    status: record.error
                      ? { code: 2, message: record.error }
                      : { code: 1 },
                  },
                ],
              },
            ],
          },
        ],
      };

      await fetchImpl(options.endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...options.headers,
        },
        body: JSON.stringify(body),
      });
    },
  };
}
