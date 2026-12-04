import { WorkOrderEventKind, type WorkOrderView } from '@lightsout/engine/contracts';
import { GitCommitHorizontal } from 'lucide-react';
import { SiteSection } from '#src/components/site/SiteSection.tsx';
import { pullRequestName } from '#src/features/workOrders/utils/pullRequestName.ts';
import { formatRecentTime } from '#src/utils/formatRecentTime.ts';

type ActivityEvent = WorkOrderView['history'][number];

interface Props {
	/** The work order's record, in the order it was written. */
	history: ActivityEvent[];
	/** The work order's pull request, linked from the event that records its ship. */
	prUrl?: string;
}

const eventTitles: Record<WorkOrderEventKind, string> = {
	[WorkOrderEventKind.PlanAdded]: 'Plan added',
	[WorkOrderEventKind.PlanRetitled]: 'Plan retitled',
	[WorkOrderEventKind.PlanExcluded]: 'Plan excluded',
	[WorkOrderEventKind.ModeChanged]: 'Mode changed',
	[WorkOrderEventKind.ShipRequested]: 'Ship requested',
	[WorkOrderEventKind.ShipRequestWithdrawn]: 'Ship request withdrawn',
	[WorkOrderEventKind.HandBuiltShipAuthorized]: 'Hand-built ship authorized',
	[WorkOrderEventKind.HandBuiltShipAuthorizationWithdrawn]: 'Hand-built ship authorization withdrawn',
	[WorkOrderEventKind.Shipped]: 'Work order shipped',
};

const shortCommitLength = 7;

const countOf = ({ count }: { count: number }) => `${count} ${count === 1 ? 'event' : 'events'}`;

/** The ship by what a reader follows up on: its pull request, and the commit it merged as. */
const ShipDetail = ({ mergeCommit, prUrl }: { mergeCommit: string; prUrl: string | undefined }) => (
	<p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground text-sm">
		{prUrl === undefined ? null : (
			<a href={prUrl} target="_blank" rel="noreferrer" className="text-brand-to hover:underline hover:underline-offset-4">
				{pullRequestName({ prUrl })}
			</a>
		)}
		<span className="inline-flex items-center gap-1.5" title={mergeCommit}>
			<GitCommitHorizontal aria-hidden="true" className="size-4" />
			<span className="font-mono text-xs">{mergeCommit.slice(0, shortCommitLength)}</span>
		</span>
	</p>
);

/**
 * What an event was about, as briefly as its record allows: the ship's pull
 * request and commit, else the plans it names, else the record's own sentence
 * — which is all an event about the whole work order, or one recorded before
 * events named their plans, has to show.
 */
const EventDetail = ({ event: { detail, planIds, mergeCommit }, prUrl }: { event: ActivityEvent; prUrl: string | undefined }) => {
	if (mergeCommit !== undefined) {
		return <ShipDetail mergeCommit={mergeCommit} prUrl={prUrl} />;
	}

	return <p className="break-words text-muted-foreground text-sm">{planIds === undefined ? detail : planIds.join(', ')}</p>;
};

/** What happened to the work order, newest first: each event by what it was, with what it was about beneath. */
export const ActivityTimeline = ({ history, prUrl }: Props) => (
	<SiteSection title="Activity" aside={history.length === 0 ? undefined : countOf({ count: history.length })}>
		{history.length === 0 ? (
			<p className="text-muted-foreground text-sm">Nothing recorded yet.</p>
		) : (
			<ol className="flex flex-col">
				{[...history].reverse().map((event, index, events) => (
					<li key={`${event.at}-${event.detail}`} className="relative flex gap-4 pb-6 last:pb-0">
						{index === events.length - 1 ? null : <span aria-hidden="true" className="absolute top-5 bottom-0 left-1.5 w-px -translate-x-1/2 bg-border" />}
						<span aria-hidden="true" className="relative mt-1.5 size-3 shrink-0 rounded-full bg-muted-foreground" />
						<div className="flex min-w-0 flex-1 flex-col gap-1">
							<div className="flex flex-wrap items-baseline justify-between gap-x-6">
								<p className="font-medium text-sm">{eventTitles[event.kind]}</p>
								<time dateTime={event.at} className="text-muted-foreground text-sm">
									{formatRecentTime({ iso: event.at })}
								</time>
							</div>
							<EventDetail event={event} prUrl={prUrl} />
						</div>
					</li>
				))}
			</ol>
		)}
	</SiteSection>
);
