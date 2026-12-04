interface Props {
	/** Names the list for assistive technology. */
	label: string;
	headers: string[];
	/** One list of cells per row, in the headers' order. */
	rows: string[][];
}

const cellClass = 'min-w-24 py-1.5 pr-6 align-top';

/** The items behind one of a build step's counts, as a small table. */
export const EvidenceBreakdown = ({ label, headers, rows }: Props) => (
	<table aria-label={label} className="w-full border-collapse rounded-xl bg-muted/40 text-left text-xs">
		<thead>
			<tr>
				{headers.map((header) => (
					<th key={header} scope="col" className={`${cellClass} pt-3 pl-4 font-semibold text-muted-foreground-strong uppercase tracking-wide`}>
						{header}
					</th>
				))}
			</tr>
		</thead>
		<tbody>
			{rows.map((cells) => (
				<tr key={cells.join('|')} className="border-border border-t">
					{cells.map((cell, index) => (
						<td key={headers[index]} className={`${cellClass} pl-4 [overflow-wrap:anywhere] ${index === headers.length - 1 ? '' : 'font-mono'}`}>
							{cell}
						</td>
					))}
				</tr>
			))}
		</tbody>
	</table>
);
