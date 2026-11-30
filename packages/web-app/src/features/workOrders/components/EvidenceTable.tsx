import { Fragment, type ReactNode } from 'react';

export interface EvidenceTableRow {
	/** What was done, in a few words. */
	name: string;
	/** What came of it; the figure the row is read for. */
	result: ReactNode;
	/** A few words qualifying the result; never a sentence. */
	detail?: string;
	/** True when the row rests on an agent's own report rather than the engine's measurement. */
	reported?: boolean;
	/** A list the row grows beneath it, such as each finding behind a count. */
	breakdown?: ReactNode;
}

interface Props {
	/** Names the table for assistive technology; the section heading above it is what a sighted reader sees. */
	label: string;
	rows: EvidenceTableRow[];
}

const cellClass = 'px-5 py-3 align-baseline';

const detailText = ({ detail, reported }: Pick<EvidenceTableRow, 'detail' | 'reported'>) =>
	[detail, reported === true ? 'reported by agent' : undefined].filter((part) => part !== undefined).join(' · ');

/** One thing done per row: its name to scan down, its result to read, its detail beside it. */
export const EvidenceTable = ({ label, rows }: Props) => (
	<div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
		<table aria-label={label} className="w-full border-collapse text-left text-sm">
			<tbody>
				{rows.map((row) => (
					<Fragment key={row.name}>
						<tr className="border-border border-t first:border-t-0">
							<th scope="row" className={`${cellClass} font-semibold md:w-2/5`}>
								{row.name}
							</th>
							<td className={`${cellClass} whitespace-nowrap font-bold text-base text-drop-navy md:w-1/5`}>{row.result}</td>
							<td className={`${cellClass} text-muted-foreground`}>{detailText(row)}</td>
						</tr>
						{row.breakdown === undefined ? null : (
							<tr>
								<td colSpan={3} className="px-5 pb-4">
									{row.breakdown}
								</td>
							</tr>
						)}
					</Fragment>
				))}
			</tbody>
		</table>
	</div>
);
