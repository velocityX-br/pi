import type { ModelInputModality, ThinkingLevelMap } from "./model-schema.ts";

/**
 * Verified metadata for model families served by OpenCode-configured OpenAI-compatible
 * endpoints (HAI proxy LiteLLM route, Thalamus). Values come from pi's model catalog
 * and from behavior verified against the endpoints: reasoning_effort is accepted and
 * reported back as reasoning tokens, and image_url content parts are forwarded.
 * Unknown model IDs fall back to conservative defaults.
 */

export interface OpenCodeModelMetadata {
	contextWindow: number;
	maxTokens: number;
	reasoning: boolean;
	input: ModelInputModality[];
	thinkingLevelMap?: ThinkingLevelMap;
}

const GPT_EFFORT_LEVELS: ThinkingLevelMap = {
	low: "low",
	medium: "medium",
	high: "high",
	xhigh: "xhigh",
	max: "max",
};

const OPENCODE_MODEL_METADATA: Record<string, OpenCodeModelMetadata> = {
	"gpt-4.1": { contextWindow: 1047576, maxTokens: 32768, reasoning: false, input: ["text", "image"] },
	"gpt-4.1-mini": { contextWindow: 1047576, maxTokens: 32768, reasoning: false, input: ["text", "image"] },
	"gpt-5": {
		contextWindow: 400000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { off: null, minimal: "minimal", ...GPT_EFFORT_LEVELS, xhigh: null, max: null },
	},
	"gpt-5-mini": {
		contextWindow: 400000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { off: null, minimal: "minimal", ...GPT_EFFORT_LEVELS, xhigh: null, max: null },
	},
	"gpt-5.4": {
		contextWindow: 272000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { off: "none", minimal: null, ...GPT_EFFORT_LEVELS, max: null },
	},
	"gpt-5.5": {
		contextWindow: 272000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { off: "none", minimal: null, ...GPT_EFFORT_LEVELS, max: null },
	},
	"gpt-5.6-luna": {
		contextWindow: 272000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { off: "none", minimal: null, ...GPT_EFFORT_LEVELS },
	},
	"gpt-5.6-sol": {
		contextWindow: 272000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { off: "none", minimal: null, ...GPT_EFFORT_LEVELS },
	},
	"gpt-5.6-terra": {
		contextWindow: 272000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { off: "none", minimal: null, ...GPT_EFFORT_LEVELS },
	},
	"gpt-6-astra": {
		contextWindow: 272000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { off: null, minimal: null, ...GPT_EFFORT_LEVELS },
	},
	"gpt-6-luna": {
		contextWindow: 272000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { off: "none", minimal: null, ...GPT_EFFORT_LEVELS },
	},
	"gpt-6.1-sol": {
		contextWindow: 272000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { off: null, minimal: null, ...GPT_EFFORT_LEVELS },
	},
	"claude-haiku-4-5": { contextWindow: 200000, maxTokens: 64000, reasoning: true, input: ["text", "image"] },
	"claude-sonnet-4-5": { contextWindow: 200000, maxTokens: 64000, reasoning: true, input: ["text", "image"] },
	"claude-opus-4-5": { contextWindow: 200000, maxTokens: 64000, reasoning: true, input: ["text", "image"] },
	"claude-sonnet-4-6": {
		contextWindow: 1000000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { max: "max" },
	},
	// The proxy's 1M-context variant of Sonnet 4.6; same limits as the base model.
	"claude-sonnet-4-6[1m]": {
		contextWindow: 1000000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { max: "max" },
	},
	"claude-opus-4-6": {
		contextWindow: 1000000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { max: "max" },
	},
	"claude-opus-4-7": {
		contextWindow: 1000000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { xhigh: "xhigh", max: "max" },
	},
	"claude-opus-4-8": {
		contextWindow: 1000000,
		maxTokens: 128000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { xhigh: "xhigh", max: "max" },
	},
	"gemini-2.5-flash": { contextWindow: 1048576, maxTokens: 65536, reasoning: true, input: ["text", "image"] },
	"gemini-2.5-flash-lite": { contextWindow: 1048576, maxTokens: 65536, reasoning: true, input: ["text", "image"] },
	"gemini-2.5-pro": { contextWindow: 1048576, maxTokens: 65536, reasoning: true, input: ["text", "image"] },
	"gemini-3.1-flash-lite": {
		contextWindow: 1048576,
		maxTokens: 65536,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { off: null, minimal: "minimal", low: "low", medium: "medium", high: "high" },
	},
	"gemini-3.5-flash": {
		contextWindow: 1048576,
		maxTokens: 65536,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { off: null, minimal: "minimal", low: "low", medium: "medium", high: "high" },
	},
	"gemini-3.8-flash": {
		contextWindow: 1000000,
		maxTokens: 64000,
		reasoning: true,
		input: ["text", "image"],
		thinkingLevelMap: { off: null, low: "low", medium: "medium", high: "high" },
	},
};

/** Conservative defaults for model IDs without verified metadata. */
const DEFAULT_METADATA: OpenCodeModelMetadata = {
	contextWindow: 128000,
	maxTokens: 16384,
	reasoning: false,
	input: ["text"],
};

/** IDs of non-chat models the endpoints list alongside their chat models. */
const EMBEDDING_MODEL_PATTERN = /(?:^|[-.])embedding(?:[-.]|$)/iu;

/** Whether an OpenCode-declared model ID is a chat model pi should expose. */
export function isOpenCodeChatModel(modelId: string): boolean {
	return !EMBEDDING_MODEL_PATTERN.test(modelId);
}

/** Metadata for one OpenCode-declared model ID, falling back for unknown IDs. */
export function openCodeModelMetadata(modelId: string): OpenCodeModelMetadata {
	const known = OPENCODE_MODEL_METADATA[modelId];
	if (known) return known;
	return {
		...DEFAULT_METADATA,
		// Reasoner-style IDs (e.g. DeepSeek V4 Reasoner) mark themselves in the model ID.
		reasoning: /(?:^|[-/])(?:reasoner|thinking|reasoning)(?:[-/]|$)/iu.test(modelId),
	};
}
