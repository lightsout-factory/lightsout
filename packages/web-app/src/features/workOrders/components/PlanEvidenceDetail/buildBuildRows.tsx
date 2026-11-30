import { EvidenceProvenance, type PlanEvidence, RunStatus } from '@lightsout/engine/contracts';
import { EvidenceBreakdown } from '#src/features/workOrders/components/EvidenceBreakdown.tsx';
import type { EvidenceTableRow } from '#src/features/workOrders/components/EvidenceTable.tsx';

type Params = Pick<PlanEvidence, 'runStatus' | 'lines' | 'tests' | 'checks' | 'cleanup'>;

type Cleanup = NonNullable<PlanEvidence['cleanup']>;

const isReported = ({ provenance }: { provenance: EvidenceProvenance }) => provenance === EvidenceProvenance.Reported;

/** A build that passed needs no row; any other status is stated first, so a paused or failed build never reads as a finished one. */
const statusRow = ({ runStatus }: Pick<Params, 'runStatus'>): EvidenceTableRow[] =>
	runStatus === undefined || runStatus === RunStatus.Passed ? [] : [{ name: 'Build run', result: runStatus }];

const testsFirstRow = ({ tests }: Pick<Params, 'tests'>): EvidenceTableRow[] =>
	tests?.acceptanceTests === undefined
		? []
		: [{ name: 'Tests written before code', result: tests.acceptanceTests.value, detail: 'acceptance tests from the plan' }];

/** What agents searched for before writing something new — a match found, never a claim that it was used. */
const searchesRow = ({ cleanup }: Pick<Params, 'cleanup'>): EvidenceTableRow[] => {
	const searches = cleanup?.searches ?? [];
	const matched = searches.filter((search) => search.matches.length > 0);

	return searches.length === 0
		? []
		: [
				{
					name: 'Existing-code searches',
					result: searches.length,
					detail: matched.length === 0 ? 'no matches' : `${matched.length} found existing code`,
					reported: true,
					breakdown:
						matched.length === 0 ? undefined : (
							<EvidenceBreakdown
								label="Existing code found"
								headers={['Looked for', 'Found']}
								rows={matched.map((search) => [search.symbol, search.matches.join(', ')])}
							/>
						),
				},
			];
};

const checksRow = ({ checks }: Pick<Params, 'checks'>): EvidenceTableRow[] =>
	checks === undefined
		? []
		: [
				{
					name: 'Quality checks',
					result: `${checks.gateRuns.value} runs`,
					detail: checks.failed.value === 0 ? 'none failed' : `${checks.failed.value} failed · ${checks.fixed.value} fixed`,
				},
			];

/** A review that had nothing to look at says so; a figure never recorded gets no row. */
const reviewRow = ({ tests }: Pick<Params, 'tests'>): EvidenceTableRow[] => {
	const reviewed = tests?.reviewedFiles;

	if (reviewed === undefined) {
		return [];
	}

	return reviewed.value === 0
		? [{ name: 'Test changes reviewed', result: 'None', detail: 'no test changes to review' }]
		: [
				{
					name: 'Test changes reviewed',
					result: `${reviewed.value} files`,
					detail: tests?.rejections === undefined ? undefined : `${tests.rejections.value} rejected`,
					reported: isReported(reviewed),
				},
			];
};

const findingRows = ({ findings, result }: { findings: NonNullable<Cleanup['standards']>['fixed']; result: string }) =>
	findings.map((finding) => [finding.rule, finding.files.join(', '), result]);

/** A record older than the found count claims no count: it says only what remains. */
const standardsDetail = ({ standards: { found, remaining }, outcome }: { standards: NonNullable<Cleanup['standards']>; outcome: string }) => {
	if (found === undefined) {
		return remaining.length === 0 ? undefined : 'found and fixed were not recorded for this run';
	}

	return found.value === 0 && remaining.length === 0 ? 'nothing to fix' : outcome;
};

/** Found and fixed, with each finding beneath by its rule as the library names it. A cleanup that never ran gets no row. */
const standardsRow = ({ cleanup }: Pick<Params, 'cleanup'>): EvidenceTableRow[] => {
	const standards = cleanup?.standards;

	if (standards === undefined) {
		return [];
	}

	const { found, fixed, remaining } = standards;
	const listed = [...findingRows({ findings: fixed, result: 'Fixed' }), ...findingRows({ findings: remaining, result: 'Remaining' })];
	const outcome = `${fixed.length} fixed · ${remaining.length} remaining`;

	return [
		{
			name: 'Standards findings',
			result: found === undefined ? (remaining.length === 0 ? 'None remaining' : `${remaining.length} remaining`) : `${found.value} found`,
			detail: standardsDetail({ standards, outcome }),
			breakdown: listed.length === 0 ? undefined : <EvidenceBreakdown label="Standards findings" headers={['Rule', 'File', 'Result']} rows={listed} />,
		},
	];
};

const linesRow = ({ lines }: Pick<Params, 'lines'>): EvidenceTableRow[] =>
	lines === undefined ? [] : [{ name: 'Code changed', result: `+${lines.added.value} / −${lines.removed.value}`, detail: 'lines added and removed' }];

/** What the build did, in the order its steps ran. */
export const buildBuildRows = ({ runStatus, lines, tests, checks, cleanup }: Params): EvidenceTableRow[] => [
	...statusRow({ runStatus }),
	...testsFirstRow({ tests }),
	...searchesRow({ cleanup }),
	...checksRow({ checks }),
	...reviewRow({ tests }),
	...standardsRow({ cleanup }),
	...linesRow({ lines }),
];
