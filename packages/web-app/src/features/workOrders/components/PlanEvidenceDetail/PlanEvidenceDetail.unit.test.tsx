import { describe, expect, jest, test } from '@jest/globals';
import { PlanEvidence, PlanWorkspaceView } from '@lightsout/engine/contracts';
import { render, screen, within } from '@testing-library/react';
import { PlanEvidenceDetail } from '#src/features/workOrders/components/PlanEvidenceDetail/PlanEvidenceDetail.tsx';

const planName = 'lo-7-search-ranking/001-ranking';

const problem = 'The run manifest of a1b2c3d could not be read.';

const measured = (value: number) => ({ value, provenance: 'measured' });

const reported = (value: number) => ({ value, provenance: 'reported' });

const workspaceView = PlanWorkspaceView.pick({ grade: true, gradePasses: true, facts: true, dedup: true });

/** Parsed through the engine's own contracts, so every default is filled as the reader fills it. The clock is fixed so an unmerged time is the same on every run. */
const setupPlanEvidenceDetail = ({ evidence = {}, workspace = {} }: { evidence?: Record<string, unknown>; workspace?: Record<string, unknown> } = {}) => {
	jest.useFakeTimers({ now: new Date('2026-01-01T13:00:00.000Z') });
	render(
		<PlanEvidenceDetail
			evidence={PlanEvidence.parse({ name: planName, headline: {}, ...evidence })}
			workspace={workspaceView.parse({ gradePasses: [], ...workspace })}
		/>,
	);
};

/** Each row of the stage's own table as the text of its three cells; a breakdown's rows are left to `breakdownOf`. */
const rowsOf = (title: string) =>
	Array.from(screen.getByRole('table', { name: title }).querySelectorAll(':scope > tbody > tr'))
		.filter((row) => row.children.length === 3)
		.map((row) => Array.from(row.children).map((cell) => cell.textContent));

const breakdownOf = (label: string) =>
	Array.from(screen.getByRole('table', { name: label }).querySelectorAll('tr')).map((row) => Array.from(row.children).map((cell) => cell.textContent));

const gap = {
	area: 'omitted-decision',
	gap: 'The plan never says how ties sort.',
	decision: 'How do ties sort?',
	phase: 'plan.md',
	outcome: 'needs-a-human',
	findingId: 'f1',
};

const structural = {
	check: 'ledger-covers',
	severity: 'blocking',
	phase: 'plan.md',
	issue: 'A listed file sits under no heading',
	location: 'plan.md:12',
	fix: 'List it',
};

const gradePasses = [
	{ grade: 'below-A', passed: false, gradedAt: '2026-01-01T00:01:00.000Z', gaps: [gap] },
	{ grade: 'below-A', passed: false, gradedAt: '2026-01-01T00:02:00.000Z', gaps: [gap], structural: [structural] },
	{ grade: 'A', passed: true, gradedAt: '2026-01-01T00:06:00.000Z' },
];

const finishedPlan = {
	state: 'finished',
	gradePasses: [],
	findingsByStatus: [],
	answeredWithoutUser: measured(25),
	pathsChecked: measured(39),
	pathsMissing: measured(0),
	scriptsChecked: measured(9),
	scriptsMissing: measured(0),
};

const cleanDedup = { planName, reviewed: [], reviewedAt: '2026-01-01T00:03:00.000Z' };

const duplicate = {
	phase: 'plan.md',
	plannedPath: 'src/ranking/sortByAge.ts',
	plannedSymbol: 'sortByAge',
	collidesWith: [{ path: 'src/ranking/sortByDate.ts', name: 'sortByDate' }],
	recommendation: 'reuse',
	rationale: 'Both sort results by a date.',
};

const finishedChecks = { state: 'finished', gateRuns: measured(31), failed: measured(2), fixed: measured(2), selfChecks: measured(16), repairs: [] };

const fixedFinding = { rule: 'acme/max-nesting', files: ['src/ranking/sortByAge.ts'], provenance: 'measured' };

