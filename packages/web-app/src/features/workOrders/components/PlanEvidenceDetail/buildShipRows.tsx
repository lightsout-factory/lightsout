import { type PlanEvidence, RunStatus, ShippingStepId, ShipStatus } from '@lightsout/engine/contracts';
import type { EvidenceTableRow } from '#src/features/workOrders/components/EvidenceTable.tsx';
import { buildTotalsRows } from '#src/features/workOrders/utils/buildTotalsRows.ts';

type Params = Pick<PlanEvidence, 'ship' | 'agents' | 'headline'>;

type Ship = NonNullable<PlanEvidence['ship']>;

/** A pull request is named by its number when the address ends in one, and by the words otherwise. */
const pullRequestName = ({ prUrl }: { prUrl: string }) => {
	const number = /\/pull\/(\d+)\/?$/.exec(prUrl)?.[1];

	return number === undefined ? 'Pull request' : `#${number}`;
};

/** Failing checks are named; passed checks are said only when the checks step is on record as passed. */
const checksDetail = ({ ship, result }: { ship: Ship; result: NonNullable<Ship['result']> }) => {
	if (result.failingChecks.length > 0) {
		return `failing: ${result.failingChecks.join(', ')}`;
	}

	return ship.steps.some((step) => step.id === ShippingStepId.Checks && step.status === RunStatus.Passed) ? 'CI passed' : undefined;
};

const pullRequestRow = ({ ship }: Pick<Params, 'ship'>): EvidenceTableRow[] => {
	if (ship === undefined) {
		return [];
	}

	const { result } = ship;

	if (result === undefined) {
		return [{ name: 'Pull request', result: 'Not shipped yet' }];
	}

	const outcome = result.status === ShipStatus.Shipped ? 'merged' : result.status;

	return [
		{
			name: 'Pull request',
			result:
				result.prUrl === undefined ? (
					outcome
				) : (
					<a className="underline" href={result.prUrl}>
						{pullRequestName({ prUrl: result.prUrl })} {outcome}
					</a>
				),
			detail: checksDetail({ ship, result }),
		},
	];
};

/** How it ended: the pull request, then what the whole plan took. */
export const buildShipRows = ({ ship, agents, headline }: Params): EvidenceTableRow[] => [
	...pullRequestRow({ ship }),
	...buildTotalsRows({ headline }),
	...(agents === undefined ? [] : [{ name: 'Agents used', result: agents.processes.value, detail: `up to ${agents.peakProcesses.value} at once` }]),
];
