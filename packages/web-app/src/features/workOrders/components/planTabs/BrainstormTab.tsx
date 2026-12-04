import type { PlanWorkspaceView } from '@lightsout/engine/contracts';
import { Markdown } from '#src/components/markdown/Markdown/Markdown.tsx';
import { DecisionTable } from '#src/features/workOrders/components/DecisionTable.tsx';

interface Props {
	workspace: Pick<PlanWorkspaceView, 'notesText' | 'brainstormDecisions'>;
}

/** How the idea was talked through before planning: the write-up, then what was settled there. */
export const BrainstormTab = ({ workspace }: Props) => (
	<div className="flex flex-col gap-8">
		{workspace.notesText === undefined ? (
			<p className="text-muted-foreground text-sm">No brainstorm notes.</p>
		) : (
			<Markdown text={workspace.notesText} variant="article" />
		)}
		{workspace.brainstormDecisions === undefined ? null : <DecisionTable rows={workspace.brainstormDecisions.decisions} />}
	</div>
);
