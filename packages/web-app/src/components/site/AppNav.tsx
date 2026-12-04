import { Link } from '@tanstack/react-router';

const linkClasses =
	'border-transparent border-b-2 pb-1 font-medium text-muted-foreground-strong transition-colors hover:text-foreground data-[status=active]:border-primary data-[status=active]:text-foreground';

/**
 * The way between the app's two places, drawn only on those two pages. A page
 * beneath one of them has its breadcrumb trail instead, so the two never stand
 * one above the other.
 */
export const AppNav = () => (
	<nav aria-label="Your repo" className="flex items-center gap-6 text-sm">
		<Link to="/app" activeOptions={{ exact: true }} className={linkClasses}>
			Work orders
		</Link>
		<Link to="/app/queue" className={linkClasses}>
			Queue
		</Link>
	</nav>
);
