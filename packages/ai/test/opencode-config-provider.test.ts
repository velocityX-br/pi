import { describe, expect, it } from "vitest";
import type { AuthContext } from "../src/auth/types.ts";
import { createModels } from "../src/models.ts";
import { loadOpenCodeCompatibleConfig, type OpenCodeConfig } from "../src/providers/opencode-compatible-config.ts";
import { haiLiteLLMProvider, haiProxyProvider, thalamusProvider } from "../src/providers/opencode-config-provider.ts";

const fixture: OpenCodeConfig = {
	providers: {
		openai: {
			name: "HAI OpenAI",
			package: "@ai-sdk/openai-compatible",
			settings: {
				baseURL: "https://hai-proxy.example/v1",
				apiKey: { "${VARIABLE}": "HAI_PROXY_TEST_KEY" },
			},
			models: {
				"gpt-test-terra": { name: "GPT Test Terra" },
				"gpt-test-sol": { name: "GPT Test Sol" },
			},
		},
		thalamus: {
			name: "Thalamus",
			package: "@ai-sdk/openai-compatible",
			env: ["THALAMUS_TEST_KEY"],
			settings: {
				baseURL: "https://thalamus.example/v1",
			},
			models: {
				"zai-org/glm-test": { name: "GLM Test" },
				"deepseek-v4-reasoner": { name: "DeepSeek V4 Reasoner" },
			},
		},
		litellm: {
			name: "HAI LiteLLM",
			package: "@ai-sdk/openai-compatible",
			settings: {
				baseURL: "https://hai-litellm.example/v1",
				apiKey: { "${VARIABLE}": "HAI_LITELLM_TEST_KEY" },
			},
			models: {
				"gpt-6-astra": { name: "GPT-6 Astra" },
				"gpt-6-luna": { name: "GPT-6 Luna" },
				"gpt-6.1-sol": { name: "GPT-6.1 Sol" },
				"claude-sonnet-4-6[1m]": { name: "Claude Sonnet 4.6 (1M)" },
				"sonar-pro": { name: "Perplexity Sonar Pro" },
				"text-embedding-3-large": { name: "OpenAI Embedding 3 Large" },
				"gemini-embedding": { name: "Gemini Embedding" },
			},
		},
	},
};

const authContext: AuthContext = {
	async env(name) {
		if (name === "HAI_PROXY_TEST_KEY") return "fixture-hai-key";
		if (name === "THALAMUS_TEST_KEY") return "fixture-thalamus-key";
		if (name === "HAI_LITELLM_TEST_KEY") return "fixture-litellm-key";
		return undefined;
	},
	fileExists: async () => false,
};

const configLoader = async (providerId: string, _context: AuthContext) => {
	const provider = fixture.providers?.[providerId];
	if (!provider) return undefined;
	return { providers: { [providerId]: provider } };
};

