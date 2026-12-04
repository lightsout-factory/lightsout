import { PlanEvidence } from '@lightsout/engine/contracts';

type EvidenceRun = NonNullable<PlanEvidence['build']>['runs'][number];

interface Params {
	/** One entry per step; each overrides only what its case reads of a passed implement step that took 1m 05s. */
	steps?: Record<string, unknown>[];
	/** Overrides of the run's own fields. */
	run?: Record<string, unknown>;
}

const stepDefaults = { id: 'implement', status: 'passed', attempts: 1, durationMs: 65_000, invocations: 2, outputTokens: 12_400, costUsd: 1.5 };

/** One passed build run, parsed through the engine's own contract so every default a step carries is filled as the reader fills it. */
export const buildEvidenceRun = ({ steps = [{}], run = {} }: Params = {}): EvidenceRun => {
	const evidence = PlanEvidence.parse({
		name: 'lo-7-search-ranking/001-ranking',
		headline: {},
		build: {
			state: 'finished',
			runs: [
				{
					runId: 'a1b2c3d4-0000-0000-0000-000000000000',
					status: 'passed',
					updatedAt: '2026-01-01T11:00:00.000Z',
					wallMs: 130_000,
					activeMs: 70_000,
					gateMs: 20_000,
					provenance: 'measured',
					...run,
					steps: steps.map((step) => ({ ...stepDefaults, ...step })),
				},
			],
		},
	});

	return evidence.build?.runs[0] as EvidenceRun;
};
