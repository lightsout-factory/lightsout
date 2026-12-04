import { PlanProgress } from '@lightsout/engine/contracts';

/** How each stage of a plan reads wherever a page states it. */
export const planProgressLabels: Record<PlanProgress, string> = {
	[PlanProgress.Planning]: 'Planning',
	[PlanProgress.Ready]: 'Ready',
	[PlanProgress.Implementing]: 'Implementing',
	[PlanProgress.Implemented]: 'Implemented',
	[PlanProgress.Failed]: 'Failed',
};
