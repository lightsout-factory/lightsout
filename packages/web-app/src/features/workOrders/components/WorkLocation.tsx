import type { WorkOrderSummary } from '@lightsout/engine/contracts';
import { GitPullRequest } from 'lucide-react';
import { pullRequestName } from '#src/features/workOrders/utils/pullRequestName.ts';

type Props = Pick<WorkOrderSummary, 'branch' | 'prUrl'>;

/** Where the work lives: its pull request once it has one, and its branch until then. */
export const WorkLocation = ({ branch, prUrl }: Props) =>
	prUrl === undefined ? (
		<span className="break-all font-mono">{branch}</span>
	) : (
		<a href={prUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-brand-to hover:underline hover:underline-offset-4">
			<GitPullRequest aria-hidden="true" className="size-4" />
			{pullRequestName({ prUrl })}
		</a>
	);
