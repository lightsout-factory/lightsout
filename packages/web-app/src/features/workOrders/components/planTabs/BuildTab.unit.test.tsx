import { describe, expect, test } from '@jest/globals';
import { PlanEvidence, PlanWorkspaceView, RunStatus } from '@lightsout/engine/contracts';
import { fireEvent, render, screen } from '@testing-library/react';
import { BuildTab } from '#src/features/workOrders/components/planTabs/BuildTab.tsx';
import { buildEvidenceRun } from '#tests/helpers/buildEvidenceRun.ts';

const measured = (value: number) => ({ value, provenance: 'measured' });

/** A run of this plan that ended failed, so its row has a status to show and nothing to link to. */
const failedRun = {
	runId: 'a1b2c3d4-0000-0000-0000-000000000000',
	shortId: 'a1b2c3d4',
	pipeline: 'implement',
	status: RunStatus.Failed,
	title: 'Rank by recency',
	plan: '.lightsout/work-orders/lo-7-search-ranking/plans/001-ranking/plan.md',
	createdAt: '2026-01-01T00:00:00.000Z',
	updatedAt: '2026-01-01T00:05:00.000Z',
	live: false,
	packages: [],
	stepsPassed: 1,
	stepCount: 3,
	changedFileCount: 2,
	resumable: true,
};

const buildRunId = 'a1b2c3d4-0000-0000-0000-000000000000';

/** Parsed through the engine's own contracts, so every part is shaped as the reader hands it over. */
const setupBuildTab = ({ evidence = {}, runs = [] }: { evidence?: Record<string, unknown>; runs?: object[] } = {}) => {
	render(
		<BuildTab
			evidence={PlanEvidence.parse({ name: 'lo-7-search-ranking/001-ranking', headline: {}, ...evidence })}
			runs={PlanWorkspaceView.shape.runs.parse(runs)}
		/>,
	);
};

const built = ({ steps }: { steps: Record<string, unknown>[] }) => ({ state: 'finished', runs: [buildEvidenceRun({ steps })] });

const headings = () => screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

const footnotes = () => screen.queryAllByText(/^\* Reported by an agent/).length;

describe('BuildTab', () => {
	test('opens on the figures worth a glance, then the build run step by step, with a step opening onto what it recorded', () => {
		setupBuildTab({
			evidence: {
				build: built({ steps: [{ summary: 'Sorted ties by id.' }] }),
				tests: { state: 'finished', acceptanceTests: measured(52) },
				checks: { state: 'finished', gateRuns: measured(31), failed: measured(2), fixed: measured(2), selfChecks: measured(16), repairs: [] },
			},
			runs: [{ ...failedRun, runId: buildRunId, status: RunStatus.Passed }],
		});

		fireEvent.click(screen.getByRole('button', { name: 'implement' }));

		expect({
			figures: screen.getAllByRole('term').map((term) => [term.textContent, term.nextElementSibling?.textContent]),
			headings: headings(),
			tables: screen.queryAllByRole('table', { name: 'Run a1b2c3d4' }).length,
			opened: screen.queryAllByText('Sorted ties by id.').length,
			footnotes: footnotes(),
		}).toStrictEqual({
			figures: [
				['Tests written first', '52'],
				['Check runs', '31'],
				['Failed checks fixed', '2 of 2'],
			],
			headings: ['Build'],
			tables: 1,
			opened: 1,
			footnotes: 1,
		});
	});

	test('lists a run of the plan that is not its build beneath the build, and draws no footnote when no step holds an agent report', () => {
		setupBuildTab({
			evidence: { build: built({ steps: [{}] }) },
			runs: [
				{ ...failedRun, runId: buildRunId, status: RunStatus.Passed },
				{ ...failedRun, runId: 'e5f6a7b8-0000-0000-0000-000000000000', shortId: 'e5f6a7b8' },
			],
		});

		expect({
			headings: headings(),
			others: screen.getAllByRole('listitem').map((item) => item.textContent?.slice(0, 8)),
			footnotes: footnotes(),
		}).toStrictEqual({
			headings: ['Build', 'Other runs'],
			others: ['e5f6a7b8'],
			footnotes: 0,
		});
	});

	test('names each record that could not be read before anything drawn from the ones that did', () => {
		setupBuildTab({
			evidence: { build: built({ steps: [{}] }), problems: ['run a1b2c3d4 could not be read'] },
			runs: [{ ...failedRun, runId: buildRunId, status: RunStatus.Passed }],
		});

		const problem = screen.getByText('run a1b2c3d4 could not be read');
		const table = screen.getByRole('table', { name: 'Run a1b2c3d4' });

		expect(Boolean(problem.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
	});

	test.each([
		{ runs: [], expected: { none: 1, headings: [], row: undefined, links: 0 } },
		{ runs: [failedRun], expected: { none: 0, headings: ['Runs'], row: expect.stringMatching(/^a1b2c3d4Rank by recencyfailed/), links: 0 } },
		{
			runs: [{ ...failedRun, status: RunStatus.Running, live: true }],
			expected: { none: 0, headings: ['Runs'], row: expect.stringMatching(/^a1b2c3d4Rank by recencyrunningLive/), links: 0 },
		},
	])(
		'before any build step is recorded, lists each run with its status and no link, tags a live one, and says so when there are none',
		({ runs, expected }) => {
			setupBuildTab({ runs });

			expect({
				none: screen.queryAllByText('No runs yet.').length,
				headings: screen.queryAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
				row: screen.queryByText('Rank by recency')?.closest('li')?.textContent,
				links: screen.queryAllByRole('link').length,
			}).toStrictEqual(expected);
		},
	);
});
