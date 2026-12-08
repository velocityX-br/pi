import { openAICompletionsApi } from "../api/openai-completions.lazy.ts";
import { openAIResponsesApi } from "../api/openai-responses.lazy.ts";
import { defaultProviderAuthContext } from "../auth/context.ts";
import type { ApiKeyCredential, AuthContext, ProviderAuthInteraction } from "../auth/types.ts";
import { createProvider, type Provider } from "../models.ts";
import type { Model } from "../types.ts";
import {
	loadOpenCodeCompatibleConfig,
	type OpenCodeConfigLoader,
	readOpenCodeConfig,
} from "./opencode-compatible-config.ts";
import { isOpenCodeChatModel, openCodeModelMetadata } from "./opencode-model-metadata.ts";

type OpenCodeConfigApi = "openai-completions" | "openai-responses";

const HAI_PROVIDER_IDS = new Set(["hai-proxy", "hai-litellm"]);
const HAI_RESPONSES_MODEL_PATTERN = /^(?:openai\/)?gpt-(?:5\.6|6)(?:[.-]|$)/u;

/** Create a dynamic OpenAI-compatible provider backed by one OpenCode config entry. */
export function opencodeConfigProvider(
	providerId: string,
	configProviderId: string,
	name: string,
	authContext?: AuthContext,
	configLoader?: OpenCodeConfigLoader,
): Provider<OpenCodeConfigApi> {
	const loadProviderConfig = (context: AuthContext) => {
		const loader = configLoader ?? readOpenCodeConfig;
		return loadOpenCodeCompatibleConfig(configProviderId, context, loader);
	};
	const refreshContext = providerAuthContext(authContext ?? defaultProviderAuthContext());
	const apiKeyAuth = {
		name: `${name} API key`,
		check: async ({
			ctx,
			credential,
			signal,
		}: {
			ctx: AuthContext;
			credential?: ApiKeyCredential;
			signal: AbortSignal;
		}) => {
			signal.throwIfAborted();
			if (credential?.key) return { type: "api_key" as const, source: "stored credential" };
			const config = await loadProviderConfig(ctx);
			signal.throwIfAborted();
			return config?.apiKey ? { type: "api_key" as const, source: "OpenCode config" } : undefined;
		},
		resolve: async ({
			ctx,
			credential,
			signal,
		}: {
			ctx: AuthContext;
			credential?: ApiKeyCredential;
			signal: AbortSignal;
		}) => {
			signal.throwIfAborted();
			const config = await loadProviderConfig(ctx);
			signal.throwIfAborted();
			if (!config) return undefined;
			const apiKey = credential?.key ?? config.apiKey;
			if (!apiKey) return undefined;
			return {
				auth: { apiKey, baseUrl: config.baseUrl },
				source: credential?.key ? "stored credential" : "OpenCode config",
			};
		},
		login: async (interaction: ProviderAuthInteraction) => {
			interaction.signal.throwIfAborted();
			const key = await interaction.prompt({ type: "secret", message: `Enter ${name} API key` });
			interaction.signal.throwIfAborted();
			return { type: "api_key" as const, key };
		},
	};

	const models: Model<OpenCodeConfigApi>[] = [];
	return createProvider({
		id: providerId,
		name,
		auth: { apiKey: apiKeyAuth },
		refreshModelsAuth: "configured",
		allowOfflineRefresh: true,
		models,
		fetchModels: async ({ signal }) => {
			signal.throwIfAborted();
			const config = await loadProviderConfig(refreshContext);
			signal.throwIfAborted();
			if (!config) return [];
			return config.models
				.filter(({ id }) => isOpenCodeChatModel(id))
				.map(({ id, name: modelName }) => ({
					id,
					name: modelName,
					api: openCodeModelApi(providerId, id),
					provider: providerId,
					baseUrl: config.baseUrl,
					...openCodeModelMetadata(id),
					cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
				}));
		},
		api: {
			"openai-completions": openAICompletionsApi(),
			"openai-responses": openAIResponsesApi(),
		},
	});
}

function openCodeModelApi(providerId: string, modelId: string): OpenCodeConfigApi {
	// HAI's Chat Completions route rejects function tools combined with reasoning_effort for these models.
	// Its Responses route accepts both and is the supported endpoint for tool-using agents.
	if (HAI_PROVIDER_IDS.has(providerId) && HAI_RESPONSES_MODEL_PATTERN.test(modelId)) return "openai-responses";
	return "openai-completions";
}

function providerAuthContext(context: AuthContext): AuthContext {
	const defaultContext = defaultProviderAuthContext();
	return {
		async env(name) {
			return (await context.env(name)) ?? (await defaultContext.env(name));
		},
		fileExists: (path) => context.fileExists(path),
	};
}

/** Create the HAI proxy provider from OpenCode's `openai` provider entry. */
export function haiProxyProvider(
	authContext?: AuthContext,
	configLoader?: OpenCodeConfigLoader,
): Provider<OpenCodeConfigApi> {
	return opencodeConfigProvider("hai-proxy", "openai", "HAI Proxy", authContext, configLoader);
}

/** Create the HAI LiteLLM provider from OpenCode's `litellm` provider entry. */
export function haiLiteLLMProvider(
	authContext?: AuthContext,
	configLoader?: OpenCodeConfigLoader,
): Provider<OpenCodeConfigApi> {
	return opencodeConfigProvider("hai-litellm", "litellm", "HAI LiteLLM", authContext, configLoader);
}

/** Create the Thalamus provider from OpenCode's `thalamus` provider entry. */
export function thalamusProvider(
	authContext?: AuthContext,
	configLoader?: OpenCodeConfigLoader,
): Provider<OpenCodeConfigApi> {
	return opencodeConfigProvider("thalamus", "thalamus", "Thalamus", authContext, configLoader);
}
