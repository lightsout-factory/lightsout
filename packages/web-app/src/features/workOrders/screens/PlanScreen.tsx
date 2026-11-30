import type { PlanEvidence } from '@lightsout/engine/contracts';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { SitePageFrame } from '#src/components/site/SitePageFrame.tsx';
import { Tabs } from '#src/components/ui/Tabs.tsx';
import { PlanEvidenceDetail } from '#src/features/workOrders/components/PlanEvidenceDetail/PlanEvidenceDetail.tsx';
import { BrainstormTab } from '#src/features/workOrders/components/planTabs/BrainstormTab.tsx';
import { BuildTab } from '#src/features/workOrders/components/planTabs/BuildTab.tsx';
import { PlanTab } from '#src/features/workOrders/components/planTabs/PlanTab.tsx';
import { planEvidenceQueryOptions } from '#src/features/workOrders/queries/planEvidenceQueryOptions.ts';
import { planWorkspaceQueryOptions } from '#src/features/workOrders/queries/planWorkspaceQueryOptions.ts';

const noteClass = 'text-muted-foreground text-sm';

/** A tab that reads the evidence summary. Radix mounts only the open tab's content, and the tabs that read it share one cached query. */
const WithEvidence = ({ workOrder, plan, children }: { workOrder: string; plan: string; children: (evidence: PlanEvidence) => ReactNode }) => {
	const { data: evidence, isPending, isError } = useQuery(planEvidenceQueryOptions({ workOrder, plan }));

	if (isPending) {
		return <p className={noteClass}>Loading…</p>;
	}

	if (isError) {
		return <p className={noteClass}>The record of what lightsout did could not be read.</p>;
	}

	return children(evidence);
};

interface Props {
	/** The work order's folder name. */
	workOrder: string;
	/** The plan's id within it. */
	plan: string;
}

/** One plan, read-only, in the order things happened: the summary first, then how it was talked through, planned and built. How the branch shipped is the work order's. */
export const PlanScreen = ({ workOrder, plan }: Props) => {
	const { data: workspace } = useSuspenseQuery(planWorkspaceQueryOptions({ workOrder, plan }));

	return (
		<SitePageFrame
			crumbs={[
				{ label: 'Work orders', link: { to: '/app' } },
				{ label: workOrder, link: { to: '/app/work-orders/$workOrder', params: { workOrder } } },
				{ label: plan },
			]}
		>
			<h1 className="break-words font-extrabold font-mono text-3xl text-drop-navy tracking-tight md:text-4xl">{plan}</h1>
			{workspace.problems.length === 0 ? null : (
				<ul className="flex list-disc flex-col gap-1 rounded-2xl border border-border bg-muted/40 py-4 pr-5 pl-10 text-sm">
					{workspace.problems.map((problem) => (
						<li key={problem}>{problem}</li>
					))}
				</ul>
			)}
			<Tabs
				items={[
					{
						value: 'summary',
						label: 'Summary',
						content: (
							<WithEvidence workOrder={workOrder} plan={plan}>
								{(evidence) => <PlanEvidenceDetail evidence={evidence} workspace={workspace} />}
							</WithEvidence>
						),
					},
					{ value: 'brainstorm', label: 'Brainstorm', content: <BrainstormTab workspace={workspace} /> },
					{ value: 'plan', label: 'Plan', content: <PlanTab workspace={workspace} /> },
					{
						value: 'build',
						label: 'Build',
						content: (
							<WithEvidence workOrder={workOrder} plan={plan}>
								{(evidence) => <BuildTab evidence={evidence} runs={workspace.runs} />}
							</WithEvidence>
						),
					},
				]}
			/>
		</SitePageFrame>
	);
};
