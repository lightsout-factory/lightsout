import * as TabsPrimitive from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';
import { TabsVariant } from '#src/constants/TabsVariant.ts';
import { cn } from '#src/utils/cn.ts';

interface TabItem {
	value: string;
	label: ReactNode;
	content: ReactNode;
}

const variantClasses: Record<TabsVariant, { root: string; list: string; trigger: string }> = {
	[TabsVariant.Underline]: {
		root: 'flex flex-col gap-4',
		list: 'flex min-w-0 gap-1 overflow-x-auto border-border border-b',
		trigger:
			'-mb-px shrink-0 cursor-pointer whitespace-nowrap border-transparent border-b-2 px-3 py-2 font-medium text-muted-foreground text-sm transition-colors hover:text-foreground data-[state=active]:border-primary data-[state=active]:text-foreground',
	},
	[TabsVariant.Pill]: {
		root: 'flex flex-col gap-6',
		list: 'flex min-w-0 flex-wrap gap-2',
		trigger:
			'cursor-pointer whitespace-nowrap rounded-full border border-border px-3.5 py-1.5 font-medium text-muted-foreground text-xs transition-colors hover:text-foreground data-[state=active]:border-primary data-[state=active]:bg-muted data-[state=active]:text-foreground',
	},
	[TabsVariant.Side]: {
		root: 'grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16',
		list: 'flex min-w-0 flex-col gap-3',
		trigger:
			'cursor-pointer rounded-2xl border border-transparent p-5 text-left transition-all hover:bg-muted/50 data-[state=active]:border-border data-[state=active]:bg-card data-[state=active]:shadow-lg',
	},
};

interface Props {
	items: TabItem[];
	variant?: TabsVariant;
	defaultValue?: string;
	/** Controlled value; when given, `onValueChange` must be too. */
	value?: string;
	onValueChange?: (value: string) => void;
	className?: string;
}

/**
 * Driven by an items array rather than compound children, so the file holds one
 * export and a caller states its tabs as data.
 */
export const Tabs = ({ items, variant = TabsVariant.Underline, defaultValue, value, onValueChange, className }: Props) => (
	<TabsPrimitive.Root
		defaultValue={defaultValue ?? items[0]?.value}
		value={value}
		onValueChange={onValueChange}
		className={cn(variantClasses[variant].root, className)}
	>
		<TabsPrimitive.List className={variantClasses[variant].list}>
			{items.map((item) => (
				<TabsPrimitive.Trigger key={item.value} value={item.value} className={variantClasses[variant].trigger}>
					{item.label}
				</TabsPrimitive.Trigger>
			))}
		</TabsPrimitive.List>
		{items.map((item) => (
			<TabsPrimitive.Content key={item.value} value={item.value} className="min-w-0 outline-none">
				{item.content}
			</TabsPrimitive.Content>
		))}
	</TabsPrimitive.Root>
);
