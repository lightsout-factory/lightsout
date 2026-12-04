import type { ReactNode } from 'react';

export interface EvidenceTableRow {
	/** What was done, in a few words. */
	name: string;
	/** What came of it; the figure the row is read for. */
	result: ReactNode;
	/** A few words qualifying the result; never a sentence. */
	detail?: string;
}

interface Props {
	/** Names the table for assistive technology; the section heading above it is what a sighted reader sees. */
	label: string;
	rows: EvidenceTableRow[];
}

const cellClass = 'px-6 py-3.5 align-middle';

/** One thing done per row: its name and what qualifies it on the left, its result at the right edge. */
export const EvidenceTable = ({ label, rows }: Props) => (
	<div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
		<table aria-label={label} className="w-full border-collapse text-left text-sm">
			<tbody>
				{rows.map((row) => (
					<tr key={row.name} className="border-border border-t first:border-t-0">
						<th scope="row" className={`${cellClass} font-normal`}>
							<span className="block font-semibold">{row.name}</span>
							{row.detail === undefined ? null : <span className="block text-muted-foreground">{row.detail}</span>}
						</th>
						<td className={`${cellClass} whitespace-nowrap text-right font-bold text-base text-drop-navy`}>{row.result}</td>
					</tr>
				))}
			</tbody>
		</table>
	</div>
);
