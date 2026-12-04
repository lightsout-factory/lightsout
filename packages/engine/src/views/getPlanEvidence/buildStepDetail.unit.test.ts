import { describe, expect, test } from '@jest/globals';
import { FrictionArea } from '#src/contracts/friction/FrictionArea.ts';
import { FrictionKind } from '#src/contracts/friction/FrictionEntry/FrictionKind.ts';
import { RunStatus } from '#src/contracts/run/RunStatus.ts';
import type { StepRecord } from '#src/contracts/run/StepRecord.ts';
import { buildStepDetail } from '#src/views/getPlanEvidence/buildStepDetail.ts';
import { runProgressManifestOf } from '#tests/helpers/runProgressManifestOf.ts';

const runId = 'run-build';

const stepOf = (overrides: Partial<StepRecord> & { id: string }): StepRecord => ({ status: RunStatus.Passed, attempts: 1, ...overrides });

const acceptanceTest = { criterion: 'Ties sort by id', testFile: 'src/sort.unit.test.ts', testName: 'sorts ties by id', gate: 'test' };

const setupStepDetail = ({ step, acceptanceTests = [] }: { step: StepRecord; acceptanceTests?: (typeof acceptanceTest)[] }) => ({
	step,
	manifest: runProgressManifestOf({ runId, steps: [step], acceptanceTests }),
	commands: [
		{
			step: 'verify-implement',
			kind: 'check',
			group: 'root',
			command: 'pnpm check',
			exitCode: 1,
			durationMs: 4_000,
			outputTail: '\u001b[31mTS2345: wrong type\u001b[39m',
		},
		{ step: 'verify-implement', kind: 'check', group: 'root', command: 'pnpm check', exitCode: 0, durationMs: 3_000, rerun: true as const },
		{ step: 'verify-implement', kind: 'build', group: 'web-app', command: 'pnpm build', skipped: true as const },
		{ step: 'self-check-verify-implement', kind: 'test', group: 'root', command: 'pnpm test:unit', exitCode: 0 },
		{ step: 'verify-tests', kind: 'check', group: 'root', command: 'pnpm check', exitCode: 0 },
		{ kind: 'check', group: 'root', command: 'pnpm check', exitCode: 0 },
	],
	reviews: [
		{
			checkpoint: 'verify-implement',
			at: '2026-01-01T00:05:00.000Z',
			verdicts: [{ path: 'src/sort.unit.test.ts', decision: 'approve' as const, reason: 'The plan changes how ties sort.', acceptanceTests: [] }],
			rejections: ['src/gone.unit.test.ts was deleted'],
		},
		{ checkpoint: 'verify-tests', at: '2026-01-01T00:06:00.000Z', verdicts: [], rejections: [] },
	],
	friction: [
		{
			at: '2026-01-01T00:04:00.000Z',
			runId,
			step: 'verify-implement',
			kind: FrictionKind.Decision,
			area: FrictionArea.Plan,
			detail: 'Kept the old sort for empty lists.',
		},
		{
			at: '2026-01-01T00:04:00.000Z',
			runId,
			step: 'verify-implement',
			kind: FrictionKind.Friction,
			area: FrictionArea.Other,
			detail: 'The lockfile was stale.',
		},
		{
			at: '2026-01-01T00:04:00.000Z',
			runId: 'run-other',
			step: 'verify-implement',
			kind: FrictionKind.Decision,
			area: FrictionArea.Plan,
			detail: 'Another run.',
		},
		{ at: '2026-01-01T00:04:00.000Z', runId, step: 'implement', kind: FrictionKind.Decision, area: FrictionArea.Plan, detail: 'Another step.' },
	],
});

const workReport = {
	status: 'complete',
	changedFiles: [],
	summary: 'Sorted ties by id.',
	failures: [],
	priorArt: [{ symbol: 'sortById', searches: ['sortBy', 'compareIds'], matches: ['src/sortByDate.ts'] }],
};

const finding = ({ siteKey, rule }: { siteKey: string; rule: string }) => ({
	rule,
	severity: 'blocking',
	detail: 'Too deep.',
	files: [{ path: `src/${siteKey}.ts` }],
	siteKey,
});

