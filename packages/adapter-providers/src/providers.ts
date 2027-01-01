import {
  CortexConfigError,
  CortexProviderError,
  safeParseJson,
  withRetry,
  withTimeout,
  type EmbeddingProvider,
  type FormationCandidateTrace,
  type FormationResult,
  type LLMGenerateOptions,
  type LLMGenerateResult,
  type LLMProvider,
  type MemoryCandidate,
  type MemoryFormer,
  type MemoryInput,
  type MemoryType,
  type ModelCallTracePayload,
  type TraceStore,
} from "@abhilov/cortex-core";

export interface OpenAICompatibleConfig {
  providerName?: string;
  apiKey?: string;
  baseUrl?: string;
  model: string;
  costPer1kInputUsd?: number;
  costPer1kOutputUsd?: number;
  timeoutMs?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
}

export class OpenAICompatibleLLMProvider implements LLMProvider {
  readonly name: string;
  readonly model: string;
  private readonly apiKey?: string;
  private readonly baseUrl: string;
  private readonly costPer1kInputUsd: number;
  private readonly costPer1kOutputUsd: number;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: OpenAICompatibleConfig) {
    if (!config.model?.trim()) {
      throw new CortexConfigError("LLM provider requires a non-empty model.");
    }
    this.name = config.providerName ?? "openai-compatible";
    this.model = config.model.trim();
    this.apiKey = config.apiKey?.trim() || undefined;
    this.baseUrl = (config.baseUrl ?? "https://api.openai.com/v1").replace(/\/+$/, "");
    this.costPer1kInputUsd = config.costPer1kInputUsd ?? 0;
    this.costPer1kOutputUsd = config.costPer1kOutputUsd ?? 0;
    this.timeoutMs = config.timeoutMs ?? 20_000;
    this.maxRetries = config.maxRetries ?? 1;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async generate(
    prompt: string,
    options: LLMGenerateOptions = {},
  ): Promise<LLMGenerateResult> {
    const startedAt = performance.now();
    const messages = [
      ...(options.system ? [{ role: "system", content: options.system }] : []),
      { role: "user", content: prompt },
    ];

    const data = await withRetry(
      async () => {
        const headers: Record<string, string> = {
          "content-type": "application/json",
        };
        if (this.apiKey) headers.authorization = `Bearer ${this.apiKey}`;

        const res = await withTimeout(
          this.fetchImpl(`${this.baseUrl}/chat/completions`, {
            method: "POST",
            headers,
            body: JSON.stringify({
              model: this.model,
              messages,
              temperature: options.temperature ?? 0,
              ...(options.maxTokens !== undefined ? { max_tokens: options.maxTokens } : {}),
            }),
          }),
          options.timeoutMs ?? this.timeoutMs,
          `${this.name} chat/completions`,
        );

        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new CortexProviderError(
            this.name,
            `HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ""}`,
          );
        }
        return (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
          model?: string;
        };
      },
      {
        maxRetries: this.maxRetries,
        shouldRetry: (err) => err instanceof Error && !/HTTP 4\d\d/.test(err.message),
      },
    );

    const inputTokens = data.usage?.prompt_tokens;
    const outputTokens = data.usage?.completion_tokens;
    const costUsd =
      inputTokens !== undefined || outputTokens !== undefined
        ? ((inputTokens ?? 0) / 1000) * this.costPer1kInputUsd +
          ((outputTokens ?? 0) / 1000) * this.costPer1kOutputUsd
        : undefined;

    return {
      text: data.choices?.[0]?.message?.content ?? "",
      model: data.model ?? this.model,
      provider: this.name,
      ...(inputTokens !== undefined ? { inputTokens } : {}),
      ...(outputTokens !== undefined ? { outputTokens } : {}),
      ...(costUsd !== undefined ? { costUsd } : {}),
      latencyMs: performance.now() - startedAt,
    };
  }
}

export interface OpenAICompatibleEmbedderConfig {
  providerName?: string;
  apiKey?: string;
  baseUrl?: string;
  model: string;
  dimensions?: number;
  timeoutMs?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
}

