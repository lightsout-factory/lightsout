import { GradeFindingStatus, type PlanWorkspaceView } from '@lightsout/engine/contracts';
import { MetadataTag } from '#src/components/ui/MetadataTag.tsx';

type Pass = PlanWorkspaceView['gradePasses'][number];

type Finding = PlanWorkspaceView['gradeFindings'][number];

/** One problem a pass found, whichever of the pass's two lists it came from. */
interface Problem {
	key: string;
	found: string;
	/** What the grader suggested; only a structural finding carries one. */
	suggestedFix?: string;
	/** How it ended; absent when no record says. */
	outcome?: string;
}

const joined = ({ parts }: { parts: (string | undefined)[] }) => parts.filter((part) => part !== undefined).join(' — ');

/** What became of a finding, with the evidence its record holds for it. */
const settledText = ({ finding }: { finding: Finding }) => {
	const texts: Record<GradeFindingStatus, string> = {
		[GradeFindingStatus.Resolved]: joined({ parts: ['Resolved in the plan', finding.resolutions[0]?.answerAt] }),
		[GradeFindingStatus.Noted]: joined({ parts: ['Left to the builder', finding.agentDecision ?? finding.answerAt] }),
		[GradeFindingStatus.Open]: joined({ parts: ['Still open', finding.humanDecision] }),
		[GradeFindingStatus.Pending]: joined({ parts: ['Not ruled on yet', finding.unjudgedReason] }),
		[GradeFindingStatus.Superseded]: joined({ parts: ['Merged into another finding', finding.supersededBy] }),
	};

	return texts[finding.status];
};

/** A structural check runs on every pass, so the first later pass without the finding is where it was put right. */
const structuralOutcome = ({ passes, index, finding }: { passes: Pass[]; index: number; finding: Pass['structural'][number] }) => {
	const cleared = passes.findIndex(
		(pass, at) => at > index && !pass.structural.some((later) => later.check === finding.check && later.issue === finding.issue),
	);

	return cleared === -1 ? undefined : `No longer found in pass ${cleared + 1}`;
};

const problemsOf = ({ pass, passes, index, findings }: { pass: Pass; passes: Pass[]; index: number; findings: Finding[] }): Problem[] => {
	const gaps = pass.gaps.map((gap): Problem => {
		const finding = findings.find((candidate) => candidate.id === gap.findingId);

		return {
			key: gap.findingId ?? `${gap.phase}-${gap.decision}`,
			found: gap.gap,
			outcome: finding === undefined ? undefined : settledText({ finding }),
		};
	});
	const structural = pass.structural.map(
		(finding): Problem => ({
			key: `${finding.check}-${finding.location}-${finding.issue}`,
			found: finding.issue,
			suggestedFix: finding.fix,
			outcome: structuralOutcome({ passes, index, finding }),
		}),
	);

	return [...structural, ...gaps];
};

/** The grader writes for the planner, at length: the first sentence is the problem, the rest is its case. */
const splitFirstSentence = ({ text }: { text: string }) => {
	const first = /^.*?[.!?](?=\s|$)/s.exec(text)?.[0] ?? text;

	return { first, rest: text.slice(first.length).trim() };
};

const labelClass = 'text-muted-foreground';

const ProblemItem = ({ problem }: { problem: Problem }) => {
	const { first, rest } = splitFirstSentence({ text: problem.found });

	return (
		<li className="flex flex-col gap-1 border-border border-l-2 pl-4 text-sm leading-6">
			<p>
				<span className={labelClass}>Found: </span>
				{first}
			</p>
			{rest === '' ? null : (
				<details className="text-muted-foreground">
					<summary className="cursor-pointer text-xs">Show the full finding</summary>
					<p className="pt-1">{rest}</p>
				</details>
			)}
			{problem.suggestedFix === undefined ? null : (
				<p>
					<span className={labelClass}>Suggested fix: </span>
					{problem.suggestedFix}
				</p>
			)}
			{problem.outcome === undefined ? null : (
				<p>
					<span className={labelClass}>Outcome: </span>
					{problem.outcome}
				</p>
			)}
		</li>
	);
};

const PassItem = ({ pass, number, problems }: { pass: Pass; number: number; problems: Problem[] }) => (
	<li className="flex flex-col gap-3">
		<p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
			<span className="font-semibold">Pass {number}</span>
			<MetadataTag>Grade {pass.grade}</MetadataTag>
			{pass.complete ? null : <span className="text-muted-foreground text-xs">{joined({ parts: ['Stopped early', pass.incompleteReason] })}</span>}
		</p>
		{problems.length === 0 ? (
			<p className="text-muted-foreground text-sm">Nothing found.</p>
		) : (
			<ul className="flex flex-col gap-4">
				{problems.map((problem) => (
					<ProblemItem key={problem.key} problem={problem} />
				))}
			</ul>
		)}
	</li>
);

interface Props {
	/** Every grading pass, oldest first; empty where the ledger was never written, as on a machine that only fetched the plan. */
	passes: Pass[];
	/** Every finding the grader keeps across passes. */
	findings: Finding[];
	/** `grade.json` as parsed; stands in as the one pass known when the ledger is missing. */
	grade: PlanWorkspaceView['grade'];
}

/** How grading improved the plan: each pass in turn, what it found in plain words, and how each problem ended. */
export const GradingDetail = ({ passes, findings, grade }: Props) => {
	const known = passes.length > 0 || grade === undefined ? passes : [grade];

	return known.length === 0 ? (
		<p className="text-muted-foreground text-sm">Not graded yet.</p>
	) : (
		<ol className="flex flex-col gap-8" aria-label="Grading passes">
			{known.map((pass, index) => (
				<PassItem key={pass.gradedAt} pass={pass} number={index + 1} problems={problemsOf({ pass, passes: known, index, findings })} />
			))}
		</ol>
	);
};
