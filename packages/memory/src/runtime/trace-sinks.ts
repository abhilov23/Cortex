import type { TraceRecord, TraceSink } from "@cortex/core";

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
