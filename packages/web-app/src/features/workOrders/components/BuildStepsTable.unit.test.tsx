import { describe, expect, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';
import { BuildStepsTable } from '#src/features/workOrders/components/BuildStepsTable.tsx';
import { buildEvidenceRun } from '#tests/helpers/buildEvidenceRun.ts';

const quietStep = { id: 'format-implement', durationMs: 5_000, invocations: 0, outputTokens: 0, costUsd: 0 };

const setupBuildStepsTable = ({ steps, run }: { steps: Record<string, unknown>[]; run?: Record<string, unknown> }) => {
	render(<BuildStepsTable run={buildEvidenceRun({ steps, run })} />);
};

const cells = () =>
	Array.from(screen.getByRole('table', { name: 'Run a1b2c3d4' }).querySelectorAll(':scope > * > tr')).map((row) =>
		Array.from(row.children).map((cell) => cell.textContent),
	);

describe('BuildStepsTable', () => {
	test('states how the run ended and how long it took, then each step with its tries, time, agents, output, cost and files, and their totals', () => {
		setupBuildStepsTable({ steps: [{ changedFiles: ['src/a.ts', 'src/b.ts'] }, quietStep] });

		const text = document.body.textContent ?? '';

		expect({
			line: ['Run a1b2c3d4', 'passed', '2m 10s wall', '1m 10s active', '20s in checks'].filter((part) => text.includes(part)).length,
			cells: cells(),
		}).toStrictEqual({
			line: 5,
			cells: [
				['Step', 'Tries', 'Time', 'Agents', 'Output', 'Cost', 'Files'],
				['implement', '1', '1m 05s', '2', '12.4k', '$1.50', '2'],
				['format-implement', '1', '5s', '—', '—', '—', '—'],
				['Total', '—', '1m 10s', '2', '12.4k', '$1.50', '2'],
			],
		});
	});

	test('says a step that did not pass by its status, shows a step with no time as a dash, and totals no files when no step recorded any', () => {
		setupBuildStepsTable({ steps: [{ status: 'failed', durationMs: undefined }], run: { status: 'failed' } });

		expect(cells().slice(1)).toStrictEqual([
			['implementfailed', '1', '—', '2', '12.4k', '$1.50', '—'],
			['Total', '—', '1m 10s', '2', '12.4k', '$1.50', '—'],
		]);
	});

	test('opens a step onto what it recorded and closes it again, and gives a step that recorded nothing more nothing to open', () => {
		setupBuildStepsTable({ steps: [{ summary: 'Sorted ties by id.' }, quietStep] });
		const closed = screen.queryAllByText('Sorted ties by id.').length;

		fireEvent.click(screen.getByRole('button', { name: 'implement' }));
		const opened = {
			summary: screen.queryAllByText('Sorted ties by id.').length,
			expanded: screen.getByRole('button', { name: 'implement' }).getAttribute('aria-expanded'),
		};
		fireEvent.click(screen.getByRole('button', { name: 'implement' }));

		expect({ closed, opened, closedAgain: screen.queryAllByText('Sorted ties by id.').length, buttons: screen.getAllByRole('button').length }).toStrictEqual({
			closed: 0,
			opened: { summary: 1, expanded: 'true' },
			closedAgain: 0,
			buttons: 1,
		});
	});
});
