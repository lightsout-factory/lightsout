interface Props {
	/** Whether anything the page draws carries the mark; the footnote is drawn only then. */
	marked: boolean;
}

/** What the mark beside a figure means, said once for the whole page. */
export const ReportedFootnote = ({ marked }: Props) =>
	marked ? <p className="text-muted-foreground text-xs">* Reported by an agent, not measured by lightsout.</p> : null;
