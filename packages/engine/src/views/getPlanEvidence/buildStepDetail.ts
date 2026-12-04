import { stripVTControlCharacters } from 'node:util';
import { buildCleanupSummary } from '#src/common/buildCleanupSummary.ts';
import { ledgerTestsStepId } from '#src/common/constants/ledgerTestsStepId.ts';
import { selfCheckStepPrefix } from '#src/common/selfCheck/selfCheckStepPrefix.ts';
import { FrictionKind } from '#src/contracts/friction/FrictionEntry/FrictionKind.ts';
import type { FrictionRecord } from '#src/contracts/friction/FrictionRecord.ts';
import { RefactorStepReport } from '#src/contracts/run/RefactorStepReport.ts';
import type { RunManifest } from '#src/contracts/run/RunManifest.ts';
import type { StepRecord } from '#src/contracts/run/StepRecord.ts';
import type { TestReviewRecord } from '#src/contracts/run/TestReviewRecord.ts';
import { EvidenceCheckOutcome } from '#src/contracts/views/planEvidence/EvidenceCheckOutcome.ts';
import type { PlanEvidence } from '#src/contracts/views/planEvidence/PlanEvidence.ts';
import { WorkReport } from '#src/contracts/work/WorkReport.ts';
import type { CommandLogRecord } from '#src/views/getPlanEvidence/readStepRecords.ts';

type BuildStep = NonNullable<PlanEvidence['build']>['runs'][number]['steps'][number];

type StepDetail = Pick<
	BuildStep,
	'changedFiles' | 'summary' | 'checks' | 'repairs' | 'acceptanceTests' | 'testReviews' | 'testRejections' | 'searches' | 'cleanup' | 'judgementCalls'
>;

interface Params {
	step: StepRecord;
	manifest: RunManifest;
	/** The run's whole command log. */
	commands: CommandLogRecord[];
	/** Every test review the run held. */
	reviews: TestReviewRecord[];
	/** The repo's whole friction record, as `readFriction` answers it. */
	friction: FrictionRecord[];
}

const outcomeOf = ({ command }: { command: CommandLogRecord }) => {
	if (command.skipped) {
		return EvidenceCheckOutcome.Skipped;
	}

	return command.exitCode === 0 ? EvidenceCheckOutcome.Passed : EvidenceCheckOutcome.Failed;
};

/** The step's own checks and its agents' pre-checks, in the order the log holds them. */
const checksOf = ({ step, commands }: Pick<Params, 'step' | 'commands'>): StepDetail['checks'] =>
	commands
		.filter((command) => command.step === step.id || command.step === `${selfCheckStepPrefix}${step.id}`)
		.map((command) => ({
			kind: command.kind,
			group: command.group,
			command: command.command,
			outcome: outcomeOf({ command }),
			durationMs: command.durationMs,
			rerun: command.rerun === true,
			selfCheck: command.step !== step.id,
			// Printed for a terminal, read on a page: its colour codes are noise there.
			output: command.outputTail === undefined ? undefined : stripVTControlCharacters(command.outputTail),
		}));

/** The contract decides, never the step id: a single agent's report, or the last report of a cleanup pass. */
const summaryOf = ({ step }: Pick<Params, 'step'>) =>
	WorkReport.safeParse(step.report).data?.summary ?? RefactorStepReport.safeParse(step.report).data?.lastReport?.summary;

const cleanupOf = ({ step }: Pick<Params, 'step'>): StepDetail['cleanup'] => {
	const cleanup = buildCleanupSummary({ step });

	return cleanup === undefined
		? undefined
		: {
				rounds: cleanup.rounds,
				endReason: cleanup.endReason,
				found: cleanup.targetedFindings,
				fixed: cleanup.fixedSites,
				remaining: cleanup.remainingSites,
				carried: cleanup.carriedFindings,
				reviewFindings: cleanup.reviewFindings,
			};
};

/** What one step did beyond its row of figures, each part read from the record that holds it; a part the step never recorded is empty or absent. */
export const buildStepDetail = ({ step, manifest, commands, reviews, friction }: Params): StepDetail => {
	const held = reviews.filter((review) => review.checkpoint === step.id);

	return {
		changedFiles: step.changedFiles,
		summary: summaryOf({ step }),
		checks: checksOf({ step, commands }),
		repairs: Object.entries(step.verification?.repairAttempts ?? {}).map(([gateFamily, attempts]) => ({ gateFamily, attempts })),
		acceptanceTests:
			step.id === ledgerTestsStepId ? manifest.acceptanceTests.map(({ criterion, testFile, testName }) => ({ criterion, testFile, testName })) : [],
		testReviews: held.flatMap((review) => review.verdicts.map(({ path, decision, reason }) => ({ path, decision, reason }))),
		testRejections: held.flatMap((review) => review.rejections),
		searches: (WorkReport.safeParse(step.report).data?.priorArt ?? []).map(({ symbol, searches, matches }) => ({ symbol, searches, matches })),
		cleanup: cleanupOf({ step }),
		judgementCalls: friction
			.filter((entry) => entry.kind === FrictionKind.Decision && entry.runId === manifest.runId && entry.step === step.id)
			.map((entry) => entry.detail),
	};
};