describe("OpenCode-configured providers", () => {
	it("reads config-specified auth before ambient process environment", async () => {
		const authContext: AuthContext = {
			env: async (name) => (name === "HAI_PROXY_TEST_KEY" ? "fixture-hai-key" : undefined),
			fileExists: async () => false,
		};
		const config = await loadOpenCodeCompatibleConfig("openai", authContext, async () => ({
			providers: {
				openai: {
					settings: {
						baseURL: "https://hai-proxy.example/v1",
						apiKey: { "${VARIABLE}": "HAI_PROXY_TEST_KEY" },
					},
					models: { "gpt-test-terra": {} },
				},
			},
		}));

		expect(config?.apiKey).toBe("fixture-hai-key");
	});

	it("resolves the API key from declared env when settings omit it", async () => {
		const config = await loadOpenCodeCompatibleConfig("thalamus", authContext, configLoader);

		expect(config).toEqual({
			baseUrl: "https://thalamus.example/v1",
			apiKey: "fixture-thalamus-key",
			models: [
				{ id: "zai-org/glm-test", name: "GLM Test" },
				{ id: "deepseek-v4-reasoner", name: "DeepSeek V4 Reasoner" },
			],
		});
	});

	it("loads HAI Proxy endpoint, API key, and declared model names", async () => {
		const models = createModels({ authContext });
		models.setProvider(haiProxyProvider(authContext, configLoader));
		await models.refresh({ providers: ["hai-proxy"] });

		expect(models.getModels("hai-proxy").map((model) => model.id)).toEqual(["gpt-test-terra", "gpt-test-sol"]);
		expect((await models.getAuth("hai-proxy"))?.auth).toEqual({
			apiKey: "fixture-hai-key",
			baseUrl: "https://hai-proxy.example/v1",
		});
		expect(models.getModels("hai-proxy")[0]?.name).toBe("GPT Test Terra");
	});

	it("resolves Thalamus API key from its declared env entry", async () => {
		const models = createModels({ authContext });
		models.setProvider(thalamusProvider(authContext, configLoader));
		await models.refresh({ providers: ["thalamus"] });

		expect(models.getModels("thalamus").map((model) => model.id)).toEqual([
			"zai-org/glm-test",
			"deepseek-v4-reasoner",
		]);
		expect((await models.getAuth("thalamus"))?.auth).toEqual({
			apiKey: "fixture-thalamus-key",
			baseUrl: "https://thalamus.example/v1",
		});
		expect(models.getModels("thalamus")[1]?.reasoning).toBe(true);
	});

	it("loads HAI LiteLLM models with verified metadata and without embedding models", async () => {
		const models = createModels({ authContext });
		models.setProvider(haiLiteLLMProvider(authContext, configLoader));
		await models.refresh({ providers: ["hai-litellm"] });

		const ids = models.getModels("hai-litellm").map((model) => model.id);
		expect(ids).toEqual(["gpt-6-astra", "gpt-6-luna", "gpt-6.1-sol", "claude-sonnet-4-6[1m]", "sonar-pro"]);
		expect((await models.getAuth("hai-litellm"))?.auth).toEqual({
			apiKey: "fixture-litellm-key",
			baseUrl: "https://hai-litellm.example/v1",
		});

		const astra = models.getModels("hai-litellm").find((model) => model.id === "gpt-6-astra");
		expect(astra).toMatchObject({
			api: "openai-responses",
			reasoning: true,
			contextWindow: 272000,
			maxTokens: 128000,
			input: ["text", "image"],
			thinkingLevelMap: { off: null, minimal: null, low: "low", medium: "medium", high: "high", max: "max" },
		});
		const sonnet1m = models.getModels("hai-litellm").find((model) => model.id === "claude-sonnet-4-6[1m]");
		expect(sonnet1m).toMatchObject({
			api: "openai-completions",
			reasoning: true,
			contextWindow: 1000000,
			maxTokens: 128000,
		});
		const sonar = models.getModels("hai-litellm").find((model) => model.id === "sonar-pro");
		expect(sonar).toMatchObject({
			api: "openai-completions",
			reasoning: false,
			contextWindow: 128000,
			maxTokens: 16384,
		});
	});

	it("applies verified GPT-6 metadata to HAI Proxy models", async () => {
		const models = createModels({ authContext });
		models.setProvider(
			haiProxyProvider(authContext, async (_providerId, _context) => ({
				providers: {
					openai: {
						settings: { baseURL: "https://hai-proxy.example/v1" },
						models: { "gpt-6.1-sol": { name: "GPT-6.1 Sol" } },
					},
				},
			})),
		);
		await models.refresh({ providers: ["hai-proxy"] });

		expect(models.getModels("hai-proxy")[0]).toMatchObject({
			id: "gpt-6.1-sol",
			api: "openai-responses",
			reasoning: true,
			contextWindow: 272000,
			maxTokens: 128000,
			thinkingLevelMap: { low: "low", high: "high" },
		});
	});

	it("uses Responses only for HAI GPT-5.6 and GPT-6 models", async () => {
		const providers: NonNullable<OpenCodeConfig["providers"]> = {
			openai: {
				settings: {
					baseURL: "https://hai-proxy.example/v1",
					apiKey: { "${VARIABLE}": "HAI_PROXY_TEST_KEY" },
				},
				models: {
					"gpt-5.5": {},
					"gpt-5.6-sol": {},
					"gpt-6-astra": {},
					"gpt-6-luna": {},
					"gpt-6.1-sol-2026-09-29-global-std": {},
				},
			},
			litellm: {
				settings: {
					baseURL: "https://hai-litellm.example/v1",
					apiKey: { "${VARIABLE}": "HAI_LITELLM_TEST_KEY" },
				},
				models: { "gpt-6.1-sol": {}, "sonar-pro": {} },
			},
			thalamus: {
				settings: {
					baseURL: "https://thalamus.example/v1",
					apiKey: { "${VARIABLE}": "THALAMUS_TEST_KEY" },
				},
				models: { "gpt-6.1-sol": {} },
			},
		};
		const loader = async (providerId: string) => {
			const provider = providers[providerId];
			return provider ? { providers: { [providerId]: provider } } : undefined;
		};
		const models = createModels({ authContext });
		models.setProvider(haiProxyProvider(authContext, loader));
		models.setProvider(haiLiteLLMProvider(authContext, loader));
		models.setProvider(thalamusProvider(authContext, loader));
		await models.refresh({ providers: ["hai-proxy", "hai-litellm", "thalamus"] });

		const apis = (providerId: string) =>
			Object.fromEntries(models.getModels(providerId).map((model) => [model.id, model.api]));
		expect(apis("hai-proxy")).toEqual({
			"gpt-5.5": "openai-completions",
			"gpt-5.6-sol": "openai-responses",
			"gpt-6-astra": "openai-responses",
			"gpt-6-luna": "openai-responses",
			"gpt-6.1-sol-2026-09-29-global-std": "openai-responses",
		});
		expect(apis("hai-litellm")).toEqual({
			"gpt-6.1-sol": "openai-responses",
			"sonar-pro": "openai-completions",
		});
		expect(apis("thalamus")).toEqual({ "gpt-6.1-sol": "openai-completions" });
	});

	it("sends HAI GPT-6 tool requests with reasoning to the Responses endpoint", async () => {
		const models = createModels({ authContext });
		models.setProvider(haiLiteLLMProvider(authContext, configLoader));
		await models.refresh({ providers: ["hai-litellm"] });
		const model = models.getModel("hai-litellm", "gpt-6.1-sol");
		if (!model) throw new Error("HAI LiteLLM gpt-6.1-sol was not loaded");
		const item = {
			type: "function_call",
			id: "fc_1",
			call_id: "call_1",
			name: "ping",
			arguments: "{}",
			status: "completed",
		};
		const events = [
			{ type: "response.created", response: { id: "resp_1" } },
			{ type: "response.output_item.added", output_index: 0, item },
			{ type: "response.output_item.done", output_index: 0, item },
			{
				type: "response.completed",
				response: {
					id: "resp_1",
					status: "completed",
					usage: {
						input_tokens: 1,
						output_tokens: 1,
						total_tokens: 2,
						input_tokens_details: { cached_tokens: 0 },
					},
				},
			},
		];
		let requestUrl: string | undefined;
		let payload: { model?: string; reasoning?: { effort?: string }; tools?: Array<{ name?: string }> } | undefined;
		const fetchMock = async (input: string | URL | Request, init?: RequestInit) => {
			requestUrl = input instanceof Request ? input.url : String(input);
			payload = JSON.parse(String(init?.body));
			const body = events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("");
			return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
		};

		const result = await models
			.streamSimple(
				model,
				{
					messages: [{ role: "user", content: "Call ping", timestamp: 1 }],
					tools: [
						{
							name: "ping",
							description: "Returns a pong",
							parameters: { type: "object", properties: { value: { type: "string" } } },
						},
					],
				},
				{ apiKey: "fixture-litellm-key", reasoning: "low", fetch: fetchMock as typeof globalThis.fetch },
			)
			.result();

		expect(requestUrl).toBe("https://hai-litellm.example/v1/responses");
		expect(payload).toMatchObject({
			model: "gpt-6.1-sol",
			reasoning: { effort: "low" },
			tools: [{ type: "function", name: "ping" }],
		});
		expect(result).toMatchObject({
			stopReason: "toolUse",
			content: [{ type: "toolCall", name: "ping", arguments: {} }],
		});
	});

	it("refreshes models even when network access is disabled", async () => {
		const models = createModels({ authContext });
		models.setProvider(thalamusProvider(authContext, configLoader));
		await models.refresh({ providers: ["thalamus"], allowNetwork: false });

		expect(models.getModels("thalamus").map((model) => model.id)).toEqual([
			"zai-org/glm-test",
			"deepseek-v4-reasoner",
		]);
	});
});
