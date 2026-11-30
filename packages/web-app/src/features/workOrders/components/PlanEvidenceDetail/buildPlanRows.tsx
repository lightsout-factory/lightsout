import type { PlanEvidence, PlanWorkspaceView } from '@lightsout/engine/contracts';
import { EvidenceBreakdown } from '#src/features/workOrders/components/EvidenceBreakdown.tsx';
import type { EvidenceTableRow } from '#src/features/workOrders/components/EvidenceTable.tsx';

type Workspace = Pick<PlanWorkspaceView, 'grade' | 'gradePasses' | 'facts' | 'dedup'>;

interface Params {
	plan: NonNullable<PlanEvidence['plan']>;
	workspace: Workspace;
}

const counted = ({ count, noun, plural = `${noun}s` }: { count: number; noun: string; plural?: string }) => `${count} ${count === 1 ? noun : plural}`;

/** A problem a later pass raises again is the same problem, so each is counted once. */
const countProblems = ({ passes }: { passes: Workspace['gradePasses'] }) =>
	new Set(
		passes.flatMap((pass) => [
			...pass.gaps.map((gap) => gap.findingId ?? `${gap.phase}-${gap.decision}`),
			...pass.structural.map((finding) => `${finding.check}-${finding.issue}`),
		]),
	).size;

/** The grade the plan ended on, with how many passes it took and what they turned up. The passes themselves are the Grading tab's. */
const gradeRow = ({ grade, gradePasses }: Workspace): EvidenceTableRow[] => {
	const passes = gradePasses.length > 0 || grade === undefined ? gradePasses : [grade];
	const latest = passes.at(-1);

	if (latest === undefined) {
		return [];
	}

	const problems = countProblems({ passes });
	const found = problems === 0 ? 'no problems found' : `${counted({ count: problems, noun: 'problem' })} ${latest.passed ? 'settled first' : 'found'}`;

	return [
		{
			name: 'Plan grade',
			result: latest.grade,
			detail: `${counted({ count: passes.length, noun: 'pass', plural: 'passes' })} · ${found}`,
			reported: true,
		},
	];
};

/** Every path and script the plan names, checked for being in the repository; one the code does not hold is named beneath. */
const verifiedRow = ({ plan, facts }: { plan: Params['plan']; facts: Workspace['facts'] }): EvidenceTableRow[] => {
	const { pathsChecked, scriptsChecked } = plan;

	if (pathsChecked === undefined && scriptsChecked === undefined) {
		return [];
	}

	const paths = pathsChecked?.value ?? 0;
	const scripts = scriptsChecked?.value ?? 0;
	const missing = (plan.pathsMissing?.value ?? 0) + (plan.scriptsMissing?.value ?? 0);
	const names = [...(facts?.verification.missingPaths ?? []), ...(facts?.verification.missingScripts ?? [])];

	return [
		{
			name: 'Plan checked against the real code',
			result: `${paths + scripts - missing} of ${paths + scripts}`,
			detail: `${counted({ count: paths, noun: 'file' })} · ${counted({ count: scripts, noun: 'script' })} · ${missing === 0 ? 'none invented' : `${missing} not in the code`}`,
			breakdown:
				names.length === 0 ? undefined : <EvidenceBreakdown label="Not in the code" headers={['Not in the code']} rows={names.map((name) => [name])} />,
		},
	];
};

/** The check ran and found nothing is evidence too, so a clean result gets its row; an unfinished scan never reads as a clean one. */
const duplicateRow = ({ dedup }: Pick<Workspace, 'dedup'>): EvidenceTableRow[] => {
	if (dedup === undefined) {
		return [];
	}

	const count = dedup.findings.length;

	return [
		{
			name: 'Duplicate-code check',
			result: count === 0 ? (dedup.complete ? 'None found' : 'Incomplete') : `${count} found`,
			detail: count === 0 ? undefined : 'the plan would have rebuilt code that exists',
			reported: count > 0,
			breakdown:
				count === 0 ? undefined : (
					<EvidenceBreakdown
						label="Duplicates found"
						headers={['Planned', 'Already exists', 'Recommendation']}
						rows={dedup.findings.map((finding) => [
							finding.plannedSymbol,
							finding.collidesWith.map((collision) => `${collision.name} · ${collision.path}`).join(', '),
							finding.recommendation,
						])}
					/>
				),
		},
	];
};

/** What planning did before any code was written, in the order it did it. */
export const buildPlanRows = ({ plan, workspace }: Params): EvidenceTableRow[] => [
	...gradeRow(workspace),
	...(plan.answeredWithoutUser === undefined ? [] : [{ name: 'Decisions made without you', result: plan.answeredWithoutUser.value }]),
	...verifiedRow({ plan, facts: workspace.facts }),
	...duplicateRow(workspace),
];
