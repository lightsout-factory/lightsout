import type { WorkOrderView } from '@lightsout/engine/contracts';
import { formatCost } from '@lightsout/shared';
import { useQuery } from '@tanstack/react-query';
import { planProgressLabels } from '#src/features/workOrders/constants/planProgressLabels.ts';
import { planEvidenceQueryOptions } from '#src/features/workOrders/queries/planEvidenceQueryOptions.ts';
import { formatLocalTime } from '#src/utils/formatLocalTime.ts';

interface Props {
	/** The work order's folder name. */
	workOrder: string;
	/** The plan's id within it. */
	plan: string;
	/** The plan as the work order's record holds it; absent when the record does not hold it. */
	entry: WorkOrderView['plans'][number] | undefined;
}

/** A plan id opens on its number within the work order. */
const numberOf = ({ plan }: { plan: string }) => /^(\d{3})-/.exec(plan)?.[1];

/** A plan the record holds is named by its number and title; any other by its id alone. */
const titleOf = ({ plan, entry }: Pick<Props, 'plan' | 'entry'>) => {
	const number = numberOf({ plan });

	if (entry === undefined) {
		return plan;
	}

	return number === undefined ? entry.title : `Plan ${number} · ${entry.title}`;
};

/** The plan by its number and title with the stage it has reached, then what is the plan's own: what it cost and when its build last ran. The pull request and the merge are the work order's. */
export const PlanHeader = ({ workOrder, plan, entry }: Props) => {
	const { data: evidence } = useQuery(planEvidenceQueryOptions({ workOrder, plan }));
	const cost = evidence?.headline.recordedCostUsd;
	const builtAt = evidence?.build?.runs.at(-1)?.updatedAt;

	return (
		<header className="flex flex-col gap-5">
			<div className="flex flex-wrap items-center gap-x-5 gap-y-3">
				<h1 className="break-words font-extrabold text-3xl text-drop-navy tracking-tight [text-box:trim-both_ex_alphabetic] md:text-4xl">
					{titleOf({ plan, entry })}
				</h1>
				{entry === undefined ? null : (
					<span className="rounded-full border border-border bg-muted px-4 py-1.5 font-semibold text-drop-navy text-sm">
						{planProgressLabels[entry.progress]}
					</span>
				)}
			</div>
			{cost === undefined && builtAt === undefined ? null : (
				<p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground text-sm">
					{cost === undefined ? null : (
						<span>
							<span className="font-semibold text-drop-navy">{formatCost({ usd: cost.value })}</span> recorded cost
						</span>
					)}
					{builtAt === undefined ? null : <span>Last built {formatLocalTime({ iso: builtAt })}</span>}
				</p>
			)}
		</header>
	);
};
