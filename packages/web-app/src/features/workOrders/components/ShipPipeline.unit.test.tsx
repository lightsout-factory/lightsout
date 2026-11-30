import { describe, expect, test } from '@jest/globals';
import { RunStatus, ShippingStepId } from '@lightsout/engine/contracts';
import { render, screen, within } from '@testing-library/react';
import { ShipPipeline } from '#src/features/workOrders/components/ShipPipeline.tsx';

type Steps = Parameters<typeof ShipPipeline>[0]['steps'];

const setupShipPipeline = ({ steps }: { steps: Steps }) => {
	render(<ShipPipeline steps={steps} />);

	const section = screen.getByRole('heading', { level: 2, name: 'Ship pipeline' }).closest('section') as HTMLElement;

	return {
		text: section.textContent,
		steps: within(section)
			.getAllByRole('listitem')
			.map((step) => step.textContent),
	};
};

const shippedSteps: Steps = [
	{ id: ShippingStepId.Integrate, status: RunStatus.Passed, durationMs: 601_000 },
	{ id: ShippingStepId.Push, status: RunStatus.Passed, durationMs: 3000 },
	{ id: ShippingStepId.PullRequest, status: RunStatus.Passed, durationMs: 7000 },
	{ id: ShippingStepId.Checks, status: RunStatus.Passed, durationMs: 610_000 },
	{ id: ShippingStepId.Merge, status: RunStatus.Passed, durationMs: 6000 },
	{ id: ShippingStepId.Sync, status: RunStatus.Passed, durationMs: 400 },
];

const stateCases = [
	{ status: RunStatus.Failed, word: 'Failed' },
	{ status: RunStatus.Escalated, word: 'Escalated' },
	{ status: RunStatus.Running, word: 'Running' },
	{ status: RunStatus.Pending, word: 'Waiting' },
	{ status: RunStatus.PausedRateLimit, word: 'Paused' },
	{ status: RunStatus.PausedBudget, word: 'Paused' },
	{ status: undefined, word: 'Not run' },
];

describe('ShipPipeline', () => {
	test('names each step in the order it ran with how long it took, and counts the ones that passed', () => {
		const { text, steps } = setupShipPipeline({ steps: shippedSteps });

		expect({ counted: text?.includes('6 of 6 passed'), steps }).toStrictEqual({
			counted: true,
			steps: ['Integrate10m 01s', 'Push3s', 'Pull request7s', 'Checks10m 10s', 'Merge6s', 'Syncunder 1s'],
		});
	});

	test.each(stateCases)('says a step that has not passed is $word, in place of a time', ({ status, word }) => {
		const { text, steps } = setupShipPipeline({
			steps: [
				{ id: ShippingStepId.Integrate, status: RunStatus.Passed, durationMs: 65_000 },
				{ id: ShippingStepId.Checks, status, durationMs: 9000 },
			],
		});

		expect({ counted: text?.includes('1 of 2 passed'), steps }).toStrictEqual({ counted: true, steps: ['Integrate1m 05s', `Checks${word}`] });
	});

	test('shows a passed step with no recorded time by its name alone', () => {
		const { steps } = setupShipPipeline({ steps: [{ id: ShippingStepId.Merge, status: RunStatus.Passed, durationMs: undefined }] });

		expect(steps).toStrictEqual(['Merge']);
	});
});
