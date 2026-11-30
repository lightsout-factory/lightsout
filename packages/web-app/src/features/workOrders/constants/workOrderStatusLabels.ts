import { WorkOrderStatus } from '@lightsout/engine/contracts';

/** How each work order status reads wherever a page states it. */
export const workOrderStatusLabels: Record<WorkOrderStatus, string> = {
	[WorkOrderStatus.Planning]: 'Planning',
	[WorkOrderStatus.Building]: 'Building',
	[WorkOrderStatus.ReadyToShip]: 'Ready to ship',
	[WorkOrderStatus.Shipping]: 'Shipping',
	[WorkOrderStatus.Shipped]: 'Shipped',
	[WorkOrderStatus.Blocked]: 'Blocked',
};
