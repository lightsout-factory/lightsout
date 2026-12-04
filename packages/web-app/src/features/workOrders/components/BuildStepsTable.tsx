import { type PlanEvidence, RunStatus } from '@lightsout/engine/contracts';
import { formatCost, formatDuration, formatShortRunId, formatTokenCount } from '@lightsout/shared';
import { Check, ChevronRight, X } from 'lucide-react';
import { Fragment, useState } from 'react';
import { BuildStepDetail, hasStepDetail } from '#src/features/workOrders/components/BuildStepDetail.tsx';

type BuildRun = NonNullable<PlanEvidence['build']>['runs'][number];

type BuildStep = BuildRun['steps'][number];

interface Props {
	/** One run of the plan's build, with its steps in the order the pipeline ran them. */
	run: BuildRun;
}

const none = '—';

const headers = ['Step', 'Tries', 'Time', 'Agents', 'Output', 'Cost', 'Files'];

const cellClass = 'px-4 py-2.5 first:pl-10 last:pr-6';

const numberClass = `${cellClass} whitespace-nowrap text-right tabular-nums`;

/** A step that used no agent has no agent figure to show, so each reads as a dash, never a zero. */
const figuresOf = ({ step }: { step: Pick<BuildStep, 'invocations' | 'outputTokens' | 'costUsd'> & { files: number | undefined } }) => [
	step.invocations === 0 ? none : String(step.invocations),
	step.outputTokens === 0 ? none : formatTokenCount({ count: step.outputTokens }),
	step.costUsd === 0 ? none : formatCost({ usd: step.costUsd }),
	step.files === undefined ? none : String(step.files),
];

const sum = ({ steps, figure }: { steps: BuildStep[]; figure: (step: BuildStep) => number }) => steps.reduce((total, step) => total + figure(step), 0);

/** A step is ticked when it passed and crossed with its status beside it when it did not. */
const StepName = ({ step: { id, status } }: { step: BuildStep }) => {
	const passed = status === RunStatus.Passed;
	const Icon = passed ? Check : X;

	return (
		<span className="flex items-center gap-2.5">
			<Icon aria-hidden="true" className={`size-4 shrink-0 ${passed ? 'text-drop-navy' : 'text-destructive'}`} strokeWidth={2.5} />
			<span className="font-mono">{id}</span>
			{passed ? null : <span className="text-muted-foreground">{status}</span>}
		</span>
	);
};

/** One step's figures, and beneath them, once opened, everything the step recorded. A step that recorded nothing more has nothing to open. */
const StepRow = ({ step }: { step: BuildStep }) => {
	const [open, setOpen] = useState(false);
	const openable = hasStepDetail({ step });

	return (
		<Fragment>
			<tr className="border-border border-t">
				<th scope="row" className={`${cellClass} font-normal`}>
					{openable ? (
						<button
							type="button"
							aria-expanded={open}
							onClick={() => setOpen((was) => !was)}
							className="-ml-6 flex cursor-pointer items-center gap-1 text-left hover:text-drop-navy"
						>
							<ChevronRight aria-hidden="true" className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-90' : ''}`} />
							<StepName step={step} />
						</button>
					) : (
						<StepName step={step} />
					)}
				</th>
				<td className={numberClass}>{step.attempts}</td>
				<td className={numberClass}>{formatDuration({ ms: step.durationMs })}</td>
				{figuresOf({ step: { ...step, files: step.changedFiles?.length } }).map((figure, index) => (
					<td key={headers[index + 3]} className={numberClass}>
						{figure}
					</td>
				))}
			</tr>
			{open ? (
				<tr className="border-border border-t bg-muted/20">
					<td colSpan={headers.length} className="px-6 py-5">
						<BuildStepDetail step={step} />
					</td>
				</tr>
			) : null}
		</Fragment>
	);
};

/** One build run as `lightsout status` prints it: how it ended and how long it took, then each step with its tries, time, agents, output, cost and files, and their totals. A step opens to show what it recorded. */
export const BuildStepsTable = ({ run }: Props) => {
	const { steps } = run;
	const files = steps.some((step) => step.changedFiles !== undefined) ? sum({ steps, figure: (step) => step.changedFiles?.length ?? 0 }) : undefined;
	const totals = figuresOf({
		step: {
			invocations: sum({ steps, figure: (step) => step.invocations }),
			outputTokens: sum({ steps, figure: (step) => step.outputTokens }),
			costUsd: sum({ steps, figure: (step) => step.costUsd }),
			files,
		},
	});
	const label = `Run ${formatShortRunId({ runId: run.runId })}`;

	return (
		<div className="flex flex-col gap-3">
			<p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground text-sm">
				<span className="font-mono text-foreground">{label}</span>
				<span>{run.status}</span>
				<span>{formatDuration({ ms: run.wallMs })} wall</span>
				<span>{formatDuration({ ms: run.activeMs })} active</span>
				<span>{formatDuration({ ms: run.gateMs })} in checks</span>
			</p>
			<div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
				<table aria-label={label} className="w-full border-collapse text-left text-sm">
					<thead>
						<tr className="text-muted-foreground">
							{headers.map((header, index) => (
								<th key={header} scope="col" className={`${index === 0 ? cellClass : numberClass} pt-3.5 font-medium`}>
									{header}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{steps.map((step) => (
							<StepRow key={step.id} step={step} />
						))}
					</tbody>
					<tfoot>
						<tr className="border-border border-t font-bold text-drop-navy">
							<th scope="row" className={`${cellClass} pb-3.5`}>
								Total
							</th>
							<td className={`${numberClass} pb-3.5`}>{none}</td>
							<td className={`${numberClass} pb-3.5`}>{formatDuration({ ms: run.activeMs })}</td>
							{totals.map((figure, index) => (
								<td key={headers[index + 3]} className={`${numberClass} pb-3.5`}>
									{figure}
								</td>
							))}
						</tr>
					</tfoot>
				</table>
			</div>
		</div>
	);
};
