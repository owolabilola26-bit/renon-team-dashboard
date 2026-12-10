import { test } from "node:test";
import assert from "node:assert/strict";
import { canEditSubtasks, ownerChangedRestrictedTaskFields } from "../src/lib/taskPermissions.mjs";

test("only the task owner and administrator can edit subtasks", () => {
  assert.equal(canEditSubtasks(false, "owner-id", "owner-id"), true);
  assert.equal(canEditSubtasks(true, "owner-id", "admin-id"), true);
  assert.equal(canEditSubtasks(false, "owner-id", "partner-id"), false);
});

test("task owners cannot change dates, priority, goal, or owner through task editing", () => {
  for (const field of ["ownerId", "goalId", "dueDate", "startDate", "priority"]) {
    assert.equal(ownerChangedRestrictedTaskFields(false, { [field]: "new-value" }), true, field);
    assert.equal(ownerChangedRestrictedTaskFields(true, { [field]: "new-value" }), false, field);
  }
  assert.equal(ownerChangedRestrictedTaskFields(false, { title: "Updated title" }), false);
});
