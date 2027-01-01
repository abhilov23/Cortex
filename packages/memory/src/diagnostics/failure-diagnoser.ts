import type {
  ContextTrace,
  FormationTrace,
  Memory,
  MemoryScope,
  MemoryStore,
  RetrievalTrace,
  Retriever,
} from "@abhilov/cortex-core";

export type PipelineStage =
  | "formation"
  | "storage"
  | "lifecycle"
  | "retrieval"
  | "ranking"
  | "context"
  | "model"
  | "none";

export interface StageDiagnosticCheck {
  stage: Exclude<PipelineStage, "none">;
  status: "pass" | "fail" | "skipped";
  evidence: string;
}

export interface DiagnosisRequest {
  query: string;
  expectedTerm: string;
  scope: MemoryScope;
  store: MemoryStore;
  retriever: Retriever;
  limit?: number;
  asOf?: Date;
  formationTrace?: FormationTrace;
  retrievalTrace?: RetrievalTrace;
  contextTrace?: ContextTrace;
  modelOutput?: string;
}

export interface DiagnosisReport {
  failedStage: PipelineStage;
  summary: string;
  checks: StageDiagnosticCheck[];
  matchedMemory?: Memory;
  suggestions: string[];
}

function matchesTerm(text: string, term: string): boolean {
  return text.toLowerCase().includes(term.trim().toLowerCase());
}

