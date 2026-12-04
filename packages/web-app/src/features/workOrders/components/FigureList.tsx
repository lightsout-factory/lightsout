import { cn } from '#src/utils/cn.ts';

export interface Figure {
	label: string;
	value: string;
}

interface Props {
	figures: Figure[];
	className?: string;
}

/** A few headline figures side by side, each under its label. */
export const FigureList = ({ figures, className }: Props) => (
	<dl className={cn('flex flex-wrap gap-x-8 gap-y-4', className)}>
		{figures.map(({ label, value }) => (
			<div key={label} className="flex flex-col gap-1">
				<dt className="text-muted-foreground text-sm">{label}</dt>
				<dd className="font-bold text-drop-navy text-lg">{value}</dd>
			</div>
		))}
	</dl>
);