export class OpenAICompatibleEmbedder implements EmbeddingProvider {
  readonly name: string;
  readonly dimensions: number;
  private readonly apiKey?: string;
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: OpenAICompatibleEmbedderConfig) {
    if (!config.model?.trim()) {
      throw new CortexConfigError("Embedder requires a non-empty model.");
    }
    this.name = config.providerName ?? config.model.trim();
    this.dimensions = config.dimensions ?? 1536;
    this.apiKey = config.apiKey?.trim() || undefined;
    this.baseUrl = (config.baseUrl ?? "https://api.openai.com/v1").replace(/\/+$/, "");
    this.model = config.model.trim();
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 1;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async embed(text: string): Promise<number[]> {
    const res = await withRetry(
      async () => {
        const headers: Record<string, string> = {
          "content-type": "application/json",
        };
        if (this.apiKey) headers.authorization = `Bearer ${this.apiKey}`;
        const response = await withTimeout(
          this.fetchImpl(`${this.baseUrl}/embeddings`, {
            method: "POST",
            headers,
            body: JSON.stringify({ model: this.model, input: text }),
          }),
          this.timeoutMs,
          `${this.name} embeddings`,
        );
        if (!response.ok) {
          const body = await response.text().catch(() => "");
          throw new CortexProviderError(
            this.name,
            `HTTP ${response.status}${body ? `: ${body.slice(0, 200)}` : ""}`,
          );
        }
        return (await response.json()) as {
          data?: Array<{ embedding?: number[] }>;
        };
      },
      {
        maxRetries: this.maxRetries,
        shouldRetry: (err) => err instanceof Error && !/HTTP 4\d\d/.test(err.message),
      },
    );

    const vector = res.data?.[0]?.embedding;
    if (!Array.isArray(vector)) {
      throw new CortexProviderError(this.name, "Response missing data[0].embedding vector.");
    }
    return vector;
  }
}

export interface AnthropicConfig {
  apiKey: string;
  model: string;
  baseUrl?: string;
  timeoutMs?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
}

export class AnthropicLLMProvider implements LLMProvider {
  readonly name = "anthropic";
  readonly model: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: AnthropicConfig) {
    if (!config.apiKey?.trim() || !config.model?.trim()) {
      throw new CortexConfigError("AnthropicLLMProvider requires apiKey and model.");
    }
    this.apiKey = config.apiKey.trim();
    this.model = config.model.trim();
    this.baseUrl = (config.baseUrl ?? "https://api.anthropic.com/v1").replace(/\/+$/, "");
    this.timeoutMs = config.timeoutMs ?? 20_000;
    this.maxRetries = config.maxRetries ?? 1;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async generate(
    prompt: string,
    options: LLMGenerateOptions = {},
  ): Promise<LLMGenerateResult> {
    const startedAt = performance.now();
    const data = await withRetry(
      async () => {
        const res = await withTimeout(
          this.fetchImpl(`${this.baseUrl}/messages`, {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "x-api-key": this.apiKey,
              "anthropic-version": "2023-06-01",
            },
            body: JSON.stringify({
              model: this.model,
              max_tokens: options.maxTokens ?? 1024,
              ...(options.system ? { system: options.system } : {}),
              messages: [{ role: "user", content: prompt }],
            }),
          }),
          options.timeoutMs ?? this.timeoutMs,
          "anthropic messages",
        );
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new CortexProviderError(
            "anthropic",
            `HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ""}`,
          );
        }
        return (await res.json()) as {
          content?: Array<{ type?: string; text?: string }>;
          usage?: { input_tokens?: number; output_tokens?: number };
          model?: string;
        };
      },
      {
        maxRetries: this.maxRetries,
        shouldRetry: (err) => err instanceof Error && !/HTTP 4\d\d/.test(err.message),
      },
    );

    const text = (data.content ?? [])
      .filter((part) => part.type === "text" && typeof part.text === "string")
      .map((part) => part.text!)
      .join("");

    return {
      text,
      model: data.model ?? this.model,
      provider: "anthropic",
      ...(data.usage?.input_tokens !== undefined ? { inputTokens: data.usage.input_tokens } : {}),
      ...(data.usage?.output_tokens !== undefined ? { outputTokens: data.usage.output_tokens } : {}),
      latencyMs: performance.now() - startedAt,
    };
  }
}

interface RawLLMCandidate {
  content?: string;
  type?: MemoryType;
  importance?: number;
  confidence?: number;
  decision?: "store" | "skip";
  reason?: string;
}

