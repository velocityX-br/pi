import type { AuthContext } from "../auth/types.ts";

/** One `providers` entry in an OpenCode config file. */
export interface OpenCodeProviderEntry {
	name?: string;
	package?: string;
	/** Environment variables OpenCode exposes to the provider package. */
	env?: string[];
	settings?: {
		baseURL?: ConfigValue;
		apiKey?: ConfigValue;
	};
	models?: Record<string, { name?: string }>;
}

/** An OpenCode config value that references an environment variable. */
export interface OpenCodeEnvironmentReference {
	"${VARIABLE}": string;
}

export type ConfigValue = string | OpenCodeEnvironmentReference;

export interface OpenCodeConfig {
	providers?: Record<string, OpenCodeProviderEntry>;
}

export type OpenCodeConfigLoader = (providerId: string, context: AuthContext) => Promise<OpenCodeConfig | undefined>;

interface NodeFileSystem {
	readFile(path: string, encoding: string): Promise<string>;
}

interface NodePath {
	join(...paths: string[]): string;
}

interface NodeOS {
	homedir(): string;
}

interface NodeProcess {
	env?: Record<string, string | undefined>;
	cwd(): string;
}

const importNodeModule = (specifier: string): Promise<unknown> => import(specifier);
// Computed so the source does not contain a literal "${...}" template marker.
const ENV_REFERENCE = ("${" + "VARIABLE}") as "${VARIABLE}";

function parseConfig(text: string): OpenCodeConfig {
	return JSON.parse(stripJsonComments(text.replace(/^\uFEFF/, ""))) as OpenCodeConfig;
}

function stripJsonComments(text: string): string {
	let result = "";
	let inString = false;
	let escaped = false;
	for (let index = 0; index < text.length; index++) {
		const char = text[index]!;
		const next = text[index + 1];
		if (inString) {
			result += char;
			if (escaped) escaped = false;
			else if (char === "\\") escaped = true;
			else if (char === '"') inString = false;
			continue;
		}
		if (char === '"') {
			inString = true;
			result += char;
		} else if (char === "/" && next === "/") {
			while (index < text.length && text[index] !== "\n") index++;
			result += "\n";
		} else if (char === "/" && next === "*") {
			index += 2;
			while (index < text.length && !(text[index] === "*" && text[index + 1] === "/")) index++;
			index++;
		} else {
			result += char;
		}
	}
	return result.replace(/,\s*([}\]])/g, "$1");
}

/** Read the OpenCode config from the standard locations and merge them, later sources win. */
export async function readOpenCodeConfig(
	_providerId: string,
	_context: AuthContext,
): Promise<OpenCodeConfig | undefined> {
	try {
		const fs = (await importNodeModule("node:fs/promises")) as NodeFileSystem;
		const os = (await importNodeModule("node:os")) as NodeOS;
		const path = (await importNodeModule("node:path")) as NodePath;
		const runtimeProcess = (globalThis as { process?: NodeProcess }).process;
		const env = runtimeProcess?.env ?? {};
		const home = os.homedir();
		const cwd = runtimeProcess?.cwd();
		const paths = new Set<string>();
		const xdgConfigHome = env.XDG_CONFIG_HOME ?? path.join(home, ".config");
		paths.add(path.join(xdgConfigHome, "opencode", "opencode.json"));
		paths.add(path.join(home, ".opencode", "opencode.json"));
		if (cwd) paths.add(path.join(cwd, ".opencode", "opencode.json"));
		if (cwd) paths.add(path.join(cwd, "opencode.json"));
		let config: OpenCodeConfig = {};
		for (const configPath of paths) {
			try {
				config = mergeConfigs(config, parseConfig(await fs.readFile(configPath, "utf-8")));
			} catch {
				// Missing optional config files do not prevent reading lower-priority sources.
			}
		}
		return config;
	} catch {
		return undefined;
	}
}

function mergeConfigs(base: OpenCodeConfig, overlay: OpenCodeConfig): OpenCodeConfig {
	const providers = { ...base.providers };
	for (const [id, provider] of Object.entries(overlay.providers ?? {})) {
		const previous = providers[id];
		if (!previous) {
			providers[id] = provider;
			continue;
		}
		providers[id] = {
			...previous,
			...provider,
			env: [...new Set([...(previous.env ?? []), ...(provider.env ?? [])])],
			settings: { ...previous.settings, ...provider.settings },
			models: { ...previous.models, ...provider.models },
		};
	}
	return { ...base, ...overlay, providers };
}

export interface OpenCodeCompatibleConfig {
	baseUrl: string;
	apiKey?: string;
	models: Array<{ id: string; name: string }>;
}

/** Read a provider's endpoint, API key, and model list from OpenCode configuration. */
export async function loadOpenCodeCompatibleConfig(
	providerId: string,
	context: AuthContext,
	configLoader: OpenCodeConfigLoader = readOpenCodeConfig,
): Promise<OpenCodeCompatibleConfig | undefined> {
	const config = await configLoader(providerId, context);
	const provider = config?.providers?.[providerId];
	if (!provider) return undefined;
	const baseUrl = await resolveConfigValue(provider.settings?.baseURL, context);
	if (!baseUrl) return undefined;
	const apiKey = await resolveApiKey(provider, context);
	const models = Object.entries(provider.models ?? {}).map(([id, model]) => ({ id, name: model?.name ?? id }));
	if (models.length === 0) return undefined;
	return { baseUrl, apiKey: apiKey?.trim() ? apiKey : undefined, models };
}

async function resolveApiKey(provider: OpenCodeProviderEntry, context: AuthContext): Promise<string | undefined> {
	const apiKey = await resolveConfigValue(provider.settings?.apiKey, context);
	if (apiKey) return apiKey;
	for (const envName of provider.env ?? []) {
		const value = await context.env(envName);
		if (value) return value;
	}
	return undefined;
}

async function resolveConfigValue(value: ConfigValue | undefined, context: AuthContext): Promise<string | undefined> {
	if (typeof value === "string") {
		const names = new Set<string>();
		value.replace(/\$\{([^}]+)\}/g, (_match, name: string) => {
			names.add(name);
			return _match;
		});
		let resolved = value;
		for (const name of names) {
			const envValue = await context.env(name);
			if (envValue !== undefined) resolved = resolved.replaceAll(`$\{${name}}`, envValue);
		}
		return resolved;
	}
	if (value) return context.env(value[ENV_REFERENCE]);
	return undefined;
}
