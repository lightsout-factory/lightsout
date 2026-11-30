import { PlanProgress, ShipStatus, type WorkOrderEvidenceTotals, WorkOrderMode, type WorkOrderView } from '@lightsout/engine/contracts';
import { formatCost } from '@lightsout/shared';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ChevronRight, GitPullRequest } from 'lucide-react';
import { SitePageFrame } from '#src/components/site/SitePageFrame.tsx';
import { SiteSection } from '#src/components/site/SiteSection.tsx';
import { ActivityTimeline } from '#src/features/workOrders/components/ActivityTimeline.tsx';
import { ShipPipeline } from '#src/features/workOrders/components/ShipPipeline.tsx';
import { workOrderStatusBadgeClasses } from '#src/features/workOrders/constants/workOrderStatusBadgeClasses.ts';
import { workOrderStatusLabels } from '#src/features/workOrders/constants/workOrderStatusLabels.ts';
import { planEvidenceQueryOptions } from '#src/features/workOrders/queries/planEvidenceQueryOptions.ts';
import { workOrderEvidenceQueryOptions } from '#src/features/workOrders/queries/workOrderEvidenceQueryOptions.ts';
import { workOrderViewQueryOptions } from '#src/features/workOrders/queries/workOrderViewQueryOptions.ts';
import { describePlanFigures } from '#src/features/workOrders/utils/describePlanFigures.ts';
import { pullRequestName } from '#src/features/workOrders/utils/pullRequestName.ts';
import { cn } from '#src/utils/cn.ts';
import { formatLocalTime } from '#src/utils/formatLocalTime.ts';

const progressLabels: Record<PlanProgress, string> = {
	[PlanProgress.Planning]: 'Planning',
	[PlanProgress.Ready]: 'Ready',
	[PlanProgress.Implementing]: 'Implementing',
	[PlanProgress.Implemented]: 'Implemented',
	[PlanProgress.Failed]: 'Failed',
};

/** A work order holding one plan is named by that plan's title; any other by its folder, since nothing on disk holds the ticket's own title. */
const titleOf = ({ view }: { view: WorkOrderView }) => {
	const [only, ...others] = view.plans;
	const title = only !== undefined && others.length === 0 ? only.title : view.summary.name;

	return view.summary.ticketRef === undefined ? title : `${view.summary.ticketRef} · ${title}`;
};