describe('buildStepDetail', () => {
	test('lists the checks recorded under the step and its own pre-checks, each with how it ended and what a failed one printed without its colour codes, and only the reviews, rejections and judgement calls that are its own', () => {
		const step = stepOf({
			id: 'verify-implement',
			changedFiles: ['src/sort.ts'],
			verification: { failedFamilies: [], repairAttempts: { check: 1 }, failures: [], needsFormatting: false, guidedRepairAttempted: false },
		});

		const detail = buildStepDetail(setupStepDetail({ step, acceptanceTests: [acceptanceTest] }));

		expect(detail).toStrictEqual({
			changedFiles: ['src/sort.ts'],
			summary: undefined,
			checks: [
				{
					kind: 'check',
					group: 'root',
					command: 'pnpm check',
					outcome: 'failed',
					durationMs: 4_000,
					rerun: false,
					selfCheck: false,
					output: 'TS2345: wrong type',
				},
				{ kind: 'check', group: 'root', command: 'pnpm check', outcome: 'passed', durationMs: 3_000, rerun: true, selfCheck: false, output: undefined },
				{
					kind: 'build',
					group: 'web-app',
					command: 'pnpm build',
					outcome: 'skipped',
					durationMs: undefined,
					rerun: false,
					selfCheck: false,
					output: undefined,
				},
				{ kind: 'test', group: 'root', command: 'pnpm test:unit', outcome: 'passed', durationMs: undefined, rerun: false, selfCheck: true, output: undefined },
			],
			repairs: [{ gateFamily: 'check', attempts: 1 }],
			acceptanceTests: [],
			testReviews: [{ path: 'src/sort.unit.test.ts', decision: 'approve', reason: 'The plan changes how ties sort.' }],
			testRejections: ['src/gone.unit.test.ts was deleted'],
			searches: [],
			cleanup: undefined,
			judgementCalls: ['Kept the old sort for empty lists.'],
		});
	});

	test("carries an agent's own summary and its searches for existing code from the report the step holds", () => {
		const detail = buildStepDetail(setupStepDetail({ step: stepOf({ id: 'implement', report: workReport }) }));

		expect({ summary: detail.summary, searches: detail.searches, judgementCalls: detail.judgementCalls }).toStrictEqual({
			summary: 'Sorted ties by id.',
			searches: [{ symbol: 'sortById', searches: ['sortBy', 'compareIds'], matches: ['src/sortByDate.ts'] }],
			judgementCalls: ['Another step.'],
		});
	});

	test('states a cleanup pass by what it was handed, what it fixed and what still stands, with the summary of its last report', () => {
		const report = {
			roundsUsed: 2,
			endReason: 'clean',
			targeted: [finding({ siteKey: 'a', rule: 'acme/max-nesting' }), finding({ siteKey: 'b', rule: 'acme/no-magic-numbers' })],
			remaining: [finding({ siteKey: 'b', rule: 'acme/no-magic-numbers' })],
			inherited: [finding({ siteKey: 'c', rule: 'acme/max-nesting' })],
			uncertain: [],
			failures: [],
			initialReview: [],
			finalReview: [],
			lastReport: { ...workReport, summary: 'Flattened the nesting.' },
		};

		const detail = buildStepDetail(setupStepDetail({ step: stepOf({ id: 'refactor', report }) }));

		expect({ summary: detail.summary, cleanup: detail.cleanup }).toStrictEqual({
			summary: 'Flattened the nesting.',
			cleanup: {
				rounds: 2,
				endReason: 'clean',
				found: 2,
				fixed: [{ rule: 'acme/max-nesting', files: ['src/a.ts'] }],
				remaining: [{ rule: 'acme/no-magic-numbers', files: ['src/b.ts'] }],
				carried: 1,
				reviewFindings: 0,
			},
		});
	});

	test.each([
		{ id: 'write-ledger-tests', expected: [{ criterion: 'Ties sort by id', testFile: 'src/sort.unit.test.ts', testName: 'sorts ties by id' }] },
		{ id: 'write-tests', expected: [] },
	])('puts the acceptance tests of the plan on the step that wrote them and no other: $id', ({ id, expected }) => {
		const detail = buildStepDetail(setupStepDetail({ step: stepOf({ id }), acceptanceTests: [acceptanceTest] }));

		expect(detail.acceptanceTests).toStrictEqual(expected);
	});
});