export async function diagnosePipelineFailure(
  request: DiagnosisRequest,
): Promise<DiagnosisReport> {
  const term = request.expectedTerm.trim();
  const checks: StageDiagnosticCheck[] = [];
  const suggestions: string[] = [];

  if (!term) {
    return {
      failedStage: "none",
      summary: "Provide an expected phrase or memory term to diagnose.",
      checks,
      suggestions: ["Enter a keyword or phrase from the expected memory."],
    };
  }

  // Stage 1: Formation
  if (request.formationTrace) {
    const formed = request.formationTrace.candidates.find((c) =>
      matchesTerm(c.content, term),
    );
    if (formed && formed.decision === "skip" && !formed.duplicateOfMemoryId) {
      checks.push({
        stage: "formation",
        status: "fail",
        evidence: `Candidate "${formed.content}" was skipped during formation: ${formed.reason}`,
      });
      return {
        failedStage: "formation",
        summary: `Expected fact "${term}" was rejected during memory formation.`,
        checks,
        suggestions: [
          "Lower minImportance/minConfidence thresholds or adjust formation rules.",
          "Inspect the original input phrasing (questions, greetings, or short lines are skipped).",
        ],
      };
    }
    checks.push({
      stage: "formation",
      status: "pass",
      evidence: formed
        ? `Matched formation candidate (${formed.decision}).`
        : "No formation rejection recorded for expected term.",
    });
  } else {
    checks.push({
      stage: "formation",
      status: "skipped",
      evidence: "No formationTrace supplied.",
    });
  }

  // Stage 2: Storage (check across all scopes to detect scope mismatch!)
  const allMemories = await request.store.list({});
  const scopedMemories = await request.store.list({
    organizationId: request.scope.organizationId,
    applicationId: request.scope.applicationId,
    namespace: request.scope.namespace,
    userId: request.scope.userId,
    agentId: request.scope.agentId,
    sessionId: request.scope.sessionId,
  });

  const matchInScope = scopedMemories.find((m) => matchesTerm(m.content, term));
  if (!matchInScope) {
    const matchElsewhere = allMemories.find((m) =>
      matchesTerm(m.content, term),
    );
    if (matchElsewhere) {
      checks.push({
        stage: "storage",
        status: "fail",
        evidence: `Memory "${matchElsewhere.id}" exists in a different scope (${JSON.stringify(matchElsewhere.scope)}) than query scope (${JSON.stringify(request.scope)}).`,
      });
      return {
        failedStage: "storage",
        summary: `Expected memory exists, but under a different scope.`,
        checks,
        matchedMemory: matchElsewhere,
        suggestions: [
          "Verify namespace, userId, agentId, and sessionId match between remember() and recall().",
        ],
      };
    }

    checks.push({
      stage: "storage",
      status: "fail",
      evidence: `No stored memory contains "${term}".`,
    });
    return {
      failedStage: "storage",
      summary: `Expected fact "${term}" is not present in storage.`,
      checks,
      suggestions: [
        "Confirm remember() ran and was not rejected by formation or deleted via forget()/TTL purge.",
      ],
    };
  }

  checks.push({
    stage: "storage",
    status: "pass",
    evidence: `Found memory "${matchInScope.id}" in active query scope.`,
  });

  // Stage 3: Lifecycle / Temporal Validity
  const status = matchInScope.status ?? "active";
  const expired =
    matchInScope.expiresAt && matchInScope.expiresAt.getTime() <= Date.now();
  const recallable =
    status === "active" || status === "reinforced" || status === "consolidated";
  if (!request.asOf && (!recallable || expired)) {
    const reason = expired
      ? `Memory TTL expired at ${matchInScope.expiresAt!.toISOString()}.`
      : `Memory status is "${status}"${matchInScope.supersededBy ? ` (superseded by ${matchInScope.supersededBy})` : ""}.`;
    checks.push({
      stage: "lifecycle",
      status: "fail",
      evidence: reason,
    });
    return {
      failedStage: "lifecycle",
      summary: `Memory "${matchInScope.id}" was excluded by lifecycle state (${status}).`,
      checks,
      matchedMemory: matchInScope,
      suggestions: [
        status === "superseded"
          ? `Inspect replacement memory "${matchInScope.supersededBy}" or pass asOf for historical lookup.`
          : "Restore/recreate the memory or tune decay/TTL thresholds.",
      ],
    };
  }

  checks.push({
    stage: "lifecycle",
    status: "pass",
    evidence:
      (matchInScope.conflictsWith?.length ?? 0) > 0
        ? `Memory is active but has unresolved conflict(s): ${matchInScope.conflictsWith!.join(", ")}.`
        : `Memory status is "${status}".`,
  });

  // Stage 4 & 5: Retrieval & Ranking
  const trace =
    request.retrievalTrace ??
    (
      await request.retriever.retrieve({
        query: request.query,
        scope: request.scope,
        limit: request.limit ?? 5,
        asOf: request.asOf,
      })
    ).trace;

  const candidateTrace = trace.candidates.find(
    (c) => c.memoryId === matchInScope.id,
  );
  if (!candidateTrace) {
    checks.push({
      stage: "retrieval",
      status: "fail",
      evidence: `Memory "${matchInScope.id}" was not returned in retrieval trace candidates.`,
    });
    return {
      failedStage: "retrieval",
      summary: `Memory "${matchInScope.id}" was filtered out before ranking.`,
      checks,
      matchedMemory: matchInScope,
      suggestions: ["Check temporal asOf bounds and scope filters."],
    };
  }

  if (!candidateTrace.selected) {
    const top = trace.candidates[0];
    checks.push({
      stage: "retrieval",
      status: "pass",
      evidence: `Candidate was evaluated (finalScore ${candidateTrace.finalScore.toFixed(2)}, rank #${candidateTrace.rank}).`,
    });
    checks.push({
      stage: "ranking",
      status: "fail",
      evidence: `Rejected at rank #${candidateTrace.rank} (score ${candidateTrace.finalScore.toFixed(2)}) vs top rank #1 (score ${top?.finalScore.toFixed(2) ?? "?"}). Reason: ${candidateTrace.reason}`,
    });
    return {
      failedStage: "ranking",
      summary: `Memory "${matchInScope.id}" ranked too low (#${candidateTrace.rank}) for limit ${request.limit ?? 5}.`,
      checks,
      matchedMemory: matchInScope,
      suggestions: [
        "Switch strategy to hybrid/semantic if query uses paraphrases.",
        "Increase retrieval limit, resolve conflicting flags, or tune ranking weights.",
      ],
    };
  }

  checks.push({
    stage: "retrieval",
    status: "pass",
    evidence: `Retrieved and selected at rank #${candidateTrace.rank} (finalScore ${candidateTrace.finalScore.toFixed(2)}).`,
  });
  checks.push({
    stage: "ranking",
    status: "pass",
    evidence: `Remained within top ${trace.selectedCount} selected results.`,
  });

  // Stage 6: Context Construction
  if (request.contextTrace) {
    const ctxItem = request.contextTrace.items.find(
      (item) => item.memoryId === matchInScope.id,
    );
    if (ctxItem && !ctxItem.injected) {
      checks.push({
        stage: "context",
        status: "fail",
        evidence: `Selected in retrieval, then dropped from context: ${ctxItem.reason}`,
      });
      return {
        failedStage: "context",
        summary: `Memory "${matchInScope.id}" was dropped during context construction.`,
        checks,
        matchedMemory: matchInScope,
        suggestions: [
          "Increase tokenBudget, lower minScore, enable compression, or disable near-duplicate suppression.",
        ],
      };
    }
    checks.push({
      stage: "context",
      status: "pass",
      evidence: ctxItem
        ? `Injected into model context (${ctxItem.estimatedTokens} tokens).`
        : "Not flagged as dropped in context trace.",
    });
  } else {
    checks.push({
      stage: "context",
      status: "skipped",
      evidence: "No contextTrace supplied.",
    });
  }

  // Stage 7: Model Output
  if (request.modelOutput !== undefined) {
    if (!matchesTerm(request.modelOutput, term)) {
      checks.push({
        stage: "model",
        status: "fail",
        evidence: `Expected fact "${term}" was retrieved and injected into context, but missing from model output.`,
      });
      return {
        failedStage: "model",
        summary:
          "Memory pipeline succeeded; the failure originated in model generation or instruction following.",
        checks,
        matchedMemory: matchInScope,
        suggestions: [
          "Strengthen system prompt grounding instructions.",
          "Test a stronger model or lower temperature.",
        ],
      };
    }
    checks.push({
      stage: "model",
      status: "pass",
      evidence: `Model output includes "${term}".`,
    });
  } else {
    checks.push({
      stage: "model",
      status: "skipped",
      evidence: "No modelOutput supplied.",
    });
  }

  return {
    failedStage: "none",
    summary: `Memory "${matchInScope.id}" passed every inspected pipeline stage.`,
    checks,
    matchedMemory: matchInScope,
    suggestions: [],
  };
}
