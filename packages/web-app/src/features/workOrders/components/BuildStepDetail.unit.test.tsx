import { describe, expect, test } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { BuildStepDetail, hasStepDetail } from '#src/features/workOrders/components/BuildStepDetail.tsx';
import { buildEvidenceRun } from '#tests/helpers/buildEvidenceRun.ts';

const stepOf = (step: Record<string, unknown>) => buildEvidenceRun({ steps: [step] }).steps[0] as Parameters<typeof BuildStepDetail>[0]['step'];

const setupBuildStepDetail = (step: Record<string, unknown>) => {
	render(<BuildStepDetail step={stepOf(step)} />);
};

const cellsOf = (label: string) =>
	Array.from(screen.getByRole('table', { name: label }).querySelectorAll('tr')).map((row) => Array.from(row.children).map((cell) => cell.textContent));

const headings = () => screen.queryAllByRole('heading', { level: 4 }).map((heading) => heading.textContent);

const check = (overrides: Record<string, unknown> = {}) => ({
	kind: 'check',
	group: 'root',
	command: 'pnpm check',
	outcome: 'passed',
	durationMs: 4_000,
	rerun: false,
	selfCheck: false,
	...overrides,
});

const detailCases = [
	{ part: 'nothing', step: {}, expected: false },
	{ part: 'a summary', step: { summary: 'Sorted ties by id.' }, expected: true },
	{ part: 'a cleanup pass', step: { cleanup: { rounds: 0, fixed: [], remaining: [], carried: 0, reviewFindings: 0 } }, expected: true },
	{ part: 'a check', step: { checks: [check()] }, expected: true },
	{ part: 'changed files', step: { changedFiles: ['src/sort.ts'] }, expected: true },
	{ part: 'no changed file', step: { changedFiles: [] }, expected: false },
];

