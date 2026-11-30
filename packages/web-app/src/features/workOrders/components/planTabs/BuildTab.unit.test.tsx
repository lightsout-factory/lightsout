import { describe, expect, test } from '@jest/globals';
import { PlanEvidence, PlanWorkspaceView, RunStatus } from '@lightsout/engine/contracts';
import { render, screen } from '@testing-library/react';
import { BuildTab } from '#src/features/workOrders/components/planTabs/BuildTab.tsx';

const measured = (value: number) => ({ value, provenance: 'measured' });

const reported = (value: number) => ({ value, provenance: 'reported' });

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

const fixedFinding = { rule: 'acme/max-nesting', files: ['src/ranking/sortByAge.ts'], provenance: 'measured' };

const remainingFinding = { rule: 'acme/no-magic-numbers', files: ['src/ranking/scoreResult.ts'], provenance: 'measured' };

const standards = {
	state: 'finished',
	found: measured(2),
	fixed: [fixedFinding],
	remaining: [remainingFinding],
	carried: measured(1),
	reviewFindings: reported(0),
};

const fullEvidence = {
	tests: {
		state: 'finished',
		acceptanceTests: measured(52),
		reviewedFiles: reported(28),
		rejections: reported(3),
		testCount: { before: measured(10), after: measured(14) },
	},
	checks: {
		state: 'finished',
		gateRuns: measured(31),
		failed: measured(2),
		fixed: measured(2),
		selfChecks: measured(16),
		repairs: [{ gateFamily: 'test', attempts: measured(1) }],
	},
	cleanup: {
		state: 'finished',
		standards,
		searches: [
			{ symbol: 'sortByAge', searches: ['sortByAge', 'sort by age'], matches: ['src/ranking/sortByDate.ts'], provenance: 'reported' },
			{ symbol: 'scoreResult', searches: ['scoreResult'], matches: [], provenance: 'reported' },
		],
	},
	agents: {
		state: 'finished',
		processes: measured(60),
		peakProcesses: measured(11),
		byStep: [{ step: 'implement', invocations: measured(2) }],
		timeline: [],
		judgementCalls: [],
	},
};

/** Parsed through the engine's own contracts, so every part is shaped as the reader hands it over. */
const setupBuildTab = ({ evidence = {}, runs = [] }: { evidence?: Record<string, unknown>; runs?: object[] } = {}) => {
	render(
		<BuildTab
			evidence={PlanEvidence.parse({ name: 'lo-7-search-ranking/001-ranking', headline: {}, ...evidence })}
			runs={PlanWorkspaceView.shape.runs.parse(runs)}
		/>,
	);
};

const rowsOf = (label: string) =>
	Array.from(screen.getByRole('table', { name: label }).querySelectorAll('tr')).map((row) => Array.from(row.children).map((cell) => cell.textContent));

describe('BuildTab', () => {
	test('shows what the tests, the checks, the cleanup and the agents each recorded, one figure per row', () => {
		setupBuildTab({ evidence: fullEvidence });

		expect({
			headings: screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
			tests: rowsOf('Tests'),
			checks: rowsOf('Checks'),
			standards: rowsOf('Standards findings'),
			findings: rowsOf('Each standards finding'),
			searches: rowsOf('Searches for existing code, reported by agents'),
			agents: rowsOf('Agents'),
		}).toStrictEqual({
			headings: ['Runs', 'Tests', 'Checks', 'Cleanup', 'Agents'],
			tests: [
				['Acceptance tests written before the code', '52', ''],
				['Test file changes reviewed', '28', 'reported by agent'],
				['Test file changes rejected', '3', 'reported by agent'],
				['Tests before and after', '10 → 14', ''],
			],
			checks: [
				['Check runs', '31', ''],
				['Failed', '2', ''],
				['Fixed after failing', '2', ''],
				['Pre-checks run by agents', '16', ''],
				['Repair attempts · test', '1', ''],
			],
			standards: [
				['Standards findings found', '2', ''],
				['Fixed', '1', ''],
				['Remaining', '1', ''],
				['Carried, not fixed', '1', ''],
				['Review findings', '0', 'reported by agent'],
			],
			findings: [
				['Rule', 'File', 'Result'],
				['acme/max-nesting', 'src/ranking/sortByAge.ts', 'Fixed'],
				['acme/no-magic-numbers', 'src/ranking/scoreResult.ts', 'Remaining'],
			],
			searches: [
				['Looked for', 'Searched', 'Found'],
				['sortByAge', 'sortByAge, sort by age', 'src/ranking/sortByDate.ts'],
				['scoreResult', 'scoreResult', 'nothing'],
			],
			agents: [
				['Agent processes', '60', 'up to 11 at once'],
				['Agents · implement', '2', ''],
			],
		});
	});

	test('draws no part whose step never ran, says a cleanup has not run, and claims no found count an older record lacks', () => {
		setupBuildTab({ evidence: { tests: { state: 'finished' }, cleanup: { state: 'finished', searches: [] } } });
		const neverRan = {
			headings: screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
			tests: rowsOf('Tests'),
			notRun: screen.queryAllByText('Cleanup has not run.').length,
			tables: screen.queryAllByRole('table').length,
		};
		document.body.innerHTML = '';
		setupBuildTab({ evidence: { cleanup: { state: 'finished', standards: { ...standards, found: undefined, fixed: [], remaining: [] }, searches: [] } } });

		expect({ neverRan, older: rowsOf('Standards findings').map(([name]) => name) }).toStrictEqual({
			neverRan: { headings: ['Runs', 'Tests', 'Cleanup'], tests: [], notRun: 1, tables: 1 },
			older: ['Remaining', 'Carried, not fixed', 'Review findings'],
		});
	});

	test.each([
		{ runs: [], expected: { none: 1, row: undefined, links: 0 } },
		{ runs: [failedRun], expected: { none: 0, row: expect.stringMatching(/^a1b2c3d4Rank by recencyfailed/), links: 0 } },
		{
			runs: [{ ...failedRun, status: RunStatus.Running, live: true }],
			expected: { none: 0, row: expect.stringMatching(/^a1b2c3d4Rank by recencyrunningLive/), links: 0 },
		},
	])('lists each run with its status and no link, tags a live one, and says so when there are none', ({ runs, expected }) => {
		setupBuildTab({ runs });

		expect({
			none: screen.queryAllByText('No runs yet.').length,
			row: screen.queryByText('Rank by recency')?.closest('li')?.textContent,
			links: screen.queryAllByRole('link').length,
		}).toStrictEqual(expected);
	});
});
