import { EvidenceSectionState, type PlanEvidence, type PlanWorkspaceView } from '@lightsout/engine/contracts';
import { SiteSection } from '#src/components/site/SiteSection.tsx';
import { MetadataTag } from '#src/components/ui/MetadataTag.tsx';
import { EvidenceTable, type EvidenceTableRow } from '#src/features/workOrders/components/EvidenceTable.tsx';
import { buildBuildRows } from '#src/features/workOrders/components/PlanEvidenceDetail/buildBuildRows.tsx';
import { buildPlanRows } from '#src/features/workOrders/components/PlanEvidenceDetail/buildPlanRows.tsx';
import { buildShipRows } from '#src/features/workOrders/components/PlanEvidenceDetail/buildShipRows.tsx';

/** One stage of the plan's life as a table, marked while a step behind it is still going. A stage with nothing recorded is not drawn. */
const StageSection = ({ title, rows, inProgress }: { title: string; rows: EvidenceTableRow[]; inProgress: boolean }) =>
	rows.length === 0 ? null : (
		<SiteSection title={title}>
			{inProgress ? (
				<span>
					<MetadataTag>In progress</MetadataTag>
				</span>
			) : null}
			<EvidenceTable label={title} rows={rows} />
		</SiteSection>
	);

const isGoing = ({ sections }: { sections: ({ state: EvidenceSectionState } | undefined)[] }) =>
	sections.some((section) => section?.state === EvidenceSectionState.InProgress);

interface Props {
	evidence: PlanEvidence;
	/** The planning records the page already holds: the grade, the facts and the duplicate check. */
	workspace: Pick<PlanWorkspaceView, 'grade' | 'gradePasses' | 'facts' | 'dedup'>;
}

/** What lightsout did for the plan, in the order it happened: planned, built, shipped. Unreadable records are named first. */
export const PlanEvidenceDetail = ({ evidence, workspace }: Props) => {
	const { plan, tests, checks, cleanup, agents, ship } = evidence;
	const planRows = plan === undefined ? [] : buildPlanRows({ plan, workspace });
	const buildRows = buildBuildRows(evidence);
	const shipRows = buildShipRows(evidence);

	return (
		<div className="flex flex-col gap-8 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0">
			{evidence.problems.length === 0 ? null : (
				<ul className="flex list-disc flex-col gap-1 rounded-2xl border border-border bg-muted/40 py-4 pr-5 pl-10 text-sm">
					{evidence.problems.map((problem) => (
						<li key={problem}>{problem}</li>
					))}
				</ul>
			)}
			{planRows.length + buildRows.length + shipRows.length === 0 ? <p className="text-muted-foreground text-sm">No evidence recorded yet.</p> : null}
			<StageSection title="Plan" rows={planRows} inProgress={isGoing({ sections: [plan] })} />
			<StageSection title="Build" rows={buildRows} inProgress={isGoing({ sections: [tests, checks, cleanup, agents] })} />
			<StageSection title={ship === undefined ? 'Totals' : 'Ship'} rows={shipRows} inProgress={isGoing({ sections: [ship] })} />
		</div>
	);
};
