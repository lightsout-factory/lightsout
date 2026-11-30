import type { EvidenceHeadline } from '@lightsout/engine/contracts';
import { formatCost } from '@lightsout/shared';
import type { EvidenceTableRow } from '#src/features/workOrders/components/EvidenceTable.tsx';
import { formatLongDuration } from '#src/utils/formatLongDuration.ts';

interface Params {
	headline: EvidenceHeadline;
}

/**
 * The time and the recorded cost, as the last rows a summary states. The time
 * is derived here rather than stored, so an unmerged plan's time counts on to
 * now instead of freezing at fetch time. An absent figure gets no row.
 */
export const buildTotalsRows = ({ headline: { startedAt, mergedAt, recordedCostUsd } }: Params): EvidenceTableRow[] => {
	const endMs = mergedAt === undefined ? Date.now() : Date.parse(mergedAt);

	return [
		...(startedAt === undefined
			? []
			: [
					{
						name: mergedAt === undefined ? 'Time since plan start' : 'Plan start to merge',
						result: formatLongDuration({ ms: Math.max(0, endMs - Date.parse(startedAt)) }),
						detail: mergedAt === undefined ? 'not merged yet' : undefined,
					},
				]),
		...(recordedCostUsd === undefined ? [] : [{ name: 'Recorded cost', result: formatCost({ usd: recordedCostUsd.value }) }]),
	];
};
