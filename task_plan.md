# Task Plan: HAI Proxy and Thalamus providers

## Goal
Add built-in OpenAI-compatible HAI Proxy and Thalamus providers that read endpoint, API key, and model declarations from OpenCode config without copying secrets into the repository.

## Phases
- [x] Inspect provider architecture and local OpenCode config.
- [x] Design dynamic config-backed providers with safe config parsing.
- [x] Implement providers and tests; register them.
- [x] Trace `/model` catalog and availability paths; reproduce configuration-read causes without exposing keys.
- [x] Fix OpenCode config auth resolution, precedence, and model capabilities; add regression coverage.
- [x] Simplify the loader to the real OpenCode config shape (`providers` plural, `settings.baseURL`/`settings.apiKey`, provider `env`, `models`), per user feedback (no over-engineering).
- [x] Run targeted tests and static checks; verify end-to-end model listing and auth resolution against the local config without printing keys.

## Decisions
- Use OpenAI-compatible chat completions, consistent with OpenCode config's provider package.
- Read provider endpoint, API key, environment references, and model declarations from OpenCode config; never commit credentials.
- pi provider IDs: `hai-proxy` (reads OpenCode `providers.openai`) and `thalamus` (reads OpenCode `providers.thalamus`).
- `refreshModelsAuth: "configured"`; hai-proxy/thalamus bypass the pi.dev remote-catalog wrapper in the coding-agent runtime.
- Test configuration is injected and fixture-only keys are used; tests never read the real config or real credentials.

## Errors Encountered
- `npm run check` remains blocked by pre-existing, unrelated generated-model-data `never` type errors across AI/coding-agent tests and examples, plus pre-existing `package-lock.json` libc metadata drift. Neither was touched by this task.
- Biome flagged the literal `${VARIABLE}` env-reference key; it is now produced as a computed string with a type annotation, and unused loader params are underscore-prefixed. All changed files pass `biome check`.
