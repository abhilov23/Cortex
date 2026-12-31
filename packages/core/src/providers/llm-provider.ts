export interface LLMGenerateOptions {
  system?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

export interface LLMGenerateResult {
  text: string;
  model: string;
  provider: string;
  inputTokens?: number;
  outputTokens?: number;
  costUsd?: number;
  latencyMs: number;
}

export interface LLMProvider {
  readonly name: string;
  readonly model: string;
  generate(
    prompt: string,
    options?: LLMGenerateOptions,
  ): Promise<LLMGenerateResult>;
}
