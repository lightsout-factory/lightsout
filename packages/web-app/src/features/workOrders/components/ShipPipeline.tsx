import { RunStatus, ShippingStepId, type WorkOrderView } from '@lightsout/engine/contracts';
import { formatDuration } from '@lightsout/shared';
import { Check, Circle, LoaderCircle, type LucideIcon, Pause, X } from 'lucide-react';
import { SiteSection } from '#src/components/site/SiteSection.tsx';
import { cn } from '#src/utils/cn.ts';

type ShipStep = WorkOrderView['shipSteps'][number];

interface Props {
	/** The ship's steps in the order they run; a step not reached yet has no status. */
	steps: ShipStep[];
}

const stepLabels: Record<ShippingStepId, string> = {
	[ShippingStepId.Integrate]: 'Integrate',
	[ShippingStepId.Push]: 'Push',
	[ShippingStepId.PullRequest]: 'Pull request',
	[ShippingStepId.Checks]: 'Checks',
	[ShippingStepId.Merge]: 'Merge',
	[ShippingStepId.Sync]: 'Sync',
};

interface StepDisplay {
	icon: LucideIcon;
	/** Said under the step's name in place of a time; a passed step shows its time instead. */
	word?: string;
	className: string;
}

const neutral = 'border-border bg-muted text-muted-foreground';

const notRun: StepDisplay = { icon: Circle, word: 'Not run', className: 'border-border border-dashed bg-background text-transparent' };

const stopped: StepDisplay = { icon: X, word: 'Failed', className: 'border-destructive bg-destructive/10 text-destructive' };

const statusDisplays: Record<RunStatus, StepDisplay> = {
	[RunStatus.Pending]: { ...notRun, word: 'Waiting' },
	[RunStatus.Running]: { icon: LoaderCircle, word: 'Running', className: cn(neutral, '[&>svg]:animate-spin') },
	[RunStatus.Passed]: { icon: Check, className: 'border-border bg-muted text-drop-navy' },
	[RunStatus.Failed]: stopped,
	[RunStatus.PausedRateLimit]: { icon: Pause, word: 'Paused', className: neutral },
	[RunStatus.PausedBudget]: { icon: Pause, word: 'Paused', className: neutral },
	[RunStatus.Escalated]: { ...stopped, word: 'Escalated' },
};

const displayOf = ({ status }: Pick<ShipStep, 'status'>) => (status === undefined ? notRun : statusDisplays[status]);

/** A passed step says how long it took; a step too quick to time in whole seconds says so, never a bare zero. */
const timeOf = ({ durationMs }: Pick<ShipStep, 'durationMs'>) => {
	if (durationMs === undefined) {
		return undefined;
	}

	return durationMs < 1000 ? 'under 1s' : formatDuration({ ms: durationMs });
};

const Step = ({ step, last }: { step: ShipStep; last: boolean }) => {
	const { icon: Icon, word, className } = displayOf(step);

	return (
		<li className="relative flex flex-1 items-start gap-4 pb-6 last:pb-0 sm:flex-col sm:gap-3 sm:pr-4 sm:pb-0 sm:last:flex-none sm:last:pr-0">
			{last ? null : (
				<span
					aria-hidden="true"
					className="absolute top-10 bottom-0 left-5 w-px -translate-x-1/2 bg-border sm:top-5 sm:right-0 sm:bottom-auto sm:left-10 sm:h-px sm:w-auto sm:translate-x-0"
				/>
			)}
			<span className={cn('relative flex size-10 shrink-0 items-center justify-center rounded-full border', className)}>
				<Icon aria-hidden="true" className="size-5" strokeWidth={2.5} />
			</span>
			<span className="flex flex-col gap-0.5 pt-1.5 sm:pt-0">
				<span className="font-medium text-sm">{stepLabels[step.id]}</span>
				<span className="text-muted-foreground text-sm">{word ?? timeOf(step)}</span>
			</span>
		</li>
	);
};

/** How the branch's ship went, one step after another: across the page where there is room, down it where there is not. Each step starts flush left, so the first lines up with everything else on the page. */
export const ShipPipeline = ({ steps }: Props) => {
	const passed = steps.filter((step) => step.status === RunStatus.Passed).length;

	return (
		<SiteSection title="Ship pipeline" aside={`${passed} of ${steps.length} passed`}>
			<ol className="flex flex-col sm:flex-row">
				{steps.map((step, index) => (
					<Step key={step.id} step={step} last={index === steps.length - 1} />
				))}
			</ol>
		</SiteSection>
	);
};
