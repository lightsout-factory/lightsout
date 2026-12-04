import type { PlanEvidence } from '@lightsout/engine/contracts';
import type { Figure } from '#src/features/workOrders/components/FigureList.tsx';

interface Params {
	evidence: Pick<PlanEvidence, 'tests' | 'checks' | 'cleanup' | 'lines'>;
}

/** The few figures worth a glance before the build's steps: the tests written first, how the test count moved, the checks run and the failures fixed, the standards findings left, and the lines changed. A figure never recorded is left out. */
export const describeBuildHighlights = ({ evidence: { tests, checks, cleanup, lines } }: Params): Figure[] => [
	...(tests?.acceptanceTests === undefined ? [] : [{ label: 'Tests written first', value: String(tests.acceptanceTests.value) }]),
	...(tests?.testCount === undefined ? [] : [{ label: 'Tests before and after', value: `${tests.testCount.before.value} → ${tests.testCount.after.value}` }]),
	...(checks === undefined ? [] : [{ label: 'Check runs', value: String(checks.gateRuns.value) }]),
	...(checks === undefined || checks.failed.value === 0 ? [] : [{ label: 'Failed checks fixed', value: `${checks.fixed.value} of ${checks.failed.value}` }]),
	...(cleanup?.standards === undefined ? [] : [{ label: 'Standards findings remaining', value: String(cleanup.standards.remaining.length) }]),
	...(lines === undefined ? [] : [{ label: 'Lines changed', value: `+${lines.added.value} / −${lines.removed.value}` }]),
];
