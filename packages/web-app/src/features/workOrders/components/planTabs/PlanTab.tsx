import type { PlanWorkspaceView } from '@lightsout/engine/contracts';
import { formatDuration } from '@lightsout/shared';
import { Markdown } from '#src/components/markdown/Markdown/Markdown.tsx';
import { SiteSection } from '#src/components/site/SiteSection.tsx';
import { MetadataTag } from '#src/components/ui/MetadataTag.tsx';
import { Tabs } from '#src/components/ui/Tabs.tsx';
import { TabsVariant } from '#src/constants/TabsVariant.ts';
import { DecisionTable } from '#src/features/workOrders/components/DecisionTable.tsx';
import { DedupDetail } from '#src/features/workOrders/components/DedupDetail.tsx';
import { EvidenceTable } from '#src/features/workOrders/components/EvidenceTable.tsx';
import { FactsDetail } from '#src/features/workOrders/components/FactsDetail.tsx';
import { GradingDetail } from '#src/features/workOrders/components/GradingDetail.tsx';

const noteClass = 'text-muted-foreground text-sm';

/** The drafted plan or overview first, then each phase as its own section, archived ones included. */
const PlanText = ({ workspace }: { workspace: PlanWorkspaceView }) => (
	<div className="flex flex-col gap-10">
		{workspace.planText === undefined ? <p className={noteClass}>No plan drafted yet.</p> : <Markdown text={workspace.planText} variant="article" />}
		{workspace.phases.map((phase) => (
			<SiteSection key={phase.name} title={phase.name}>
				{phase.implemented ? (
					<span>
						<MetadataTag>Implemented</MetadataTag>
					</span>
				) : null}
				<Markdown text={phase.text} variant="article" />
			</SiteSection>
		))}
	</div>
);

/** Each planning step's status as recorded, with its attempts and duration; a running step whose process is gone already reads as failed. */
const PlanningSteps = ({ steps }: { steps: PlanWorkspaceView['planningSteps'] }) =>
	steps.length === 0 ? (
		<p className={noteClass}>No planning steps recorded yet.</p>
	) : (
		<EvidenceTable
			label="Planning steps"
			rows={steps.map((step) => ({
				name: step.id,
				result: step.status ?? 'not run',
				detail: `${step.attempts} ${step.attempts === 1 ? 'attempt' : 'attempts'} · ${formatDuration({ ms: step.durationMs })}`,
			}))}
		/>
	);

interface Props {
	workspace: PlanWorkspaceView;
}

/** Everything planning produced, one record per part: the plan itself, what was decided, what was confirmed in the code, how it graded, and what the duplicate check found. */
export const PlanTab = ({ workspace }: Props) => (
	<Tabs
		variant={TabsVariant.Pill}
		items={[
			{ value: 'text', label: 'Plan text', content: <PlanText workspace={workspace} /> },
			{
				value: 'decisions',
				label: 'Decisions',
				content:
					workspace.decisions === undefined ? <p className={noteClass}>No decisions recorded yet.</p> : <DecisionTable rows={workspace.decisions.decisions} />,
			},
			{ value: 'facts', label: 'Facts checked', content: <FactsDetail facts={workspace.facts} /> },
			{
				value: 'grading',
				label: 'Grading',
				content: <GradingDetail passes={workspace.gradePasses} findings={workspace.gradeFindings} grade={workspace.grade} />,
			},
			{ value: 'duplicates', label: 'Duplicate check', content: <DedupDetail dedup={workspace.dedup} /> },
			{ value: 'steps', label: 'Planning steps', content: <PlanningSteps steps={workspace.planningSteps} /> },
		]}
	/>
);
