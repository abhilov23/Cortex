import type { Cortex, MemoryInput, RememberResult } from "@abhilov/cortex-core";

export interface AsyncQueueFlushResult {
  processed: number;
  succeeded: number;
  failed: number;
  results: RememberResult[];
  errors: Array<{ input: MemoryInput; message: string }>;
}

export class AsyncMemoryQueue {
  private pending: MemoryInput[] = [];

  constructor(private readonly cortex: Cortex) {}

  enqueue(input: MemoryInput): void {
    this.pending.push(input);
  }

  get size(): number {
    return this.pending.length;
  }

  async flush(): Promise<AsyncQueueFlushResult> {
    const batch = this.pending.splice(0, this.pending.length);
    const results: RememberResult[] = [];
    const errors: Array<{ input: MemoryInput; message: string }> = [];

    for (const input of batch) {
      try {
        results.push(await this.cortex.remember(input));
      } catch (error) {
        errors.push({
          input,
          message:
            error instanceof Error ? error.message : "Unknown queue error.",
        });
      }
    }

    return {
      processed: batch.length,
      succeeded: results.length,
      failed: errors.length,
      results,
      errors,
    };
  }
}
