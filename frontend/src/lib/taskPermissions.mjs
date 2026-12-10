const ownerRestrictedFields = ["ownerId", "goalId", "dueDate", "startDate", "priority"];

export function canEditSubtasks(isAdmin, taskOwnerId, actorId) {
  return isAdmin || taskOwnerId === actorId;
}

export function canManageGoals(isAdmin) {
  return isAdmin;
}

export function ownerChangedRestrictedTaskFields(isAdmin, values) {
  return !isAdmin && ownerRestrictedFields.some((field) => Object.hasOwn(values, field));
}
