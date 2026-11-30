import { Outlet } from '@tanstack/react-router';
import { SiteHeader } from '#src/layouts/SiteHeader.tsx';

/**
 * The `/app` frame: the site's own header, so the local browser reads as part
 * of the site. The document scrolls, as on the public site. The way between
 * the app's two places is drawn by those two pages themselves.
 */
export const AppLayout = () => (
	<div className="relative min-h-screen w-full">
		<SiteHeader />
		<main>
			<Outlet />
		</main>
	</div>
);
