import { describe, expect, test } from '@jest/globals';
import { EvidenceProvenance, PlanEvidence, PlanWorkspaceView, RunStatus } from '@lightsout/engine';
import { PlanProgress, WorkOrderMode, WorkOrderStatus, type WorkOrderView } from '@lightsout/engine/contracts';
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { fireEvent, screen, within } from '@testing-library/react';
import { planEvidenceQueryOptions } from '#src/features/workOrders/queries/planEvidenceQueryOptions.ts';
import { planWorkspaceQueryOptions } from '#src/features/workOrders/queries/planWorkspaceQueryOptions.ts';
import { workOrderViewQueryOptions } from '#src/features/workOrders/queries/workOrderViewQueryOptions.ts';
import { PlanScreen } from '#src/features/workOrders/screens/PlanScreen.tsx';
import { formatLocalTime } from '#src/utils/formatLocalTime.ts';
import { renderWithQueryClient } from '#tests/helpers/renderWithQueryClient.tsx';

const workOrder = 'lo-7-search-ranking';
const plan = '001-ranking';

const planText = 'Rank results by recency, newest first.';
const notesText = 'Recency beats relevance for this audience.';

/** A run of this plan that ended failed, as the workspace lists it. */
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

/** Parsed through the engine's own contract, so every default the view carries is filled exactly as the reader fills it. */
const buildWorkspace = (overrides: Record<string, unknown> = {}): PlanWorkspaceView =>
	PlanWorkspaceView.parse({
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
		...overrides,
	});

const pullRequestUrl = 'https://github.com/acme/search/pull/7';

/** The work order the plan belongs to, shipped through a pull request, holding the plan under its title. */
const buildWorkOrderView = ({ plans }: Partial<Pick<WorkOrderView, 'plans'>> = {}): WorkOrderView => ({
	summary: {
		name: workOrder,
		ticketRef: 'LO-7',
		branch: 'feature/search-ranking',
		status: WorkOrderStatus.Shipped,
		prUrl: pullRequestUrl,
		plansDone: 1,
		plansTotal: 1,
		updatedAt: '2026-01-01T12:07:00.000Z',
		live: false,
	},
	mode: WorkOrderMode.SinglePlan,
	plans: plans ?? [{ id: plan, title: 'Rank by recency', progress: PlanProgress.Implemented }],
	builtFromTicketBody: false,
	shipSteps: [],
	shipLive: false,
	history: [],
});

/** A plan with its recorded cost and one build run. */
const buildEvidence = (): PlanEvidence =>
	PlanEvidence.parse({
		name: `${workOrder}/${plan}`,
		headline: {
			startedAt: '2026-01-01T10:00:00.000Z',
			mergedAt: '2026-01-01T12:07:00.000Z',
			recordedCostUsd: { value: 5.5, provenance: EvidenceProvenance.Measured },
		},
		build: {
			state: 'finished',
			runs: [
				{
					runId: 'b2c3d4e5-0000-0000-0000-000000000000',
					status: RunStatus.Passed,
					updatedAt: '2026-01-01T11:00:00.000Z',
					wallMs: 130_000,
					activeMs: 70_000,
					gateMs: 20_000,
					steps: [{ id: 'implement', status: RunStatus.Passed, attempts: 1, durationMs: 65_000, invocations: 2, outputTokens: 12_400, costUsd: 1.5 }],
					provenance: EvidenceProvenance.Measured,
				},
			],
		},
	});

/** The page under a memory-history router whose one route renders it, with its workspace and its evidence seeded so no server function runs. */
const setupPlanScreen = async ({ workspace = buildWorkspace(), view = buildWorkOrderView() }: { workspace?: PlanWorkspaceView; view?: WorkOrderView } = {}) => {
	const rootRoute = createRootRoute({ component: () => <PlanScreen workOrder={workOrder} plan={plan} /> });
	const router = createRouter({ routeTree: rootRoute, history: createMemoryHistory({ initialEntries: ['/'] }) });
	await router.load();
	renderWithQueryClient({
		ui: <RouterProvider router={router} />,
		seed: [
			{ queryKey: planWorkspaceQueryOptions({ workOrder, plan }).queryKey, data: workspace },
			{ queryKey: workOrderViewQueryOptions({ name: workOrder }).queryKey, data: view },
			{ queryKey: planEvidenceQueryOptions({ workOrder, plan }).queryKey, data: buildEvidence() },
		],
	});
	await screen.findByRole('tab', { name: 'Build' });
};

