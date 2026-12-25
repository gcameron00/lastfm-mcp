import { cloudflareTest } from '@cloudflare/vitest-pool-workers'
import { unstable_readConfig } from 'wrangler'
import { defineConfig } from 'vitest/config'

const WRANGLER_CONFIG = './wrangler.toml'

// This fork has one environment, where the original has staging and production.
const wranglerConfig = unstable_readConfig({ config: WRANGLER_CONFIG })

/** The REGISTRATION_RATE_LIMITER binding as wrangler.toml declares it. */
function registrationRateLimiter() {
	const binding = wranglerConfig.ratelimits.find((r) => r.name === 'REGISTRATION_RATE_LIMITER')
	return binding ? { namespace_id: binding.namespace_id, simple: binding.simple } : null
}

const stagingRegistrationLimiter = registrationRateLimiter()

/** The dataset the TOOL_EVENTS Analytics Engine binding writes to, or null: this fork doesn't record tool-call events. */
function toolEventsDataset() {
	return wranglerConfig.analytics_engine_datasets.find((d) => d.binding === 'TOOL_EVENTS')?.dataset ?? null
}

/** The module rules (type and globs) wrangler.toml declares. */
function moduleRules() {
	return wranglerConfig.rules.map(({ type, globs }) => ({ type, globs }))
}

export default defineConfig({
	plugins: [
		cloudflareTest({
			wrangler: { configPath: WRANGLER_CONFIG },
			miniflare: {
				bindings: {
					// Secrets aren't in wrangler.toml; without a CONSENT_SECRET of 32+ characters approvals aren't remembered
					CONSENT_SECRET: 'test-consent-secret-at-least-32-characters-long',
					// What wrangler.toml declares, so test/wrangler-config.test.ts can check it. The keys keep the original's name for
					// its default environment, which test/oauth-register-rate-limit.test.ts reads.
					TEST_REGISTRATION_RATE_LIMITERS: JSON.stringify({ staging: stagingRegistrationLimiter }),
					TEST_TOOL_EVENTS_DATASETS: JSON.stringify({ staging: toolEventsDataset() }),
					TEST_MODULE_RULES: JSON.stringify({ staging: moduleRules() }),
				},
				// Rate-limit counts last a full period across the whole run and can't be reset between tests, so OAuth tests that
				// register clients get a budget they can't exhaust. test/oauth-register-rate-limit.test.ts swaps in the strict
				// limiter, which uses the limit and period wrangler.toml declares.
				ratelimits: {
					REGISTRATION_RATE_LIMITER: { namespace_id: '9001', simple: { limit: 10000, period: 60 } },
					...(stagingRegistrationLimiter && {
						STRICT_REGISTRATION_RATE_LIMITER: { namespace_id: '9002', simple: stagingRegistrationLimiter.simple },
					}),
				},
			},
		}),
	],
	test: {
		exclude: [
			// Default vitest excludes
			'**/node_modules/**',
			'**/dist/**',
			// Exclude worktrees to prevent duplicate test discovery when running from repo root
			'**/.worktrees/**',
			// The dashboard Worker has its own wrangler.toml and runs under dashboard/vitest.config.mts (npm run test:dashboard)
			'dashboard/**',
		],
	},
})