const remainingFinding = { rule: 'acme/no-magic-numbers', files: ['src/ranking/scoreResult.ts'], provenance: 'measured' };

const buildStandards = (overrides: Record<string, unknown> = {}) => ({
	state: 'finished',
	found: measured(0),
	fixed: [],
	remaining: [],
	carried: measured(0),
	reviewFindings: reported(0),
	...overrides,
});

const hit = { symbol: 'sortByAge', searches: ['sortByAge'], matches: ['src/ranking/sortByDate.ts'], provenance: 'reported' };

const miss = { symbol: 'scoreResult', searches: ['scoreResult'], matches: [], provenance: 'reported' };

const pullRequestUrl = 'https://github.com/acme/search/pull/7';

const shippedShip = {
	state: 'finished',
	result: { status: 'shipped', prUrl: pullRequestUrl, mergedAt: '2026-01-01T12:07:00.000Z', failingChecks: [], provenance: 'measured' },
	steps: [{ id: 'checks', status: 'passed', durationMs: 4_000, provenance: 'measured' }],
};

const agents = { state: 'finished', processes: measured(60), peakProcesses: measured(11), byStep: [], timeline: [], judgementCalls: [] };

const shipCases = [
	{ ship: shippedShip, row: ['Pull request', '#7 merged', 'CI passed'] },
	{ ship: { ...shippedShip, steps: [] }, row: ['Pull request', '#7 merged', ''] },
	{
		ship: { ...shippedShip, result: { ...shippedShip.result, status: 'blocked', failingChecks: ['acme-lint'] } },
		row: ['Pull request', '#7 blocked', 'failing: acme-lint'],
	},
	{
		ship: { ...shippedShip, result: { ...shippedShip.result, prUrl: 'https://code.acme.test/search/changes/ranking' } },
		row: ['Pull request', 'Pull request merged', 'CI passed'],
	},
	{ ship: { ...shippedShip, result: { ...shippedShip.result, prUrl: undefined } }, row: ['Pull request', 'merged', 'CI passed'] },
	{ ship: { state: 'in-progress', steps: [] }, row: ['Pull request', 'Not shipped yet', ''] },
];

const standardsCases = [
	{ standards: buildStandards(), row: ['Standards findings', '0 found', 'nothing to fix'], listed: 0 },
	{
		standards: buildStandards({ found: undefined, remaining: [remainingFinding] }),
		row: ['Standards findings', '1 remaining', 'found and fixed were not recorded for this run'],
		listed: 1,
	},
	{ standards: buildStandards({ found: undefined }), row: ['Standards findings', 'None remaining', ''], listed: 0 },
];

const reviewCases = [
	{ tests: { state: 'finished', reviewedFiles: reported(0), rejections: reported(0) }, rows: [['Test changes reviewed', 'None', 'no test changes to review']] },
	{ tests: { state: 'finished', reviewedFiles: reported(28) }, rows: [['Test changes reviewed', '28 files', 'reported by agent']] },
	{ tests: { state: 'finished' }, rows: [] },
];

