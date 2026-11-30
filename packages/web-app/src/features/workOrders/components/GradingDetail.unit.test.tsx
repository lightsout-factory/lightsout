import { describe, expect, test } from '@jest/globals';
import { PlanWorkspaceView } from '@lightsout/engine/contracts';
import { render, screen, within } from '@testing-library/react';
import { GradingDetail } from '#src/features/workOrders/components/GradingDetail.tsx';

const gapFirst = 'The plan never says how ties sort.';
const gapRest = 'Two results of the same age have no stated order, so two builders would sort them differently.';

const gap = { area: 'omitted-decision', gap: `${gapFirst} ${gapRest}`, decision: 'How do two results of the same age sort?', phase: 'plan.md' };

const record = { id: 'f1', ...gap, firstSeen: '2026-01-01T00:00:00.000Z', lastSeen: '2026-01-01T00:00:00.000Z' };

const structural = {
	check: 'ledger-covers',
	severity: 'blocking',
	phase: 'plan.md',
	issue: 'A listed file sits under no file heading',
	location: 'plan.md:12',
	fix: 'List it under a file heading',
};

const firstPass = { grade: 'below-A', passed: false, gradedAt: '2026-01-01T00:01:00.000Z' };

const cleanPass = { grade: 'A', passed: true, gradedAt: '2026-01-01T00:06:00.000Z' };

const view = PlanWorkspaceView.pick({ gradePasses: true, gradeFindings: true, grade: true });

/** Parsed through the engine's own view contract, so every default is filled as the reader fills it. */
const setupGradingDetail = ({ passes = [], findings = [], grade }: { passes?: object[]; findings?: object[]; grade?: object }) => {
	const grading = view.parse({ gradePasses: passes, gradeFindings: findings, grade });
	render(<GradingDetail passes={grading.gradePasses} findings={grading.gradeFindings} grade={grading.grade} />);
};

/** Each pass as its headline and the lines of each problem it found. */
const drawnPasses = () =>
	Array.from(screen.getByRole('list', { name: 'Grading passes' }).children).map((item) => ({
		headline: item.querySelector(':scope > p')?.textContent,
		problems: within(item as HTMLElement)
			.queryAllByRole('listitem')
			.map((problem) => Array.from(problem.querySelectorAll(':scope > p')).map((line) => line.textContent)),
		clean: within(item as HTMLElement).queryAllByText('Nothing found.').length,
	}));

const settledCases = [
	{
		finding: { ...record, status: 'resolved', resolutions: [{ phase: 'plan.md', answerAt: 'row 4', verifiedAt: '2026-01-01T00:05:00.000Z' }] },
		outcome: 'Resolved in the plan — row 4',
	},
	{ finding: { ...record, status: 'resolved' }, outcome: 'Resolved in the plan' },
	{ finding: { ...record, status: 'noted', agentDecision: 'Sort ties by id.' }, outcome: 'Left to the builder — Sort ties by id.' },
	{ finding: { ...record, status: 'noted', answerAt: 'plan.md ## Ordering' }, outcome: 'Left to the builder — plan.md ## Ordering' },
	{ finding: { ...record, status: 'open', humanDecision: 'Pick a tie-break.' }, outcome: 'Still open — Pick a tie-break.' },
	{ finding: { ...record, status: 'pending', unjudgedReason: 'the judge failed' }, outcome: 'Not ruled on yet — the judge failed' },
	{ finding: { ...record, status: 'superseded', supersededBy: 'f2' }, outcome: 'Merged into another finding — f2' },
];

describe('GradingDetail', () => {
	test('shows each pass in turn with the first sentence of what it found, the rest behind an expander, and a clean pass saying so', () => {
		setupGradingDetail({
			passes: [{ ...firstPass, gaps: [{ ...gap, outcome: 'needs-a-human', findingId: 'f1' }] }, cleanPass],
			findings: [{ ...record, status: 'resolved' }],
		});

		expect({ passes: drawnPasses(), expander: screen.getByText('Show the full finding').closest('details')?.textContent }).toStrictEqual({
			passes: [
				{ headline: 'Pass 1Grade below-A', problems: [[`Found: ${gapFirst}`, 'Outcome: Resolved in the plan']], clean: 0 },
				{ headline: 'Pass 2Grade A', problems: [], clean: 1 },
			],
			expander: expect.stringContaining(gapRest),
		});
	});

	test.each(settledCases)('states how a finding ended from the record the grader kept of it', ({ finding, outcome }) => {
		setupGradingDetail({ passes: [{ ...firstPass, gaps: [{ ...gap, outcome: 'needs-a-human', findingId: 'f1' }] }], findings: [finding] });

		expect(drawnPasses()[0]?.problems[0]).toContain(`Outcome: ${outcome}`);
	});

	test('states no outcome for a gap whose record was not kept', () => {
		setupGradingDetail({ passes: [{ ...firstPass, gaps: [{ ...gap, gap: gapFirst, outcome: 'needs-a-human' }] }] });

		expect(drawnPasses()[0]?.problems).toStrictEqual([[`Found: ${gapFirst}`]]);
	});

	test('shows a structural finding with its suggested fix, the pass that stopped early, and the pass where it was no longer found', () => {
		setupGradingDetail({
			passes: [
				{ ...firstPass, complete: false, incompleteReason: 'a blocking structural finding', structural: [structural] },
				{ ...firstPass, gradedAt: '2026-01-01T00:03:00.000Z', structural: [structural] },
				cleanPass,
			],
		});

		const [first, second] = drawnPasses();

		expect({ first, second: second?.problems }).toStrictEqual({
			first: {
				headline: 'Pass 1Grade below-AStopped early — a blocking structural finding',
				problems: [[`Found: ${structural.issue}`, `Suggested fix: ${structural.fix}`, 'Outcome: No longer found in pass 3']],
				clean: 0,
			},
			second: [[`Found: ${structural.issue}`, `Suggested fix: ${structural.fix}`, 'Outcome: No longer found in pass 3']],
		});
	});

	test('states no outcome for a structural finding the latest pass still holds', () => {
		setupGradingDetail({ passes: [{ ...firstPass, structural: [structural] }] });

		expect(drawnPasses()[0]?.problems).toStrictEqual([[`Found: ${structural.issue}`, `Suggested fix: ${structural.fix}`]]);
	});

	test('falls back to the current grade when no pass was kept, and says so when the plan was never graded', () => {
		setupGradingDetail({
			grade: { planName: 'lo-7-search-ranking/001-ranking', ...cleanPass, scopeComplete: true, scope: 'full', covered: ['plan.md'] },
		});
		const fromGrade = drawnPasses();
		document.body.innerHTML = '';
		setupGradingDetail({});

		expect({ fromGrade, ungraded: screen.queryAllByText('Not graded yet.').length }).toStrictEqual({
			fromGrade: [{ headline: 'Pass 1Grade A', problems: [], clean: 1 }],
			ungraded: 1,
		});
	});
});
