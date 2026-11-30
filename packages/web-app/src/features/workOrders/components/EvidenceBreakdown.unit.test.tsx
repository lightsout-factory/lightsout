import { describe, expect, test } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { EvidenceBreakdown } from '#src/features/workOrders/components/EvidenceBreakdown.tsx';

const setupEvidenceBreakdown = () => {
	render(
		<EvidenceBreakdown
			label="Standards findings"
			headers={['Rule', 'File', 'Result']}
			rows={[
				['acme/max-nesting', 'src/ranking/sortByAge.ts', 'Fixed'],
				['acme/no-magic-numbers', 'src/ranking/scoreResult.ts', 'Remaining'],
			]}
		/>,
	);
};

describe('EvidenceBreakdown', () => {
	test('draws the items behind a count as a headed table, one item per row', () => {
		setupEvidenceBreakdown();

		const rows = Array.from(screen.getByRole('table', { name: 'Standards findings' }).querySelectorAll('tr')).map((row) =>
			Array.from(row.children).map((cell) => cell.textContent),
		);

		expect(rows).toStrictEqual([
			['Rule', 'File', 'Result'],
			['acme/max-nesting', 'src/ranking/sortByAge.ts', 'Fixed'],
			['acme/no-magic-numbers', 'src/ranking/scoreResult.ts', 'Remaining'],
		]);
	});
});
