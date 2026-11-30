import { describe, expect, test } from '@jest/globals';
import { EvidenceProvenance, PlanEvidence, PlanWorkspaceView, RunStatus } from '@lightsout/engine';
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { fireEvent, screen, within } from '@testing-library/react';
import { planEvidenceQueryOptions } from '#src/features/workOrders/queries/planEvidenceQueryOptions.ts';
import { planWorkspaceQueryOptions } from '#src/features/workOrders/queries/planWorkspaceQueryOptions.ts';
import { PlanScreen } from '#src/features/workOrders/screens/PlanScreen.tsx';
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

/** A plan merged two hours and seven minutes after planning began, with its recorded cost and a shipped branch. */
const buildEvidence = (): PlanEvidence =>
	PlanEvidence.parse({
		name: `${workOrder}/${plan}`,
		headline: {
			startedAt: '2026-01-01T10:00:00.000Z',
			mergedAt: '2026-01-01T12:07:00.000Z',
			recordedCostUsd: { value: 5.5, provenance: EvidenceProvenance.Measured },
		},
		ship: { state: 'finished', result: { status: 'blocked', failingChecks: ['acme-lint'], provenance: 'measured' }, steps: [] },
	});

/** The page under a memory-history router whose one route renders it, with its workspace and its evidence seeded so no server function runs. */
const setupPlanScreen = async ({ workspace = buildWorkspace() }: { workspace?: PlanWorkspaceView } = {}) => {
	const rootRoute = createRootRoute({ component: () => <PlanScreen workOrder={workOrder} plan={plan} /> });
	const router = createRouter({ routeTree: rootRoute, history: createMemoryHistory({ initialEntries: ['/'] }) });
	await router.load();
	renderWithQueryClient({
		ui: <RouterProvider router={router} />,
		seed: [
			{ queryKey: planWorkspaceQueryOptions({ workOrder, plan }).queryKey, data: workspace },
			{ queryKey: planEvidenceQueryOptions({ workOrder, plan }).queryKey, data: buildEvidence() },
		],
	});
	await screen.findByRole('tablist');
};

// A tab strip selects on the press, not on the release. A bare `click` fires
// no mouse-down, so the strip would stay exactly where it was.
const chooseTab = ({ name }: { name: string }) => {
	fireEvent.mouseDown(screen.getByRole('tab', { name }));
};

/** Every text one of the stage tabs shows, so each case states which of them its open tab holds. */
const stageTexts = [/plan start to merge/i, notesText, planText, 'Rank by recency'];

const stageCases = [
	{ tab: 'Brainstorm', expected: [notesText] },
	{ tab: 'Plan', expected: [planText] },
	{ tab: 'Build', expected: ['Rank by recency'] },
];

describe('PlanScreen', () => {
	test('names its tabs in the order things happened and opens on the summary', async () => {
		await setupPlanScreen();

		const panel = screen.getByRole('tabpanel');

		expect({
			tabs: screen.getAllByRole('tab').map((tab) => tab.textContent),
			open: screen.getByRole('tab', { selected: true }).textContent,
			summary: [/plan start to merge/i, /recorded cost/i, /\$5\.50/].map((text) => within(panel).queryAllByText(text).length),
		}).toStrictEqual({ tabs: ['Summary', 'Brainstorm', 'Plan', 'Build'], open: 'Summary', summary: [1, 1, 1] });
	});

	test.each(stageCases)("each stage's tab shows that stage's own record", async ({ tab, expected }) => {
		await setupPlanScreen({ workspace: buildWorkspace({ planText, notesText, runs: [failedRun] }) });

		chooseTab({ name: tab });
		const [panel] = screen.getAllByRole('tabpanel');

		expect(stageTexts.filter((text) => within(panel as HTMLElement).queryAllByText(text).length > 0)).toStrictEqual(expected);
	});

	test('lists every problem the workspace reported', async () => {
		await setupPlanScreen({ workspace: buildWorkspace({ problems: ['grade.json could not be parsed', 'phase2-ranking.md could not be read'] }) });

		const tablist = screen.getByRole('tablist');
		const problems = [screen.getByText('grade.json could not be parsed'), screen.getByText('phase2-ranking.md could not be read')];

		expect(problems.map((problem) => Boolean(problem.compareDocumentPosition(tablist) & Node.DOCUMENT_POSITION_FOLLOWING))).toStrictEqual([true, true]);
	});
});
