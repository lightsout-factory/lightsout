import { describe, expect, test } from '@jest/globals';
import { PlanEvidence } from '@lightsout/engine/contracts';
import { describeBuildHighlights } from '#src/features/workOrders/utils/describeBuildHighlights.ts';

const measured = (value: number) => ({ value, provenance: 'measured' });

const checks = ({ failed, fixed }: { failed: number; fixed: number }) => ({
	state: 'finished',
	gateRuns: measured(31),
	failed: measured(failed),
	fixed: measured(fixed),
	selfChecks: measured(16),
	repairs: [],
});

const cases = [
	{
		evidence: {
			tests: { state: 'finished', acceptanceTests: measured(52), testCount: { before: measured(10), after: measured(14) } },
			checks: checks({ failed: 3, fixed: 2 }),
			cleanup: {
				state: 'finished',
				standards: {
					state: 'finished',
					fixed: [],
					remaining: [{ rule: 'acme/max-nesting', files: ['src/a.ts'], provenance: 'measured' }],
					carried: measured(0),
					reviewFindings: measured(0),
				},
				searches: [],
			},
			lines: { added: measured(40), removed: measured(12) },
		},
		expected: [
			{ label: 'Tests written first', value: '52' },
			{ label: 'Tests before and after', value: '10 → 14' },
			{ label: 'Check runs', value: '31' },
			{ label: 'Failed checks fixed', value: '2 of 3' },
			{ label: 'Standards findings remaining', value: '1' },
			{ label: 'Lines changed', value: '+40 / −12' },
		],
	},
	{
		evidence: { tests: { state: 'finished' }, checks: checks({ failed: 0, fixed: 0 }), cleanup: { state: 'finished', searches: [] } },
		expected: [{ label: 'Check runs', value: '31' }],
	},
	{ evidence: {}, expected: [] },
];

describe('describeBuildHighlights', () => {
	test.each(cases)(
		'states the figures worth a glance before the steps, leaving out what was never recorded and a failure count when nothing failed',
		({ evidence, expected }) => {
			expect(describeBuildHighlights({ evidence: PlanEvidence.parse({ name: 'lo-7-search-ranking/001-ranking', headline: {}, ...evidence }) })).toStrictEqual(
				expected,
			);
		},
	);
});