const VALID_TYPES = new Set<MemoryType>([
  "semantic",
  "episodic",
  "procedural",
  "entity",
]);

export interface LLMMemoryFormerOptions {
  llm: LLMProvider;
  traceStore?: TraceStore;
  minImportance?: number;
  minConfidence?: number;
}

export class LLMMemoryFormer implements MemoryFormer {
  readonly name: string;
  private readonly llm: LLMProvider;
  private readonly traceStore?: TraceStore;
  private readonly minImportance: number;
  private readonly minConfidence: number;

  constructor(options: LLMMemoryFormerOptions) {
    this.llm = options.llm;
    this.traceStore = options.traceStore;
    this.minImportance = options.minImportance ?? 0.4;
    this.minConfidence = options.minConfidence ?? 0.5;
    this.name = `llm:${options.llm.name}:${options.llm.model}`;
  }

  async form(input: MemoryInput): Promise<FormationResult> {
    const startedAt = performance.now();
    const system = [
      "Extract durable agent memories from the user message.",
      "Respond ONLY with valid JSON array of objects:",
      '[{"content":"...","type":"semantic|episodic|procedural|entity","importance":0..1,"confidence":0..1,"decision":"store|skip","reason":"..."}]',
    ].join(" ");

    const res = await this.llm.generate(input.content, {
      system,
      temperature: 0,
      maxTokens: 600,
    });

    if (this.traceStore) {
      const mc: ModelCallTracePayload = {
        provider: res.provider,
        model: res.model,
        promptTokens: res.inputTokens,
        completionTokens: res.outputTokens,
        costUsd: res.costUsd,
        latencyMs: res.latencyMs,
        status: "ok",
      };
      await this.traceStore.record({
        id: `tr_llm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        kind: "model_call",
        timestamp: new Date(),
        durationMs: res.latencyMs,
        correlationId: input.correlationId,
        summary: `LLM formation via ${res.provider}/${res.model} (${res.inputTokens ?? 0}+${res.outputTokens ?? 0} tok).`,
        scope: { ...input.scope },
        payload: mc,
      });
    }

    const parsed = safeParseJson<RawLLMCandidate[]>(res.text);
    if (!parsed.ok || !Array.isArray(parsed.value)) {
      const reason = parsed.ok
        ? "LLM output was not a JSON array."
        : `Malformed LLM JSON: ${parsed.error}`;
      return {
        candidates: [],
        trace: {
          input: input.content,
          candidateCount: 1,
          acceptedCount: 0,
          skippedCount: 1,
          candidates: [
            {
              content: input.content,
              decision: "skip",
              reason,
            },
          ],
          durationMs: performance.now() - startedAt,
        },
      };
    }

    const accepted: MemoryCandidate[] = [];
    const traces: FormationCandidateTrace[] = [];

    for (const raw of parsed.value) {
      const content = typeof raw.content === "string" ? raw.content.trim() : "";
      const type: MemoryType =
        raw.type && VALID_TYPES.has(raw.type) ? raw.type : "semantic";
      const importance = Math.max(0, Math.min(1, Number(raw.importance ?? 0.5)));
      const confidence = Math.max(0, Math.min(1, Number(raw.confidence ?? 0.6)));
      const requestedSkip = raw.decision === "skip";

      if (!content || requestedSkip || importance < this.minImportance || confidence < this.minConfidence) {
        traces.push({
          content: content || "(empty)",
          type,
          importance,
          confidence,
          decision: "skip",
          reason:
            raw.reason ||
            (!content
              ? "Empty candidate content."
              : requestedSkip
                ? "Marked skip by LLM extractor."
                : "Below minImportance/minConfidence threshold."),
        });
        continue;
      }

      accepted.push({ content, type, importance, confidence });
      traces.push({
        content,
        type,
        importance,
        confidence,
        decision: "store",
        reason: raw.reason || `Extracted by ${this.llm.model}.`,
      });
    }

    return {
      candidates: accepted,
      trace: {
        input: input.content,
        candidateCount: traces.length,
        acceptedCount: accepted.length,
        skippedCount: traces.length - accepted.length,
        candidates: traces,
        durationMs: performance.now() - startedAt,
      },
    };
  }
}