/** The page's own tab strip and open panel. The Plan tab holds a strip of its own, so the page's are the first of each. */
const pageTabs = () => {
	const [strip] = screen.getAllByRole('tablist');
	const [panel] = screen.getAllByRole('tabpanel');

	return { strip: strip as HTMLElement, panel: panel as HTMLElement };
};

// A tab strip selects on the press, not on the release. A bare `click` fires
// no mouse-down, so the strip would stay exactly where it was.
const chooseTab = ({ name }: { name: string }) => {
	fireEvent.mouseDown(screen.getByRole('tab', { name }));
};

/** Every text one of the stage tabs shows, so each case states which of them its open tab holds. */
const stageTexts = [notesText, planText, 'Rank by recency'];

const stageCases = [
	{ tab: 'Brainstorm', expected: [notesText] },
	{ tab: 'Plan', expected: [planText] },
	{ tab: 'Build', expected: ['Rank by recency'] },
];

describe('PlanScreen', () => {
	test.each([
		{ runs: [], expected: { open: 'Plan', shown: [planText] } },
		{ runs: [failedRun], expected: { open: 'Build', shown: ['Run b2c3d4e5'] } },
	])('names its tabs in the order things happened and opens on the latest stage the plan has reached', async ({ runs, expected }) => {
		await setupPlanScreen({ workspace: buildWorkspace({ planText, runs }) });

		const { strip, panel } = pageTabs();

		expect({
			tabs: within(strip)
				.getAllByRole('tab')
				.map((tab) => tab.textContent),
			open: within(strip).getByRole('tab', { selected: true }).textContent,
			shown: [planText, 'Run b2c3d4e5'].filter((text) => within(panel).queryAllByText(text).length > 0),
		}).toStrictEqual({ tabs: ['Brainstorm', 'Plan', 'Build'], ...expected });
	});

	test('heads the page with the plan by its number, title and stage, then what is its own — its recorded cost and when it was last built — and nothing of the pull request', async () => {
		await setupPlanScreen();

		const header = screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;
		const text = header.textContent ?? '';

		expect({
			title: screen.getByRole('heading', { level: 1 }).textContent,
			stage: within(header).queryAllByText('Implemented').length,
			cost: text.includes('$5.50 recorded cost'),
			built: text.includes(`Last built ${formatLocalTime({ iso: '2026-01-01T11:00:00.000Z' })}`),
			workOrderFacts: [/pull request/i, /merged/i].filter((pattern) => pattern.test(text)).length,
		}).toStrictEqual({ title: 'Plan 001 · Rank by recency', stage: 1, cost: true, built: true, workOrderFacts: 0 });
	});

	test('names a plan the work order does not hold by its id, with no stage', async () => {
		await setupPlanScreen({ view: buildWorkOrderView({ plans: [] }) });

		const heading = screen.getByRole('heading', { level: 1 });

		expect({ title: heading.textContent, stage: heading.parentElement?.children.length }).toStrictEqual({ title: plan, stage: 1 });
	});

	test.each(stageCases)("each stage's tab shows that stage's own record", async ({ tab, expected }) => {
		await setupPlanScreen({ workspace: buildWorkspace({ planText, notesText, runs: [failedRun] }) });

		chooseTab({ name: tab });
		const { panel } = pageTabs();

		expect(stageTexts.filter((text) => within(panel).queryAllByText(text).length > 0)).toStrictEqual(expected);
	});

	test('lists every problem the workspace reported', async () => {
		await setupPlanScreen({ workspace: buildWorkspace({ problems: ['grade.json could not be parsed', 'phase2-ranking.md could not be read'] }) });

		const { strip: tablist } = pageTabs();
		const problems = [screen.getByText('grade.json could not be parsed'), screen.getByText('phase2-ranking.md could not be read')];

		expect(problems.map((problem) => Boolean(problem.compareDocumentPosition(tablist) & Node.DOCUMENT_POSITION_FOLLOWING))).toStrictEqual([true, true]);
	});
});
