import type { PlanEvidence, PlanWorkspaceView } from '@lightsout/engine/contracts';
import { SiteSection } from '#src/components/site/SiteSection.tsx';
import { MetadataTag } from '#src/components/ui/MetadataTag.tsx';
import { BuildStepsTable } from '#src/features/workOrders/components/BuildStepsTable.tsx';
import { FigureList } from '#src/features/workOrders/components/FigureList.tsx';
import { ProblemList } from '#src/features/workOrders/components/ProblemList.tsx';
import { ReportedFootnote } from '#src/features/workOrders/components/ReportedFootnote.tsx';
import { describeBuildHighlights } from '#src/features/workOrders/utils/describeBuildHighlights.ts';
import { formatLocalTime } from '#src/utils/formatLocalTime.ts';

type Runs = PlanWorkspaceView['runs'];

type BuildStep = NonNullable<PlanEvidence['build']>['runs'][number]['steps'][number];

/** A step holds something an agent reported: its own summary, a review, a search or a judgement call. */
const hasReportedPart = (step: BuildStep) => step.summary !== undefined || step.testReviews.length + step.searches.length + step.judgementCalls.length > 0;

/** Runs are listed, never linked: the terminal is where a run is read in depth. */
const RunsList = ({ runs }: { runs: Runs }) => (
	<ul className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
		{runs.map((run) => (
			<li key={run.runId} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
				<span className="font-mono">{run.shortId}</span>
				<span className="font-semibold">{run.title}</span>
				<span>{run.status}</span>
				{run.live ? <MetadataTag>Live</MetadataTag> : null}
				<span className="text-muted-foreground text-xs">{formatLocalTime({ iso: run.updatedAt })}</span>
			</li>
		))}
	</ul>
);

interface Props {
	evidence: Pick<PlanEvidence, 'build' | 'tests' | 'checks' | 'cleanup' | 'lines' | 'problems'>;
	/** Every run of the plan the workspace lists, the abandoned ones included. */
	runs: Runs;
}

/** The build, whole: any record that would not read named first, then the figures worth a glance, then each run of it step by step, every step opening onto what it recorded. Any other run of the plan — an earlier attempt, or one still to record a step — is listed beneath. */
export const BuildTab = ({ evidence, runs }: Props) => {
	const built = evidence.build?.runs ?? [];
	const highlights = describeBuildHighlights({ evidence });
	const others = runs.filter((run) => !built.some((buildRun) => buildRun.runId === run.runId));

	return (
		<div className="flex flex-col gap-8 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0">
			<ProblemList problems={evidence.problems} />
			{runs.length + built.length === 0 ? <p className="text-muted-foreground text-sm">No runs yet.</p> : null}
			{highlights.length === 0 ? null : <FigureList figures={highlights} className="gap-x-12" />}
			{built.length === 0 ? null : (
				<SiteSection title="Build">
					{built.map((run) => (
						<BuildStepsTable key={run.runId} run={run} />
					))}
				</SiteSection>
			)}
			{others.length === 0 ? null : (
				<SiteSection title={built.length === 0 ? 'Runs' : 'Other runs'}>
					<RunsList runs={others} />
				</SiteSection>
			)}
			<ReportedFootnote marked={built.some((run) => run.steps.some(hasReportedPart))} />
		</div>
	);
};
