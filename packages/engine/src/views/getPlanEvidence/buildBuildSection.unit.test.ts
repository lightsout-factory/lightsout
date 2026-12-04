import { describe, expect, test } from '@jest/globals';
import type { StepSummary } from '#src/common/types/StepSummary.ts';
import { RunStatus } from '#src/contracts/run/RunStatus.ts';
import { buildBuildSection } from '#src/views/getPlanEvidence/buildBuildSection.ts';
import type { BuildRun } from '#src/views/getPlanEvidence/common/types/BuildRun.ts';
import { runProgressManifestOf } from '#tests/helpers/runProgressManifestOf.ts';

interface RunParams {
	runId: string;
	status?: RunStatus;
	steps: StepSummary[];
}

/** A family run whose manifest and summary hold only the steps and times a case reads, in a run folder that keeps no log; every other figure is empty. */
const buildRunOf = ({ runId, status = RunStatus.Passed, steps }: RunParams): BuildRun => ({
	manifest: runProgressManifestOf({
		runId,
		status,
		steps: steps.map(({ id, status: stepStatus, attempts, durationMs, changedFiles }) => ({ id, status: stepStatus, attempts, durationMs, changedFiles })),
	}),
	summary: {
		wallMs: 90_000,
		activeMs: 80_000,
		gateMs: 20_000,
		usage: undefined,
		cacheReadShare: undefined,
		steps,
		gates: { commands: 0, reruns: 0, skipped: 0, failed: 0, fixed: 0, selfChecks: 0 },
		testResultExecutions: [],
		verificationRepairs: [],
		cleanup: undefined,
		rejectedReports: 0,
		frictionByArea: [],
	},
	runDir: `/repo/.lightsout/runs/${runId}`,
});

const implementStep: StepSummary = {
	id: 'implement',
	status: RunStatus.Passed,
	attempts: 2,
	durationMs: 60_000,
	changedFiles: ['src/a.ts', 'src/b.ts'],
	invocations: 3,
	outputTokens: 12_000,
	costUsd: 1.25,
};

const formatStep: StepSummary = {
	id: 'format-implement',
	status: RunStatus.Passed,
	attempts: 1,
	durationMs: undefined,
	changedFiles: undefined,
	invocations: 0,
	outputTokens: 0,
	costUsd: 0,
};

/** What a step that recorded nothing beyond its figures carries. */
const noDetail = {
	summary: undefined,
	checks: [],
	repairs: [],
	acceptanceTests: [],
	testReviews: [],
	testRejections: [],
	searches: [],
	cleanup: undefined,
	judgementCalls: [],
};

describe('buildBuildSection', () => {
	test('states each run that recorded a step with its times, and each step by its figures as the run summary holds them beside what the step recorded, leaving out a run with none', async () => {
		const runs = [buildRunOf({ runId: 'run-coordinator', steps: [] }), buildRunOf({ runId: 'run-phase-1', steps: [implementStep, formatStep] })];

		const section = await buildBuildSection({ runs, friction: [], going: false });

		expect(section).toStrictEqual({
			state: 'finished',
			runs: [
				{
					runId: 'run-phase-1',
					status: 'passed',
					updatedAt: runs[1]?.manifest.updatedAt,
					wallMs: 90_000,
					activeMs: 80_000,
					gateMs: 20_000,
					steps: [
						{
							...noDetail,
							id: 'implement',
							status: 'passed',
							attempts: 2,
							durationMs: 60_000,
							invocations: 3,
							outputTokens: 12_000,
							costUsd: 1.25,
							changedFiles: ['src/a.ts', 'src/b.ts'],
						},
						{
							...noDetail,
							id: 'format-implement',
							status: 'passed',
							attempts: 1,
							durationMs: undefined,
							invocations: 0,
							outputTokens: 0,
							costUsd: 0,
							changedFiles: undefined,
						},
					],
					provenance: 'measured',
				},
			],
		});
	});

	test.each([
		{ going: true, state: 'in-progress' },
		{ going: false, state: 'finished' },
	])('marks the section $state by whether the build is still going', async ({ going, state }) => {
		const section = await buildBuildSection({
			runs: [buildRunOf({ runId: 'run-build', status: RunStatus.Running, steps: [implementStep] })],
			friction: [],
			going,
		});

		expect(section?.state).toBe(state);
	});

	test.each([{ runs: [] }, { runs: [buildRunOf({ runId: 'run-build', steps: [] })] }])(
		'is absent when no run of the family recorded a step',
		async ({ runs }) => {
			const section = await buildBuildSection({ runs, friction: [], going: false });

			expect(section).toBeUndefined();
		},
	);
});
