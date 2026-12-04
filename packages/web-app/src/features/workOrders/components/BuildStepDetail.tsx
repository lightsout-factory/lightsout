import { EvidenceCheckOutcome, type PlanEvidence } from '@lightsout/engine/contracts';
import { formatDuration } from '@lightsout/shared';
import type { ReactNode } from 'react';
import { EvidenceBreakdown } from '#src/features/workOrders/components/EvidenceBreakdown.tsx';
import { ReportedMark } from '#src/features/workOrders/components/ReportedMark.tsx';

type BuildStep = NonNullable<PlanEvidence['build']>['runs'][number]['steps'][number];

interface Props {
	step: BuildStep;
}

const counted = ({ count, noun, plural = `${noun}s` }: { count: number; noun: string; plural?: string }) => `${count} ${count === 1 ? noun : plural}`;

/** One part of what a step did, under its own small heading; a part an agent reported carries the mark the page's footnote explains. */
const Part = ({ title, reported = false, children }: { title: string; reported?: boolean; children: ReactNode }) => (
	<section className="flex flex-col gap-2">
		<h4 className="font-semibold text-sm">
			{title}
			{reported ? <ReportedMark /> : null}
		</h4>
		{children}
	</section>
);

const textClass = 'text-muted-foreground text-sm';

/** How one execution ended, with what kind of execution it was and how long it took. */
const describeCheck = ({ check }: { check: BuildStep['checks'][number] }) =>
	[
		check.outcome,
		check.selfCheck ? "agent's own pre-check" : undefined,
		check.rerun ? 'rerun' : undefined,
		check.durationMs === undefined ? undefined : formatDuration({ ms: check.durationMs }),
	]
		.filter((part) => part !== undefined)
		.join(' · ');

/** Every check the step ran, then what each failed one printed. */
const ChecksPart = ({ checks, repairs }: Pick<BuildStep, 'checks' | 'repairs'>) => {
	const failed = checks.filter((check) => check.outcome === EvidenceCheckOutcome.Failed);
	const title = `Checks · ${counted({ count: checks.length, noun: 'run' })}${failed.length === 0 ? '' : ` · ${failed.length} failed`}`;

	return (
		<Part title={title}>
			{checks.length === 0 ? null : (
				<EvidenceBreakdown
					label="Checks"
					headers={['Check', 'Command', 'Result']}
					rows={checks.map((check, index) => [`${index + 1}. ${check.kind} · ${check.group}`, check.command, describeCheck({ check })])}
				/>
			)}
			{repairs.length === 0 ? null : (
				<p className={textClass}>Repair attempts: {repairs.map(({ gateFamily, attempts }) => `${gateFamily} ${attempts}`).join(', ')}</p>
			)}
			{failed
				.filter((check) => check.output !== undefined)
				.map((check) => (
					<figure key={`${checks.indexOf(check)}`} className="flex flex-col gap-1">
						<figcaption className={textClass}>
							What check {checks.indexOf(check) + 1} printed when it failed ({check.kind} · {check.group})
						</figcaption>
						<pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-muted/40 p-4 font-mono text-xs">{check.output}</pre>
					</figure>
				))}
		</Part>
	);
};

/** What cleanup was handed, what it fixed and what still stands, each finding by its rule as the library names it. */
const CleanupPart = ({ cleanup }: { cleanup: NonNullable<BuildStep['cleanup']> }) => {
	const { rounds, endReason, found, fixed, remaining, carried, reviewFindings } = cleanup;
	const facts = [
		counted({ count: rounds, noun: 'round' }),
		endReason === undefined ? 'still going' : `ended ${endReason}`,
		...(found === undefined ? [] : [`${found} found`, `${fixed.length} fixed`]),
		`${remaining.length} remaining`,
		`${carried} carried forward`,
		`${counted({ count: reviewFindings, noun: 'review finding' })}`,
	];
	const listed = [
		...fixed.map((finding) => [finding.rule, finding.files.join(', '), 'Fixed']),
		...remaining.map((finding) => [finding.rule, finding.files.join(', '), 'Remaining']),
	];

	return (
		<Part title="Cleanup">
			<p className={textClass}>{facts.join(' · ')}</p>
			{listed.length === 0 ? null : <EvidenceBreakdown label="Standards findings" headers={['Rule', 'File', 'Result']} rows={listed} />}
		</Part>
	);
};

