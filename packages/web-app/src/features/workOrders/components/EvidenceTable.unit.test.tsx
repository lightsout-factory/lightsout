import { describe, expect, test } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { EvidenceTable, type EvidenceTableRow } from '#src/features/workOrders/components/EvidenceTable.tsx';
import { readEvidenceRows } from '#tests/helpers/readEvidenceRows.ts';

const setupEvidenceTable = ({ rows }: { rows: EvidenceTableRow[] }) => {
	render(<EvidenceTable label="Build" rows={rows} />);
};

const drawnRows = () => readEvidenceRows({ within: screen.getByRole('table', { name: 'Build' }) });

describe('EvidenceTable', () => {
	test('draws one row per thing done: its name with its detail beneath, and its result in a cell of its own', () => {
		setupEvidenceTable({
			rows: [
				{ name: 'Quality checks', result: '5 runs', detail: '2 failed · 1 fixed' },
				{ name: 'Decisions made without you', result: 3 },
			],
		});

		expect({ cells: screen.getAllByRole('row').map((row) => row.children.length), rows: drawnRows() }).toStrictEqual({
			cells: [2, 2],
			rows: [
				['Quality checks', '5 runs', '2 failed · 1 fixed'],
				['Decisions made without you', '3', ''],
			],
		});
	});
});
