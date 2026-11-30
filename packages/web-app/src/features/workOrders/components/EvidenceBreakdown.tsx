interface Props {
	/** Names the list for assistive technology. */
	label: string;
	headers: string[];
	/** One list of cells per row, in the headers' order. */
	rows: string[][];
}

const cellClass = 'py-1.5 pr-6 align-top';

/** The items behind one of the summary's counts, as a small table under its row. */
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
						<td key={headers[index]} className={`${cellClass} break-words pl-4 ${index === headers.length - 1 ? '' : 'font-mono'}`}>
							{cell}
						</td>
					))}
				</tr>
			))}
		</tbody>
	</table>
);
