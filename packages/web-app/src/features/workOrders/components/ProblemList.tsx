interface Props {
	/** One line per record that exists but could not be read. */
	problems: string[];
}

/** The records that would not read, named before anything drawn from the ones that did. Nothing is drawn when every record read. */
export const ProblemList = ({ problems }: Props) =>
	problems.length === 0 ? null : (
		<ul className="flex list-disc flex-col gap-1 rounded-2xl border border-border bg-muted/40 py-4 pr-5 pl-10 text-sm">
			{problems.map((problem) => (
				<li key={problem}>{problem}</li>
			))}
		</ul>
	);
