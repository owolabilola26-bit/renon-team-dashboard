export function canEditSubtasks(isAdmin: boolean, taskOwnerId: string, actorId: string): boolean;
export function canManageGoals(isAdmin: boolean): boolean;
export function ownerChangedRestrictedTaskFields(isAdmin: boolean, values: Record<string, unknown>): boolean;
