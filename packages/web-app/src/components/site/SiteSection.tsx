import type { ReactNode } from 'react';

interface Props {
	title: string;
	/** A short count or state for the whole part, set against its title. */
	aside?: string;
	children: ReactNode;
}

/** One titled part of a public-site page, ruled off from the part above it. */
export const SiteSection = ({ title, aside, children }: Props) => (
	<section className="flex flex-col gap-5 border-border border-t pt-8">
		<div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
			<h2 className="font-bold text-drop-navy text-xl">{title}</h2>
			{aside === undefined ? null : <p className="text-muted-foreground text-sm">{aside}</p>}
		</div>
		{children}
	</section>
);
