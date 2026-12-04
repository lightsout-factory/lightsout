import { describe, expect, jest, test } from '@jest/globals';
import { type PlanEvidence, PlanWorkspaceView } from '@lightsout/engine';
import { WorkOrderMode, WorkOrderStatus, type WorkOrderView } from '@lightsout/engine/contracts';
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { fireEvent, screen } from '@testing-library/react';
import { planWorkspaceQueryOptions } from '#src/features/workOrders/queries/planWorkspaceQueryOptions.ts';
import { workOrderViewQueryOptions } from '#src/features/workOrders/queries/workOrderViewQueryOptions.ts';
import { PlanScreen } from '#src/features/workOrders/screens/PlanScreen.tsx';
import { renderWithQueryClient } from '#tests/helpers/renderWithQueryClient.tsx';

// Mocked Imports
// -------------------------
// The server function is the boundary the Build tab's query reaches when its
// key is not seeded: holding it open or refusing it is how the tab's loading
// and unreadable states are reached.
const mockGetPlanEvidence = jest.fn<(params: { data: { name: string } }) => Promise<PlanEvidence>>();

jest.mock('#src/features/workOrders/server/getPlanEvidenceServerFn.ts', () => ({
	getPlanEvidenceServerFn: (params: { data: { name: string } }) => mockGetPlanEvidence(params),
}));
// -------------------------

const workOrder = 'lo-7-search-ranking';
const plan = '001-ranking';

/** The page with only its workspace and its work order seeded and its Build tab opened, so the tab asks the server function for the record of what lightsout did. */
const setupPlanScreenBuildTab = async ({ answer }: { answer: () => Promise<PlanEvidence> }) => {
	mockGetPlanEvidence.mockImplementation(answer);
	const workspace = PlanWorkspaceView.parse({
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
	});
	const view: WorkOrderView = {
		summary: {
			name: workOrder,
			branch: 'feature/search-ranking',
			status: WorkOrderStatus.Building,
			plansDone: 0,
			plansTotal: 1,
			updatedAt: '2026-01-01T00:05:00.000Z',
			live: false,
		},
		mode: WorkOrderMode.SinglePlan,
		plans: [],
		builtFromTicketBody: false,
		shipSteps: [],
		shipLive: false,
		history: [],
	};
	const rootRoute = createRootRoute({ component: () => <PlanScreen workOrder={workOrder} plan={plan} /> });
	const router = createRouter({ routeTree: rootRoute, history: createMemoryHistory({ initialEntries: ['/'] }) });
	await router.load();
	renderWithQueryClient({
		ui: <RouterProvider router={router} />,
		seed: [
			{ queryKey: planWorkspaceQueryOptions({ workOrder, plan }).queryKey, data: workspace },
			{ queryKey: workOrderViewQueryOptions({ name: workOrder }).queryKey, data: view },
		],
	});
	// A tab strip selects on the press, not on the release.
	fireEvent.mouseDown(await screen.findByRole('tab', { name: 'Build' }));
};

describe('PlanScreen', () => {
	test('says it is loading while the record of the build has not arrived', async () => {
		await setupPlanScreenBuildTab({ answer: () => new Promise<PlanEvidence>(() => undefined) });

		const panel = screen.getByRole('tabpanel');

		expect(panel.textContent).toMatch(/loading/i);
	});

	test('says the record could not be read when the server refuses it', async () => {
		await setupPlanScreenBuildTab({ answer: () => Promise.reject(new Error('activity.jsonl could not be read')) });

		const message = await screen.findByText(/could not be read/i);

		expect(message).toBeInTheDocument();
	});
});
