import type { FrictionRecord } from '#src/contracts/friction/FrictionRecord.ts';
import { EvidenceProvenance } from '#src/contracts/views/planEvidence/EvidenceProvenance.ts';
import { EvidenceSectionState } from '#src/contracts/views/planEvidence/EvidenceSectionState.ts';
import type { PlanEvidence } from '#src/contracts/views/planEvidence/PlanEvidence.ts';
import { buildStepDetail } from '#src/views/getPlanEvidence/buildStepDetail.ts';
import type { BuildRun } from '#src/views/getPlanEvidence/common/types/BuildRun.ts';
import { readStepRecords } from '#src/views/getPlanEvidence/readStepRecords.ts';

interface Params {
	/** The build family; empty before the plan was built. */
	runs: BuildRun[];
	/** The repo's whole friction record, as `readFriction` answers it. */
	friction: FrictionRecord[];
	/** The build run is running, pending or paused. */
	going: boolean;
}

type EvidenceRun = NonNullable<PlanEvidence['build']>['runs'][number];

/** One run's steps: each one's figures as the run summary already states them, never re-counted, with what the step recorded beside them. */
const buildRun = async ({ run: { manifest, summary, runDir }, friction }: { run: BuildRun; friction: FrictionRecord[] }): Promise<EvidenceRun> => {
	const { commands, reviews } = await readStepRecords({ runDir });

	return {
		runId: manifest.runId,
		status: manifest.status,
		updatedAt: manifest.updatedAt,
		wallMs: summary.wallMs,
		activeMs: summary.activeMs,
		gateMs: summary.gateMs,
		steps: summary.steps.flatMap((figures) => {
			const step = manifest.steps.find((recorded) => recorded.id === figures.id);

			return step === undefined
				? []
				: [
						{
							id: figures.id,
							status: figures.status,
							attempts: figures.attempts,
							durationMs: figures.durationMs,
							invocations: figures.invocations,
							outputTokens: figures.outputTokens,
							costUsd: figures.costUsd,
							...buildStepDetail({ step, manifest, commands, reviews, friction }),
						},
					];
		}),
		provenance: EvidenceProvenance.Measured,
	};
};

/** Each family run that recorded a step, in family order; a run that recorded none is left out, and the section is absent when none did. */
export const buildBuildSection = async ({ runs, friction, going }: Params): Promise<PlanEvidence['build']> => {
	const recorded = runs.filter((run) => run.summary.steps.length > 0);

	if (recorded.length === 0) {
		return undefined;
	}

	return {
		state: going ? EvidenceSectionState.InProgress : EvidenceSectionState.Finished,
		runs: await Promise.all(recorded.map((run) => buildRun({ run, friction }))),
	};
};
