import { describe, expect, jest, test } from '@jest/globals';
import { PlanEvidence, type WorkOrderEvidenceTotals, type WorkOrderSummary, type WorkOrderView } from '@lightsout/engine';
import {
	EvidenceProvenance,
	PlanProgress,
	RunStatus,
	ShipBlockReason,
	ShippingStepId,
	ShipStatus,
	WorkOrderEventKind,
	WorkOrderMode,
	WorkOrderStatus,
} from '@lightsout/engine/contracts';
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { screen, within } from '@testing-library/react';
import { planEvidenceQueryOptions } from '#src/features/workOrders/queries/planEvidenceQueryOptions.ts';
import { workOrderEvidenceQueryOptions } from '#src/features/workOrders/queries/workOrderEvidenceQueryOptions.ts';
import { workOrderViewQueryOptions } from '#src/features/workOrders/queries/workOrderViewQueryOptions.ts';
import { WorkOrderScreen } from '#src/features/workOrders/screens/WorkOrderScreen.tsx';
import { formatLocalTime } from '#src/utils/formatLocalTime.ts';
import { renderWithQueryClient } from '#tests/helpers/renderWithQueryClient.tsx';

const name = 'search-work';

/** A multiple-plan work order with nothing shipped and no ship record — each test varies only what it reads. */
const buildView = ({ summary, ...overrides }: Partial<Omit<WorkOrderView, 'summary'>> & { summary?: Partial<WorkOrderSummary> } = {}): WorkOrderView => ({
	summary: {
		name,
		ticketRef: 'LO-42',
		branch: 'feature/search-basics',
		status: WorkOrderStatus.Building,
		plansDone: 1,
		plansTotal: 2,
		updatedAt: '2026-11-20T09:05:00.000Z',
		live: false,
		...summary,
	},
	mode: WorkOrderMode.MultiplePlan,
	plans: [],
	builtFromTicketBody: false,
	shipSteps: [],
	shipLive: false,
	history: [],
	...overrides,
});

const measured = (value: number) => ({ value, provenance: EvidenceProvenance.Measured });

/** A plan's evidence with a grade and its cost, as the plan's card reads it. */
const planEvidence = ({ plan }: { plan: string }): PlanEvidence =>
	PlanEvidence.parse({
		name: `${name}/${plan}`,
		headline: { recordedCostUsd: measured(5.5) },
		plan: {
			state: 'finished',
			gradePasses: [{ gradedAt: '2026-11-18T09:00:00.000Z', grade: 'A', gaps: measured(0), structural: measured(0), provenance: 'reported' }],
			findingsByStatus: [],
		},
	});

/**
 * The screen under a memory-history router whose one route renders it, with
 * the cache already holding everything the page fetches — the view, the
 * totals and each plan's evidence — so no server function is ever reached.
 */
const setupWorkOrderScreen = async ({
	view = buildView(),
	totals = { headline: {}, plansCovered: 0, plansCounted: 0, problems: [] },
	now = '2026-11-20T10:00:00.000Z',
}: {
	view?: WorkOrderView;
	totals?: WorkOrderEvidenceTotals;
	now?: string;
} = {}) => {
	jest.useFakeTimers({ now: new Date(now), doNotFake: ['setTimeout', 'setInterval', 'queueMicrotask', 'nextTick', 'setImmediate'] });
	const rootRoute = createRootRoute({ component: () => <WorkOrderScreen name={view.summary.name} /> });
	const router = createRouter({ routeTree: rootRoute, history: createMemoryHistory({ initialEntries: ['/'] }) });

	await router.load();
	renderWithQueryClient({
		ui: <RouterProvider router={router} />,
		seed: [
			{ queryKey: workOrderViewQueryOptions({ name: view.summary.name }).queryKey, data: view },
			{ queryKey: workOrderEvidenceQueryOptions({ name: view.summary.name }).queryKey, data: totals },
			...view.plans.map((plan) => ({
				queryKey: planEvidenceQueryOptions({ workOrder: view.summary.name, plan: plan.id }).queryKey,
				data: plan.id === bareId ? PlanEvidence.parse({ name: `${name}/${plan.id}`, headline: {} }) : planEvidence({ plan: plan.id }),
			})),
		],
	});
	await screen.findByRole('heading', { level: 1 });
};

/** A plan with no evidence recorded yet. */
const bareId = '002-ranking';

const searchBasics = { id: '001-search-basics', title: 'Search basics', progress: PlanProgress.Implemented };

const ranking = {
	id: bareId,
	title: 'Ranking',
	progress: PlanProgress.Ready,
	exclusion: { at: '2026-11-19T10:00:00.000Z', reason: 'Out of scope for this ticket' },
};

const headerText = () => screen.getByRole('heading', { level: 1 }).closest('header')?.textContent ?? '';

