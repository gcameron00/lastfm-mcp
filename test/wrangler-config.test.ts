// ABOUTME: Checks the bindings and module rules that wrangler.toml declares.
// ABOUTME: A missing registration limiter fails open silently, so a lost binding fails here instead.
import { env } from 'cloudflare:test'
import { describe, it, expect } from 'vitest'

import { REGISTRATION_RATE_LIMIT_PERIOD_SECONDS } from '../src/utils/registrationRateLimit'

interface LimiterConfig {
	namespace_id: string
	simple: { limit: number; period: number }
}

// This fork has one environment. The original's name for its default one, "staging", is kept as the key.
const limiter = (JSON.parse(env.TEST_REGISTRATION_RATE_LIMITERS) as { staging: LimiterConfig | null }).staging
const toolEventsDataset = (JSON.parse(env.TEST_TOOL_EVENTS_DATASETS) as { staging: string | null }).staging
const moduleRules = (JSON.parse(env.TEST_MODULE_RULES) as { staging: { type: string; globs: string[] }[] }).staging

describe('wrangler.toml', () => {
	it('should declare REGISTRATION_RATE_LIMITER, with the period the 429 sends as Retry-After', () => {
		expect(limiter?.simple.period).toBe(REGISTRATION_RATE_LIMIT_PERIOD_SECONDS)
	})

	it('should not record tool-call events, which only the original needs', () => {
		expect(toolEventsDataset).toBeNull()
	})

	it('should import .html and .md files as text and .png files as data', () => {
		expect(moduleRules).toEqual(
			expect.arrayContaining([
				{ type: 'Text', globs: ['**/*.html', '**/*.md'] },
				{ type: 'Data', globs: ['**/*.png'] },
			]),
		)
	})
})