/** Where the work lives: its pull request once it has one, and its branch until then. */
const WorkLocation = ({ summary: { branch, prUrl } }: Pick<WorkOrderView, 'summary'>) =>
	prUrl === undefined ? (
		<span className="break-all font-mono">{branch}</span>
	) : (
		<a href={prUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-brand-to hover:underline hover:underline-offset-4">
			<GitPullRequest aria-hidden="true" className="size-4" />
			{pullRequestName({ prUrl })}
		</a>
	);

/** Why the last ship stopped, directly under the status it explains. */
const BlockedNote = ({ shipResult }: { shipResult: NonNullable<WorkOrderView['shipResult']> }) => (
	<div className="flex flex-col gap-2 rounded-2xl border border-border bg-muted/40 px-5 py-4 text-sm">
		<p className="font-semibold">
			The last ship was blocked
			{shipResult.reason === undefined ? null : <span className="font-mono font-normal"> · {shipResult.reason}</span>}
		</p>
		{shipResult.detail === undefined ? null : <p className="text-muted-foreground">{shipResult.detail}</p>}
		{shipResult.failingChecks.length === 0 ? null : (
			<ul className="list-disc pl-6 font-mono text-xs">
				{shipResult.failingChecks.map((check) => (
					<li key={check}>{check}</li>
				))}
			</ul>
		)}
	</div>
);

/** Where the work order stands, then one line saying where the work lives, when it merged and what all its plans cost; a total that misses a plan says how many it covers. The ticket is plain text: nothing on disk holds its link, and the app never asks the tracker. */
const WorkOrderHeader = ({ view, totals }: { view: WorkOrderView; totals: WorkOrderEvidenceTotals | undefined }) => {
	const recorded = totals === undefined || totals.plansCovered === 0 ? undefined : totals;
	const mergedAt = recorded?.headline.mergedAt;

	return (
		<header className="flex flex-col gap-5">
			<div className="flex flex-wrap items-center gap-x-5 gap-y-3">
				<h1 className="break-words font-extrabold text-3xl text-drop-navy tracking-tight [text-box:trim-both_ex_alphabetic] md:text-4xl">
					{titleOf({ view })}
				</h1>
				<span className={cn('rounded-full border px-4 py-1.5 font-semibold text-sm', workOrderStatusBadgeClasses[view.summary.status])}>
					{workOrderStatusLabels[view.summary.status]}
				</span>
			</div>
			<p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground text-sm">
				<WorkLocation summary={view.summary} />
				{mergedAt === undefined ? null : <span>Merged {formatLocalTime({ iso: mergedAt })}</span>}
				{view.mode === WorkOrderMode.MultiplePlan ? <span>Multiple plans</span> : null}
				{recorded?.headline.recordedCostUsd === undefined ? null : (
					<span>
						<span className="font-semibold text-drop-navy">{formatCost({ usd: recorded.headline.recordedCostUsd.value })}</span> recorded cost
						{recorded.plansCovered === recorded.plansCounted ? null : ` for ${recorded.plansCovered} of ${recorded.plansCounted} plans`}
					</span>
				)}
			</p>
			{view.shipResult?.status === ShipStatus.Blocked ? <BlockedNote shipResult={view.shipResult} /> : null}
			{(totals?.problems ?? []).map((problem) => (
				<p key={problem} className="text-sm">
					{problem}
				</p>
			))}
		</header>
	);
};

/** A work order holding no plan 001 in single-plan mode is built from the ticket body, with how far that build got. */
const TicketBodyNote = ({ build }: { build: WorkOrderView['ticketBodyBuild'] }) => {
	const progress = build === undefined ? '' : ` · ${progressLabels[build.progress]} since ${formatLocalTime({ iso: build.startedAt })}`;

	return <p className="text-muted-foreground text-sm">Built from the ticket body{progress}</p>;
};

/** The plan's own figures, fetched after the page paints, each under its label; a plan with none recorded yet shows only its name and stage. */
const PlanFigures = ({ workOrder, plan }: { workOrder: string; plan: string }) => {
	const { data: evidence } = useQuery(planEvidenceQueryOptions({ workOrder, plan }));
	const figures = evidence === undefined ? [] : describePlanFigures({ evidence });

	return figures.length === 0 ? null : (
		<dl className="flex shrink-0 gap-8">
			{figures.map(({ label, value }) => (
				<div key={label} className="flex flex-col gap-1">
					<dt className="text-muted-foreground text-sm">{label}</dt>
					<dd className="font-bold text-drop-navy text-lg">{value}</dd>
				</div>
			))}
		</dl>
	);
};

/** The whole row is the plan's link, so the page reads as a way in to its plans: what the plan is on the left, its figures and the way in on the right. It is a plain row, never a boxed card, so its text starts on the same left edge as every other part of the page. */
const PlanCard = ({ workOrder, plan }: { workOrder: string; plan: WorkOrderView['plans'][number] }) => (
	<li>
		<Link
			to="/app/work-orders/$workOrder/plans/$plan"
			params={{ workOrder, plan: plan.id }}
			className="group flex flex-wrap items-center gap-x-8 gap-y-4 rounded-2xl border border-border bg-card px-6 py-5 shadow-sm transition-colors hover:border-primary"
		>
			<span className="flex min-w-0 flex-1 flex-col gap-1.5">
				<span className="flex flex-wrap items-center gap-x-3 gap-y-1">
					<span className="font-bold text-drop-navy text-lg">{plan.title}</span>
					<span className="rounded-md bg-muted px-2.5 py-0.5 text-muted-foreground-strong text-sm">{progressLabels[plan.progress]}</span>
					{plan.exclusion === undefined ? null : <span className="text-muted-foreground text-sm">Excluded — {plan.exclusion.reason}</span>}
				</span>
				<span className="font-mono text-muted-foreground text-xs">{plan.id}</span>
			</span>
			<PlanFigures workOrder={workOrder} plan={plan.id} />
			<ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground transition-colors group-hover:text-drop-navy" />
		</Link>
	</li>
);

const PlansSection = ({ view }: { view: WorkOrderView }) => (
	<SiteSection title="Plans">
		{view.builtFromTicketBody ? <TicketBodyNote build={view.ticketBodyBuild} /> : null}
		{view.plans.length === 0 && !view.builtFromTicketBody ? <p className="text-muted-foreground text-sm">No plans yet.</p> : null}
		{view.plans.length === 0 ? null : (
			<ul className="flex flex-col gap-4">
				{view.plans.map((plan) => (
					<PlanCard key={plan.id} workOrder={view.summary.name} plan={plan} />
				))}
			</ul>
		)}
	</SiteSection>
);

interface Props {
	/** The folder's name under the work-orders directory. */
	name: string;
}

/** One work order: where it stands, then its plans as the way in. Then how its ship went, step by step, and what its record holds. */
export const WorkOrderScreen = ({ name }: Props) => {
	const { data: view } = useSuspenseQuery(workOrderViewQueryOptions({ name }));
	const { data: totals } = useQuery(workOrderEvidenceQueryOptions({ name }));

	return (
		<SitePageFrame crumbs={[{ label: 'Work orders', link: { to: '/app' } }, { label: name }]}>
			<WorkOrderHeader view={view} totals={totals} />
			<PlansSection view={view} />
			{view.shipSteps.length === 0 ? null : <ShipPipeline steps={view.shipSteps} />}
			<ActivityTimeline history={view.history} prUrl={view.summary.prUrl} />
		</SitePageFrame>
	);
};