describe('BuildStepDetail', () => {
	test('lists every check the step ran with how each ended, the repair attempts it spent, and what a failed check printed', () => {
		setupBuildStepDetail({
			checks: [
				check({ outcome: 'failed', output: 'TS2345: wrong type' }),
				check({ rerun: true, durationMs: undefined }),
				check({ kind: 'test', command: 'pnpm test:unit', selfCheck: true }),
				check({ kind: 'build', group: 'web-app', command: 'pnpm build', outcome: 'skipped', durationMs: undefined }),
				check({ outcome: 'failed' }),
			],
			repairs: [
				{ gateFamily: 'check', attempts: 1 },
				{ gateFamily: 'test', attempts: 2 },
			],
		});

		expect({
			headings: headings(),
			cells: cellsOf('Checks'),
			repairs: screen.queryAllByText('Repair attempts: check 1, test 2').length,
			printed: screen.getAllByRole('figure').map((figure) => figure.textContent),
		}).toStrictEqual({
			headings: ['Checks · 5 runs · 2 failed'],
			cells: [
				['Check', 'Command', 'Result'],
				['1. check · root', 'pnpm check', 'failed · 4s'],
				['2. check · root', 'pnpm check', 'passed · rerun'],
				['3. test · root', 'pnpm test:unit', "passed · agent's own pre-check · 4s"],
				['4. build · web-app', 'pnpm build', 'skipped'],
				['5. check · root', 'pnpm check', 'failed · 4s'],
			],
			repairs: 1,
			printed: ['What check 1 printed when it failed (check · root)TS2345: wrong type'],
		});
	});

	test('lists the tests written before the code, each test change reviewed with its verdict, and every rejection', () => {
		setupBuildStepDetail({
			acceptanceTests: [{ criterion: 'Ties sort by id', testFile: 'src/sort.unit.test.ts', testName: 'sorts ties by id' }],
			testReviews: [{ path: 'src/sort.unit.test.ts', decision: 'approve', reason: 'The plan changes how ties sort.' }],
			testRejections: ['src/gone.unit.test.ts was deleted'],
		});

		expect({
			headings: headings(),
			written: cellsOf('Tests written before the code'),
			reviewed: cellsOf('Test changes reviewed'),
			rejections: screen.getAllByRole('listitem').map((item) => item.textContent),
		}).toStrictEqual({
			headings: ['Tests written before the code · 1', 'Test changes reviewed · 1 · 1 rejected*'],
			written: [
				['Test file', 'Test'],
				['src/sort.unit.test.ts', 'sorts ties by id'],
			],
			reviewed: [
				['File', 'Verdict', 'Why'],
				['src/sort.unit.test.ts', 'approve', 'The plan changes how ties sort.'],
			],
			rejections: ['src/gone.unit.test.ts was deleted'],
		});
	});

	test('states a cleanup pass by its rounds, how it ended and its counts, with each finding by its rule', () => {
		setupBuildStepDetail({
			cleanup: {
				rounds: 2,
				endReason: 'clean',
				found: 2,
				fixed: [{ rule: 'acme/max-nesting', files: ['src/a.ts'] }],
				remaining: [{ rule: 'acme/no-magic-numbers', files: ['src/b.ts', 'src/c.ts'] }],
				carried: 19,
				reviewFindings: 1,
			},
		});

		expect({
			facts: screen.queryAllByText('2 rounds · ended clean · 2 found · 1 fixed · 1 remaining · 19 carried forward · 1 review finding').length,
			findings: cellsOf('Standards findings'),
		}).toStrictEqual({
			facts: 1,
			findings: [
				['Rule', 'File', 'Result'],
				['acme/max-nesting', 'src/a.ts', 'Fixed'],
				['acme/no-magic-numbers', 'src/b.ts, src/c.ts', 'Remaining'],
			],
		});
	});

	test('claims no found count an older cleanup record lacks, says one still going, and lists nothing when it found nothing', () => {
		setupBuildStepDetail({ cleanup: { rounds: 1, fixed: [], remaining: [], carried: 0, reviewFindings: 0 } });

		expect({
			facts: screen.queryAllByText('1 round · still going · 0 remaining · 0 carried forward · 0 review findings').length,
			tables: screen.queryAllByRole('table').length,
		}).toStrictEqual({ facts: 1, tables: 0 });
	});

	test("shows the agent's own summary, its searches for existing code with misses, its judgement calls and the files it changed, each marked when an agent reported it", () => {
		setupBuildStepDetail({
			summary: 'Sorted ties by id.',
			searches: [
				{ symbol: 'sortById', searches: ['sortBy', 'compareIds'], matches: ['src/sortByDate.ts'] },
				{ symbol: 'scoreResult', searches: ['scoreResult'], matches: [] },
			],
			judgementCalls: ['Kept the old sort for empty lists.'],
			changedFiles: ['src/sort.ts', 'src/sort.unit.test.ts'],
		});

		expect({
			headings: headings(),
			summary: screen.queryAllByText('Sorted ties by id.').length,
			searches: cellsOf('Searches for existing code'),
			lists: screen.getAllByRole('listitem').map((item) => item.textContent),
		}).toStrictEqual({
			headings: ['What the agent said it did*', 'Searches for existing code · 2*', 'Judgement calls · 1*', 'Files changed · 2'],
			summary: 1,
			searches: [
				['Looked for', 'Searched', 'Found'],
				['sortById', 'sortBy, compareIds', 'src/sortByDate.ts'],
				['scoreResult', 'scoreResult', 'nothing'],
			],
			lists: ['Kept the old sort for empty lists.', 'src/sort.ts', 'src/sort.unit.test.ts'],
		});
	});

	test('says a review that rejected nothing, and draws nothing for a step that recorded nothing', () => {
		setupBuildStepDetail({ testReviews: [{ path: 'src/sort.unit.test.ts', decision: 'approve', reason: 'Needed.' }] });
		const reviewed = headings();
		document.body.innerHTML = '';
		setupBuildStepDetail({});

		expect({ reviewed, empty: headings() }).toStrictEqual({ reviewed: ['Test changes reviewed · 1 · none rejected*'], empty: [] });
	});

	test.each(detailCases)('hasStepDetail: a step that recorded $part has something to open: $expected', ({ step, expected }) => {
		expect(hasStepDetail({ step: stepOf(step) })).toBe(expected);
	});
});
