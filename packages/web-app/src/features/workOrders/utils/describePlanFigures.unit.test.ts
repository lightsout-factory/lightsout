import { describe, expect, test } from '@jest/globals';
import { PlanEvidence } from '@lightsout/engine/contracts';
import { describePlanFigures } from '#src/features/workOrders/utils/describePlanFigures.ts';

const measured = (value: number) => ({ value, provenance: 'measured' });

const gradePass = ({ grade, gradedAt }: { grade: string; gradedAt: string }) => ({
	gradedAt,
	grade,
	gaps: measured(0),
	structural: measured(0),
	provenance: 'reported',
});

const cases = [
	{
		evidence: {
			headline: { recordedCostUsd: measured(55.28) },
			plan: {
				state: 'finished',
				gradePasses: [gradePass({ grade: 'below-A', gradedAt: '2026-01-01T00:01:00.000Z' }), gradePass({ grade: 'A', gradedAt: '2026-01-01T00:06:00.000Z' })],
				findingsByStatus: [],
			},
			tests: { state: 'finished', acceptanceTests: measured(79) },
		},
		expected: [
			{ label: 'Grade', value: 'A' },
			{ label: 'Cost', value: '$55.28' },
		],
	},
	{ evidence: { headline: { recordedCostUsd: measured(5.5) } }, expected: [{ label: 'Cost', value: '$5.50' }] },
	{ evidence: { headline: {}, plan: { state: 'in-progress', gradePasses: [], findingsByStatus: [] } }, expected: [] },
];

describe('describePlanFigures', () => {
	test.each(cases)('states the grade the plan ended on, and its recorded cost, and leaves out what was never recorded', ({ evidence, expected }) => {
		const figures = describePlanFigures({ evidence: PlanEvidence.parse({ name: 'lo-7-search-ranking/001-ranking', ...evidence }) });

		expect(figures).toStrictEqual(expected);
	});
});
