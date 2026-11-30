import { describe, expect, test } from '@jest/globals';
import { PlanWorkspaceView, RunStatus } from '@lightsout/engine/contracts';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { PlanTab } from '#src/features/workOrders/components/planTabs/PlanTab.tsx';

const workOrder = 'lo-7-search-ranking';
const plan = '001-ranking';

const planText = 'Rank results by recency, newest first.';
const decisionQuestion = 'Does an older pinned result stay on top?';

const phases = [
	{ name: 'phase1-schema.md', text: 'Add the recency column.', implemented: true },
	{ name: 'phase2-ranking.md', text: 'Sort by the new column.', implemented: false },
];

/** Parsed through the engine's own contract, so every default the view carries is filled exactly as the reader fills it. */
const setupPlanTab = ({ workspace = {} }: { workspace?: Record<string, unknown> } = {}) => {
	const view = PlanWorkspaceView.parse({
		listing: {
			name: `${workOrder}/${plan}`,
			stage: 'drafted',
			hasNotes: false,
			hasPlanFile: true,
			implementedFiles: [],
			phased: false,
			phaseCount: 0,
			updatedAt: '2026-01-01T00:05:00.000Z',
			runCount: 0,
		},
		rootPath: `/repos/app/.lightsout/work-orders/${workOrder}/plans/${plan}`,
		...workspace,
	});
	render(<PlanTab workspace={view} />);
};

// A tab strip selects on the press, not on the release. A bare `click` fires
// no mouse-down, so the strip would stay exactly where it was.
const openPart = ({ name }: { name: string }) => {
	fireEvent.mouseDown(screen.getByRole('tab', { name }));

	return screen.getByRole('tabpanel');
};

const partCases = [
	{
		name: 'Decisions',
		workspace: {
			decisions: {
				planName: plan,
				decisions: [
					{ source: 'Elicitation', question: decisionQuestion, options: 'yes / no', choice: 'yes', rationale: 'pins are editorial', assumption: true },
				],
			},
		},
		text: decisionQuestion,
	},
	{ name: 'Decisions', workspace: {}, text: /no decisions recorded yet/i },
	{
		name: 'Facts checked',
		workspace: { facts: { request: 'Rank results by recency.', verification: { pathsChecked: 3, scriptsChecked: 1 }, verifiedAt: '2026-01-01T00:01:00.000Z' } },
		text: 'Rank results by recency.',
	},
	{
		name: 'Grading',
		workspace: { gradePasses: [{ grade: 'A', passed: true, gradedAt: '2026-01-01T00:04:00.000Z' }] },
		text: 'Nothing found.',
	},
	{ name: 'Duplicate check', workspace: { dedup: { planName: plan, reviewed: [], reviewedAt: '2026-01-01T00:03:00.000Z' } }, text: 'No duplicates found' },
	{ name: 'Planning steps', workspace: {}, text: 'No planning steps recorded yet.' },
];

describe('PlanTab', () => {
	test('names every planning record as its own part, and opens on the plan text then each phase as its own section', () => {
		setupPlanTab({ workspace: { planText, phases } });

		const panel = screen.getByRole('tabpanel');
		const sections = Array.from(panel.querySelectorAll('section'));

		expect({
			parts: screen.getAllByRole('tab').map((tab) => tab.textContent),
			open: screen.getByRole('tab', { selected: true }).textContent,
			planFirst: (panel.textContent ?? '').indexOf(planText) < (panel.textContent ?? '').indexOf('phase1-schema.md'),
			sections: sections.map((section) => ({
				title: section.querySelector('h2')?.textContent,
				implemented: within(section).queryAllByText('Implemented').length,
				text: section.textContent,
			})),
		}).toStrictEqual({
			parts: ['Plan text', 'Decisions', 'Facts checked', 'Grading', 'Duplicate check', 'Planning steps'],
			open: 'Plan text',
			planFirst: true,
			sections: [
				{ title: 'phase1-schema.md', implemented: 1, text: expect.stringContaining('Add the recency column.') },
				{ title: 'phase2-ranking.md', implemented: 0, text: expect.stringContaining('Sort by the new column.') },
			],
		});
	});

	test('says no plan is drafted yet before there is one', () => {
		setupPlanTab();

		expect(within(screen.getByRole('tabpanel')).queryAllByText(/no plan drafted yet/i)).toHaveLength(1);
	});

	test.each(partCases)('each part shows its own record, or says nothing is recorded', ({ name, workspace, text }) => {
		setupPlanTab({ workspace });

		const panel = openPart({ name });

		expect(within(panel).queryAllByText(text)).toHaveLength(1);
	});

	test('shows each planning step with its status, attempts and duration', () => {
		setupPlanTab({
			workspace: {
				planningSteps: [
					{ id: 'verify-facts', status: RunStatus.Passed, attempts: 1, durationMs: 4_000 },
					{ id: 'draft', status: RunStatus.Passed, attempts: 2, durationMs: 65_000 },
					{ id: 'grade', attempts: 0 },
				],
			},
		});

		const rows = Array.from(openPart({ name: 'Planning steps' }).querySelectorAll('tr')).map((row) => Array.from(row.children).map((cell) => cell.textContent));

		expect(rows).toStrictEqual([
			['verify-facts', 'passed', '1 attempt · 4s'],
			['draft', 'passed', '2 attempts · 1m 05s'],
			['grade', 'not run', '0 attempts · —'],
		]);
	});
});