const TestReviewsPart = ({ testReviews, testRejections }: Pick<BuildStep, 'testReviews' | 'testRejections'>) => (
	<Part
		title={`Test changes reviewed · ${testReviews.length} · ${testRejections.length === 0 ? 'none rejected' : `${testRejections.length} rejected`}`}
		reported
	>
		{testReviews.length === 0 ? null : (
			<EvidenceBreakdown
				label="Test changes reviewed"
				headers={['File', 'Verdict', 'Why']}
				rows={testReviews.map(({ path, decision, reason }) => [path, decision, reason])}
			/>
		)}
		{testRejections.length === 0 ? null : (
			<ul className="list-disc pl-6 text-sm">
				{testRejections.map((rejection) => (
					<li key={rejection}>{rejection}</li>
				))}
			</ul>
		)}
	</Part>
);

/** Whether a step recorded anything beyond its row of figures. */
export const hasStepDetail = ({ step }: Props) =>
	step.summary !== undefined ||
	step.cleanup !== undefined ||
	step.checks.length +
		step.repairs.length +
		step.acceptanceTests.length +
		step.testReviews.length +
		step.testRejections.length +
		step.searches.length +
		step.judgementCalls.length +
		(step.changedFiles?.length ?? 0) >
		0;

/** Everything one build step recorded, each part under its own heading; a part the step never recorded is not drawn. */
export const BuildStepDetail = ({ step }: Props) => {
	const { summary, acceptanceTests, checks, repairs, testReviews, testRejections, searches, cleanup, judgementCalls, changedFiles = [] } = step;

	return (
		<div className="flex flex-col gap-6 [overflow-wrap:anywhere]">
			{summary === undefined ? null : (
				<Part title="What the agent said it did" reported>
					<p className="text-sm">{summary}</p>
				</Part>
			)}
			{acceptanceTests.length === 0 ? null : (
				<Part title={`Tests written before the code · ${acceptanceTests.length}`}>
					<EvidenceBreakdown
						label="Tests written before the code"
						headers={['Test file', 'Test']}
						rows={acceptanceTests.map(({ testFile, testName }) => [testFile, testName])}
					/>
				</Part>
			)}
			{checks.length + repairs.length === 0 ? null : <ChecksPart checks={checks} repairs={repairs} />}
			{testReviews.length + testRejections.length === 0 ? null : <TestReviewsPart testReviews={testReviews} testRejections={testRejections} />}
			{cleanup === undefined ? null : <CleanupPart cleanup={cleanup} />}
			{searches.length === 0 ? null : (
				<Part title={`Searches for existing code · ${searches.length}`} reported>
					<EvidenceBreakdown
						label="Searches for existing code"
						headers={['Looked for', 'Searched', 'Found']}
						rows={searches.map((search) => [search.symbol, search.searches.join(', '), search.matches.length === 0 ? 'nothing' : search.matches.join(', ')])}
					/>
				</Part>
			)}
			{judgementCalls.length === 0 ? null : (
				<Part title={`Judgement calls · ${judgementCalls.length}`} reported>
					<ul className="flex list-disc flex-col gap-1 pl-6 text-sm">
						{judgementCalls.map((call) => (
							<li key={call}>{call}</li>
						))}
					</ul>
				</Part>
			)}
			{changedFiles.length === 0 ? null : (
				<Part title={`Files changed · ${changedFiles.length}`}>
					<ul className="max-h-64 overflow-auto rounded-xl bg-muted/40 p-4 font-mono text-xs leading-relaxed">
						{changedFiles.map((path) => (
							<li key={path} className="break-all">
								{path}
							</li>
						))}
					</ul>
				</Part>
			)}
		</div>
	);
};
