import { describe, expect, test } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { EvidenceTable, type EvidenceTableRow } from '#src/features/workOrders/components/EvidenceTable.tsx';

const setupEvidenceTable = ({ rows }: { rows: EvidenceTableRow[] }) => {
	render(<EvidenceTable label="Build" rows={rows} />);
};

/** Every row of the table as the text of its cells. */
const drawnRows = () => screen.getAllByRole('row').map((row) => Array.from(row.children).map((cell) => cell.textContent));

describe('EvidenceTable', () => {
	test('draws one row per thing done, as its name, its result and its detail', () => {
		setupEvidenceTable({
			rows: [
				{ name: 'Quality checks', result: '5 runs', detail: '2 failed · 1 fixed' },
				{ name: 'Decisions made without you', result: 3 },
			],
		});

		expect({ table: screen.getByRole('table', { name: 'Build' }).tagName, rows: drawnRows() }).toStrictEqual({
			table: 'TABLE',
			rows: [
				['Quality checks', '5 runs', '2 failed · 1 fixed'],
				['Decisions made without you', '3', ''],
			],
		});
	});

	test('marks only a row that rests on an agent report, after its detail', () => {
		setupEvidenceTable({
			rows: [
				{ name: 'Test changes reviewed', result: '3 files', detail: '0 rejected', reported: true },
				{ name: 'Existing-code searches', result: 2, reported: true },
				{ name: 'Quality checks', result: '5 runs', detail: 'none failed' },
			],
		});

		expect(drawnRows().map((cells) => cells[2])).toStrictEqual(['0 rejected · reported by agent', 'reported by agent', 'none failed']);
	});

	test('draws a row breakdown beneath it, across the whole table', () => {
		setupEvidenceTable({ rows: [{ name: 'Standards findings', result: '1 found', breakdown: <p>acme/max-nesting</p> }] });

		const cell = screen.getByText('acme/max-nesting').closest('td');

		expect({ span: cell?.getAttribute('colspan'), rows: screen.getAllByRole('row').length }).toStrictEqual({ span: '3', rows: 2 });
	});
});