/** The titled part of the page, when it is there. */
const sectionTitled = ({ title }: { title: string }) => screen.queryByRole('heading', { level: 2, name: title })?.closest('section') ?? undefined;

const titleCases = [
	{ view: buildView({ plans: [searchBasics] }), title: 'LO-42 · Search basics' },
	{ view: buildView({ plans: [searchBasics, ranking] }), title: 'LO-42 · search-work' },
	{ view: buildView({ summary: { ticketRef: undefined } }), title: 'search-work' },
];

const blockedResult = {
	status: ShipStatus.Blocked,
	branch: 'feature/search-basics',
	reason: ShipBlockReason.ChecksTimedOut,
	detail: 'CI never settled on the pushed commit',
	failingChecks: ['unit-tests', 'typecheck'],
};

const shipSteps = [
	{ id: ShippingStepId.Integrate, status: RunStatus.Passed, durationMs: 65_000 },
	{ id: ShippingStepId.Checks, status: RunStatus.Failed, durationMs: undefined },
	{ id: ShippingStepId.Merge, status: undefined, durationMs: undefined },
];

describe('WorkOrderScreen', () => {
	test.each(titleCases)(
		'names a work order by its ticket and its one plan, and by its folder otherwise, with its breadcrumb trail as its only way up',
		async ({ view, title }) => {
			await setupWorkOrderScreen({ view });

			expect({
				title: screen.getByRole('heading', { level: 1 }).textContent,
				sectionNav: screen.queryByRole('navigation', { name: 'Your repo' }),
			}).toStrictEqual({
				title,
				sectionNav: null,
			});
		},
	);

	test('states where the work order stands beside its name, then its pull request, when it merged and its recorded cost on one line', async () => {
		await setupWorkOrderScreen({
			view: buildView({ summary: { status: WorkOrderStatus.Shipped, prUrl: 'https://github.com/acme/search/pull/7' }, mode: WorkOrderMode.SinglePlan }),
			totals: {
				headline: { startedAt: '2026-11-20T09:00:00.000Z', mergedAt: '2026-11-20T11:07:00.000Z', recordedCostUsd: measured(5.5) },
				plansCovered: 1,
				plansCounted: 1,
				problems: [],
			},
		});

		const text = headerText();

		expect({
			status: /Shipped/.test(text),
			pullRequest: screen.getByRole('link', { name: 'Pull request #7' }).getAttribute('href'),
			merged: text.includes(`Merged ${formatLocalTime({ iso: '2026-11-20T11:07:00.000Z' })}`),
			cost: text.includes('$5.50 recorded cost'),
			left: ['feature/search-basics', 'plans'].filter((fact) => text.includes(fact)),
		}).toStrictEqual({ status: true, pullRequest: 'https://github.com/acme/search/pull/7', merged: true, cost: true, left: [] });
	});

	test('names a pull request with no number by the words alone, says no merge time before a merge, notes a multiple-plan work order and says how many plans a part-built cost covers', async () => {
		await setupWorkOrderScreen({
			view: buildView({ summary: { prUrl: 'https://code.acme.test/search/changes/ranking' } }),
			totals: { headline: { recordedCostUsd: measured(5.5) }, plansCovered: 1, plansCounted: 2, problems: [] },
		});

		const text = headerText();

		expect({
			pullRequest: screen.getAllByRole('link', { name: 'Pull request' }).length,
			shown: ['Multiple plans', 'Building', '$5.50 recorded cost for 1 of 2 plans'].filter((note) => text.includes(note)),
			merged: /merged/i.test(text),
		}).toStrictEqual({ pullRequest: 1, shown: ['Multiple plans', 'Building', '$5.50 recorded cost for 1 of 2 plans'], merged: false });
	});

	test('names the branch until the work order has a pull request', async () => {
		await setupWorkOrderScreen();

		expect({ branch: headerText().includes('feature/search-basics'), links: screen.queryAllByRole('link', { name: /pull request/i }).length }).toStrictEqual({
			branch: true,
			links: 0,
		});
	});

	test('states no merge time or cost before any plan has evidence, and names each unreadable record', async () => {
		const problem = '001-search-basics: the run manifest of a1b2c3d4 could not be read';
		await setupWorkOrderScreen({
			totals: { headline: { mergedAt: '2026-11-20T11:07:00.000Z', recordedCostUsd: measured(5.5) }, plansCovered: 0, plansCounted: 2, problems: [problem] },
		});

		expect({ merged: /merged|recorded cost/i.test(headerText()), problem: headerText().includes(problem) }).toStrictEqual({ merged: false, problem: true });
	});

	test.each([
		{ status: WorkOrderStatus.Shipped, label: 'Shipped', tone: 'passed' },
		{ status: WorkOrderStatus.Blocked, label: 'Blocked', tone: 'failed' },
		{ status: WorkOrderStatus.Building, label: 'Building', tone: 'neutral' },
	])('colours the $label badge as $tone: green only once shipped, red only while blocked', async ({ status, label, tone }) => {
		await setupWorkOrderScreen({ view: buildView({ summary: { status } }) });

		const { className } = within(screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement).getByText(label);
		const tones = { passed: className.includes('bg-status-passed-light'), failed: className.includes('bg-status-failed-light') };

		expect(tones).toStrictEqual({ passed: tone === 'passed', failed: tone === 'failed' });
	});

	test('says why the last ship was blocked directly under the status, and nothing of the kind for a shipped one', async () => {
		await setupWorkOrderScreen({ view: buildView({ summary: { status: WorkOrderStatus.Blocked }, shipResult: blockedResult }) });
		const blocked = headerText();
		document.body.innerHTML = '';
		await setupWorkOrderScreen({ view: buildView({ shipResult: { status: ShipStatus.Shipped, branch: 'feature/search-basics', failingChecks: [] } }) });

		expect({
			blocked: [/Blocked/, /checks.timed.out/i, /CI never settled on the pushed commit/, /unit-tests/, /typecheck/].filter((pattern) => !pattern.test(blocked)),
			shipped: /last ship was blocked/.test(headerText()),
		}).toStrictEqual({ blocked: [], shipped: false });
	});

	test('says a blocked ship that recorded no reason was blocked, and no more', async () => {
		await setupWorkOrderScreen({ view: buildView({ shipResult: { status: ShipStatus.Blocked, branch: 'feature/search-basics', failingChecks: [] } }) });

		const note = screen.getByText(/The last ship was blocked/).closest('div');

		expect(note?.textContent).toBe('The last ship was blocked');
	});

	test('draws each plan as one card linking to its page, with its stage, its own figures, and an excluded plan marked with its reason', async () => {
		await setupWorkOrderScreen({ view: buildView({ plans: [searchBasics, ranking] }) });

		const cards = within(screen.getByRole('heading', { level: 2, name: 'Plans' }).closest('section') as HTMLElement).getAllByRole('link');

		expect(cards.map((card) => ({ href: card.getAttribute('href'), text: card.textContent }))).toStrictEqual([
			{
				href: '/app/work-orders/search-work/plans/001-search-basics',
				text: 'Search basicsImplemented001-search-basicsGradeACost$5.50',
			},
			{ href: '/app/work-orders/search-work/plans/002-ranking', text: 'RankingReadyExcluded — Out of scope for this ticket002-ranking' },
		]);
	});

	test.each([
		{ ticketBodyBuild: { progress: PlanProgress.Implementing, startedAt: '2026-11-20T09:00:00.000Z' }, since: true },
		{ ticketBodyBuild: undefined, since: false },
	])('notes a work order built from the ticket body, with how far that build got once it has started', async ({ ticketBodyBuild, since }) => {
		await setupWorkOrderScreen({ view: buildView({ mode: WorkOrderMode.SinglePlan, builtFromTicketBody: true, ticketBodyBuild }) });

		const text = screen.getByRole('heading', { level: 2, name: 'Plans' }).closest('section')?.textContent ?? '';

		expect({ ticketBody: /ticket body/i.test(text), since: /Implementing since/.test(text), none: /no plans yet/i.test(text) }).toStrictEqual({
			ticketBody: true,
			since,
			none: false,
		});
	});

	test('shows how the ship went step by step, then the activity, both in the open', async () => {
		await setupWorkOrderScreen({
			view: buildView({
				shipResult: blockedResult,
				shipSteps,
				history: [{ at: '2026-11-18T09:05:00.000Z', kind: WorkOrderEventKind.PlanAdded, detail: 'added plan 001-search-basics' }],
			}),
		});

		expect({
			ship: Array.from(sectionTitled({ title: 'Ship pipeline' })?.querySelectorAll('li') ?? []).map((step) => step.textContent),
			activity: Array.from(sectionTitled({ title: 'Activity' })?.querySelectorAll('li') ?? []).length,
			closed: document.querySelectorAll('details').length,
		}).toStrictEqual({ ship: ['Integrate1m 05s', 'ChecksFailed', 'MergeNot run'], activity: 1, closed: 0 });
	});

	test('says a work order with no plans and no activity has none yet, and shows no ship pipeline before a ship', async () => {
		await setupWorkOrderScreen();

		expect({
			plans: sectionTitled({ title: 'Plans' })?.textContent,
			activity: sectionTitled({ title: 'Activity' })?.textContent,
			ship: sectionTitled({ title: 'Ship pipeline' }),
		}).toStrictEqual({
			plans: expect.stringMatching(/no plans yet/i),
			activity: expect.stringMatching(/nothing recorded yet/i),
			ship: undefined,
		});
	});
});
