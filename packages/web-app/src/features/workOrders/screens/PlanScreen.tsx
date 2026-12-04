import type { PlanEvidence } from '@lightsout/engine/contracts';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { SitePageFrame } from '#src/components/site/SitePageFrame.tsx';
import { Tabs } from '#src/components/ui/Tabs.tsx';
import { PlanHeader } from '#src/features/workOrders/components/PlanHeader.tsx';
import { ProblemList } from '#src/features/workOrders/components/ProblemList.tsx';
import { BrainstormTab } from '#src/features/workOrders/components/planTabs/BrainstormTab.tsx';
import { BuildTab } from '#src/features/workOrders/components/planTabs/BuildTab.tsx';
import { PlanTab } from '#src/features/workOrders/components/planTabs/PlanTab.tsx';
import { planEvidenceQueryOptions } from '#src/features/workOrders/queries/planEvidenceQueryOptions.ts';
import { planWorkspaceQueryOptions } from '#src/features/workOrders/queries/planWorkspaceQueryOptions.ts';
import { workOrderViewQueryOptions } from '#src/features/workOrders/queries/workOrderViewQueryOptions.ts';

const noteClass = 'text-muted-foreground text-sm';

/** A tab that reads the record of what lightsout did. Radix mounts only the open tab's content, so the record is asked for only once its tab is opened. */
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

/** One plan, read-only, in the order things happened: how it was talked through, planned and built. How the branch shipped is the work order's. The page opens on the latest stage the plan has reached: its build once a run of it exists, its plan before that. */
export const PlanScreen = ({ workOrder, plan }: Props) => {
	const { data: workspace } = useSuspenseQuery(planWorkspaceQueryOptions({ workOrder, plan }));
	const { data: view } = useSuspenseQuery(workOrderViewQueryOptions({ name: workOrder }));

	return (
		<SitePageFrame
			crumbs={[
				{ label: 'Work orders', link: { to: '/app' } },
				{ label: workOrder, link: { to: '/app/work-orders/$workOrder', params: { workOrder } } },
				{ label: plan },
			]}
		>
			<PlanHeader workOrder={workOrder} plan={plan} entry={view.plans.find(({ id }) => id === plan)} />
			<ProblemList problems={workspace.problems} />
			<Tabs
				defaultValue={workspace.runs.length === 0 ? 'plan' : 'build'}
				items={[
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
