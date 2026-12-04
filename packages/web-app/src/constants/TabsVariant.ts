export const TabsVariant = { Underline: 'underline', Side: 'side', Pill: 'pill' } as const;

export type TabsVariant = (typeof TabsVariant)[keyof typeof TabsVariant];
