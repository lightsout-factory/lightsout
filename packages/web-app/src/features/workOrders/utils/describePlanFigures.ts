import type { PlanEvidence } from '@lightsout/engine/contracts';
import { formatCost } from '@lightsout/shared';

interface Params {
	evidence: PlanEvidence;
}

export interface PlanFigure {
	label: string;
	value: string;
}

/** A plan's own headline figures, for its card: the grade it ended on and its recorded cost. A figure never recorded is left out. */
export const describePlanFigures = ({ evidence: { plan, headline } }: Params): PlanFigure[] => {
	const grade = plan?.gradePasses.at(-1)?.grade;

	return [
		...(grade === undefined ? [] : [{ label: 'Grade', value: grade }]),
		...(headline.recordedCostUsd === undefined ? [] : [{ label: 'Cost', value: formatCost({ usd: headline.recordedCostUsd.value }) }]),
	];
};