describe('PlanEvidenceDetail', () => {
	test('states what planning did as one table: the grade it ended on, the decisions, the code check and a clean duplicate check', () => {
		setupPlanEvidenceDetail({ evidence: { plan: finishedPlan }, workspace: { gradePasses, dedup: cleanDedup } });

		expect(rowsOf('Plan')).toStrictEqual([
			['Plan grade', 'A', '3 passes · 2 problems settled first · reported by agent'],
			['Decisions made without you', '25', ''],
			['Plan checked against the real code', '48 of 48', '39 files · 9 scripts · none invented'],
			['Duplicate-code check', 'None found', ''],
		]);
	});

	test('names what the code does not hold and lists each duplicate the check found', () => {
		setupPlanEvidenceDetail({
			evidence: { plan: { ...finishedPlan, pathsChecked: measured(1), pathsMissing: measured(1), scriptsChecked: measured(1), scriptsMissing: measured(1) } },
			workspace: {
				grade: { planName, grade: 'below-A', passed: false, gradedAt: '2026-01-01T00:04:00.000Z', scopeComplete: true, scope: 'full', covered: ['plan.md'] },
				facts: {
					request: 'Rank results by recency.',
					verification: { pathsChecked: 1, scriptsChecked: 1, missingPaths: ['src/ranking/gone.ts'], missingScripts: ['test:ranking'] },
					verifiedAt: '2026-01-01T00:01:00.000Z',
				},
				dedup: { ...cleanDedup, findings: [duplicate] },
			},
		});

		expect({ rows: rowsOf('Plan'), missing: breakdownOf('Not in the code'), duplicates: breakdownOf('Duplicates found') }).toStrictEqual({
			rows: [
				['Plan grade', 'below-A', '1 pass · no problems found · reported by agent'],
				['Decisions made without you', '25', ''],
				['Plan checked against the real code', '0 of 2', '1 file · 1 script · 2 not in the code'],
				['Duplicate-code check', '1 found', 'the plan would have rebuilt code that exists · reported by agent'],
			],
			missing: [['Not in the code'], ['src/ranking/gone.ts'], ['test:ranking']],
			duplicates: [
				['Planned', 'Already exists', 'Recommendation'],
				['sortByAge', 'sortByDate · src/ranking/sortByDate.ts', 'reuse'],
			],
		});
	});

	test('leaves out the plan rows nothing was recorded for, and reads an unfinished duplicate scan as incomplete', () => {
		setupPlanEvidenceDetail({
			evidence: { plan: { state: 'in-progress', gradePasses: [], findingsByStatus: [] } },
			workspace: {
				gradePasses: [{ grade: 'below-A', passed: false, gradedAt: '2026-01-01T00:01:00.000Z', gaps: [gap] }],
				dedup: { ...cleanDedup, complete: false },
			},
		});

		expect({ rows: rowsOf('Plan'), inProgress: screen.queryAllByText('In progress').length }).toStrictEqual({
			rows: [
				['Plan grade', 'below-A', '1 pass · 1 problem found · reported by agent'],
				['Duplicate-code check', 'Incomplete', ''],
			],
			inProgress: 1,
		});
	});

	test('states what the build did as one table in the order its steps ran, with each finding and each match beneath its row', () => {
		setupPlanEvidenceDetail({
			evidence: {
				runStatus: 'passed',
				lines: { added: measured(40), removed: measured(12) },
				tests: { state: 'finished', acceptanceTests: measured(52), reviewedFiles: reported(28), rejections: reported(0) },
				checks: finishedChecks,
				cleanup: {
					state: 'finished',
					standards: buildStandards({ found: measured(2), fixed: [fixedFinding], remaining: [remainingFinding] }),
					searches: [hit, miss],
				},
			},
		});

		expect({ rows: rowsOf('Build'), findings: breakdownOf('Standards findings'), matches: breakdownOf('Existing code found') }).toStrictEqual({
			rows: [
				['Tests written before code', '52', 'acceptance tests from the plan'],
				['Existing-code searches', '2', '1 found existing code · reported by agent'],
				['Quality checks', '31 runs', '2 failed · 2 fixed'],
				['Test changes reviewed', '28 files', '0 rejected · reported by agent'],
				['Standards findings', '2 found', '1 fixed · 1 remaining'],
				['Code changed', '+40 / −12', 'lines added and removed'],
			],
			findings: [
				['Rule', 'File', 'Result'],
				['acme/max-nesting', 'src/ranking/sortByAge.ts', 'Fixed'],
				['acme/no-magic-numbers', 'src/ranking/scoreResult.ts', 'Remaining'],
			],
			matches: [
				['Looked for', 'Found'],
				['sortByAge', 'src/ranking/sortByDate.ts'],
			],
		});
	});

	test('states a build that did not pass first, a check run with no failure, and searches that matched nothing, and marks a build still going', () => {
		setupPlanEvidenceDetail({
			evidence: {
				runStatus: 'failed',
				checks: { ...finishedChecks, state: 'in-progress', failed: measured(0), fixed: measured(0) },
				cleanup: { state: 'finished', searches: [miss] },
			},
		});

		expect({ rows: rowsOf('Build'), inProgress: screen.queryAllByText('In progress').length, ticks: document.body.textContent?.includes('✓') }).toStrictEqual({
			rows: [
				['Build run', 'failed', ''],
				['Existing-code searches', '1', 'no matches · reported by agent'],
				['Quality checks', '31 runs', 'none failed'],
			],
			inProgress: 1,
			ticks: false,
		});
	});

	test.each(standardsCases)('tells a cleanup that found nothing from one whose counts were never recorded', ({ standards, row, listed }) => {
		setupPlanEvidenceDetail({ evidence: { cleanup: { state: 'finished', standards, searches: [] } } });

		expect({ rows: rowsOf('Build'), listed: screen.queryAllByRole('table', { name: 'Standards findings' }).length }).toStrictEqual({ rows: [row], listed });
	});

	test.each(reviewCases)('says a review had nothing to look at, and draws no row for a review never recorded', ({ tests, rows }) => {
		setupPlanEvidenceDetail({ evidence: { tests, checks: finishedChecks } });

		expect(rowsOf('Build').filter(([name]) => name === 'Test changes reviewed')).toStrictEqual(rows);
	});

	test.each(shipCases)('states the pull request by number with how its checks ended', ({ ship, row }) => {
		setupPlanEvidenceDetail({ evidence: { ship } });

		expect(rowsOf('Ship')).toStrictEqual([row]);
	});

	test('ends on the pull request, the time from plan start to merge, the recorded cost and the agents used', () => {
		setupPlanEvidenceDetail({
			evidence: {
				headline: {
					startedAt: '2026-01-01T10:00:00.000Z',
					mergedAt: '2026-01-01T12:07:00.000Z',
					recordedCostUsd: measured(47.86),
					questionsAsked: measured(1),
				},
				ship: shippedShip,
				agents,
			},
		});

		expect({
			rows: rowsOf('Ship'),
			link: within(screen.getByRole('table', { name: 'Ship' }))
				.getByRole('link', { name: '#7 merged' })
				.getAttribute('href'),
			questions: /questions/i.test(document.body.textContent ?? ''),
		}).toStrictEqual({
			rows: [
				['Pull request', '#7 merged', 'CI passed'],
				['Plan start to merge', '2h 07m', ''],
				['Recorded cost', '$47.86', ''],
				['Agents used', '60', 'up to 11 at once'],
			],
			link: pullRequestUrl,
			questions: false,
		});
	});

	test('totals an unshipped plan under its own heading, names unreadable records first, and draws no stage nothing was recorded for', () => {
		setupPlanEvidenceDetail({ evidence: { problems: [problem], headline: { startedAt: '2026-01-01T12:30:00.000Z' }, agents } });

		const text = document.body.textContent ?? '';

		expect({
			headings: screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
			rows: rowsOf('Totals'),
			problemFirst: text.indexOf(problem) > -1 && text.indexOf(problem) < text.indexOf('Totals'),
		}).toStrictEqual({
			headings: ['Totals'],
			rows: [
				['Time since plan start', '30m 00s', 'not merged yet'],
				['Agents used', '60', 'up to 11 at once'],
			],
			problemFirst: true,
		});
	});

	test('draws every stage under its own title in the order things happened, and says so when nothing is recorded', () => {
		setupPlanEvidenceDetail({ evidence: { plan: finishedPlan, checks: finishedChecks, ship: shippedShip } });
		const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
		document.body.innerHTML = '';
		setupPlanEvidenceDetail();

		expect({ headings, empty: screen.queryAllByText('No evidence recorded yet.').length }).toStrictEqual({ headings: ['Plan', 'Build', 'Ship'], empty: 1 });
	});
});
