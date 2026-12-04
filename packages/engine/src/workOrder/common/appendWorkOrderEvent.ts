import type { WorkOrderEventKind } from '#src/contracts/workOrder/WorkOrderEventKind.ts';
import type { WorkOrderState } from '#src/contracts/workOrder/WorkOrderState.ts';

interface Params {
	record: WorkOrderState;
	kind: WorkOrderEventKind;
	detail: string;
	/** The plans the event concerns; none for an event about the work order as a whole. */
	planIds?: string[];
	/** ISO timestamp. */
	at: string;
}

/** The only writer of a ticket's history, so the append-only rule holds by construction. */
export const appendWorkOrderEvent = ({ record, kind, detail, planIds = [], at }: Params): WorkOrderState => ({
	...record,
	history: [...record.history, { at, kind, detail, ...(planIds.length === 0 ? {} : { planIds }) }],
});
