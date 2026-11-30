import { EvidenceProvenance, type PlanEvidence, type PlanWorkspaceView } from '@lightsout/engine/contracts';
import { SiteSection } from '#src/components/site/SiteSection.tsx';
import { MetadataTag } from '#src/components/ui/MetadataTag.tsx';
import { EvidenceBreakdown } from '#src/features/workOrders/components/EvidenceBreakdown.tsx';
import { EvidenceTable, type EvidenceTableRow } from '#src/features/workOrders/components/EvidenceTable.tsx';
import { formatLocalTime } from '#src/utils/formatLocalTime.ts';

type Tests = NonNullable<PlanEvidence['tests']>;

type Checks = NonNullable<PlanEvidence['checks']>;

type Cleanup = NonNullable<PlanEvidence['cleanup']>;

const noteClass = 'text-muted-foreground text-sm';

const isReported = ({ provenance }: { provenance: EvidenceProvenance }) => provenance === EvidenceProvenance.Reported;

/** Runs are listed, never linked: the terminal is where a run is read in depth. */
const RunsList = ({ runs }: { runs: PlanWorkspaceView['runs'] }) =>
	runs.length === 0 ? (
		<p className={noteClass}>No runs yet.</p>
	) : (
		<ul className="flex flex-col divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
			{runs.map((run) => (
				<li key={run.runId} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
					<span className="font-mono">{run.shortId}</span>
					<span className="font-semibold">{run.title}</span>
					<span>{run.status}</span>
					{run.live ? <MetadataTag>Live</MetadataTag> : null}
					<span className="text-muted-foreground text-xs">{formatLocalTime({ iso: run.updatedAt })}</span>
				</li>
			))}
		</ul>
	);

/** A figure never recorded gets no row, so it never reads as a zero. */
const testsRows = ({ tests }: { tests: Tests }): EvidenceTableRow[] => [
	...(tests.acceptanceTests === undefined ? [] : [{ name: 'Acceptance tests written before the code', result: tests.acceptanceTests.value }]),
	...(tests.reviewedFiles === undefined
		? []
		: [{ name: 'Test file changes reviewed', result: tests.reviewedFiles.value, reported: isReported(tests.reviewedFiles) }]),
	...(tests.rejections === undefined ? [] : [{ name: 'Test file changes rejected', result: tests.rejections.value, reported: isReported(tests.rejections) }]),
	...(tests.testCount === undefined ? [] : [{ name: 'Tests before and after', result: `${tests.testCount.before.value} → ${tests.testCount.after.value}` }]),
];

/** The agents' own pre-checks are their own row, never counted with the check runs. */
const checksRows = ({ checks }: { checks: Checks }): EvidenceTableRow[] => [
	{ name: 'Check runs', result: checks.gateRuns.value },
	{ name: 'Failed', result: checks.failed.value },
	{ name: 'Fixed after failing', result: checks.fixed.value },
	{ name: 'Pre-checks run by agents', result: checks.selfChecks.value },
	...checks.repairs.map(({ gateFamily, attempts }) => ({ name: `Repair attempts · ${gateFamily}`, result: attempts.value })),
];

const findingRows = ({ findings, result }: { findings: NonNullable<Cleanup['standards']>['fixed']; result: string }) =>
	findings.map((finding) => [finding.rule, finding.files.join(', '), result]);

/** A cleanup that never ran says so, so it never reads as one that ran clean. */
const StandardsPart = ({ standards }: { standards: Cleanup['standards'] }) => {
	if (standards === undefined) {
		return <p className={noteClass}>Cleanup has not run.</p>;
	}

	const { found, fixed, remaining, carried, reviewFindings } = standards;
	const listed = [...findingRows({ findings: fixed, result: 'Fixed' }), ...findingRows({ findings: remaining, result: 'Remaining' })];

	return (
		<>
			<EvidenceTable
				label="Standards findings"
				rows={[
					...(found === undefined ? [] : [{ name: 'Standards findings found', result: found.value }]),
					...(found === undefined ? [] : [{ name: 'Fixed', result: fixed.length }]),
					{ name: 'Remaining', result: remaining.length },
					{ name: 'Carried, not fixed', result: carried.value },
					{ name: 'Review findings', result: reviewFindings.value, reported: isReported(reviewFindings) },
				]}
			/>
			{listed.length === 0 ? null : <EvidenceBreakdown label="Each standards finding" headers={['Rule', 'File', 'Result']} rows={listed} />}
		</>
	);
};

/** Every search an agent made before writing something new, misses included — a match found, never a claim that it was used. */
const SearchesPart = ({ searches }: { searches: Cleanup['searches'] }) =>
	searches.length === 0 ? null : (
		<div className="flex flex-col gap-2">
			<h3 className="font-semibold text-sm">Searches for existing code</h3>
			<EvidenceBreakdown
				label="Searches for existing code, reported by agents"
				headers={['Looked for', 'Searched', 'Found']}
				rows={searches.map((search) => [search.symbol, search.searches.join(', '), search.matches.length === 0 ? 'nothing' : search.matches.join(', ')])}
			/>
		</div>
	);

interface Props {
	evidence: Pick<PlanEvidence, 'tests' | 'checks' | 'cleanup' | 'agents'>;
	runs: PlanWorkspaceView['runs'];
}

/** The build in detail: its runs, then what the tests, the checks, the cleanup and the agents each recorded. A part whose step never ran is not drawn. */
export const BuildTab = ({ evidence: { tests, checks, cleanup, agents }, runs }: Props) => (
	<div className="flex flex-col gap-8 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0">
		<SiteSection title="Runs">
			<RunsList runs={runs} />
		</SiteSection>
		{tests === undefined ? null : (
			<SiteSection title="Tests">
				<EvidenceTable label="Tests" rows={testsRows({ tests })} />
			</SiteSection>
		)}
		{checks === undefined ? null : (
			<SiteSection title="Checks">
				<EvidenceTable label="Checks" rows={checksRows({ checks })} />
			</SiteSection>
		)}
		{cleanup === undefined ? null : (
			<SiteSection title="Cleanup">
				<StandardsPart standards={cleanup.standards} />
				<SearchesPart searches={cleanup.searches} />
			</SiteSection>
		)}
		{agents === undefined ? null : (
			<SiteSection title="Agents">
				<EvidenceTable
					label="Agents"
					rows={[
						{ name: 'Agent processes', result: agents.processes.value, detail: `up to ${agents.peakProcesses.value} at once` },
						...agents.byStep.map(({ step, invocations }) => ({ name: `Agents · ${step}`, result: invocations.value })),
					]}
				/>
			</SiteSection>
		)}
	</div>
);
