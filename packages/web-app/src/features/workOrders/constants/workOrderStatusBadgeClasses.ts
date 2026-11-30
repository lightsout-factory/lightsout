import { WorkOrderStatus } from '@lightsout/engine/contracts';

const neutral = 'border-border bg-muted text-drop-navy';

/** The colour of a work order's status badge: green once it shipped, red while it is blocked, and neutral for every status still under way. */
export const workOrderStatusBadgeClasses: Record<WorkOrderStatus, string> = {
	[WorkOrderStatus.Planning]: neutral,
	[WorkOrderStatus.Building]: neutral,
	[WorkOrderStatus.ReadyToShip]: neutral,
	[WorkOrderStatus.Shipping]: neutral,
	[WorkOrderStatus.Shipped]: 'border-status-passed-border bg-status-passed-light text-status-passed-foreground',
	[WorkOrderStatus.Blocked]: 'border-status-failed-border bg-status-failed-light text-status-failed-foreground',
};
