#!/usr/bin/env python3
"""Run the proposed D1 migration against an in-memory SQLite database."""
import pathlib
import sqlite3
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


class ProgressMigrationTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.executescript((ROOT / "drizzle/0000_init.sql").read_text())
        self.db.executemany(
            "INSERT INTO profiles (id, full_name, display_name, email, is_admin, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, 'now', 'now')",
            [("admin", "Admin User", "Admin", "admin@example.test", 1), ("owner", "Task Owner", "Owner", "owner@example.test", 0), ("partner", "Follow Up", "Partner", "partner@example.test", 0)],
        )
        self.db.execute("INSERT INTO monthly_goals (id, title, expected_outcome, month, status, created_at, updated_at) VALUES ('goal', 'Goal', 'Outcome', '2026-12-01', 'active', 'now', 'now')")
        self.db.execute("INSERT INTO tasks (id, title, expected_deliverable, owner_id, goal_id, due_date, status, progress_percent, created_at, updated_at) VALUES ('task', 'Task', 'Deliverable', 'owner', 'goal', '2026-12-31', 'todo', 0, 'now', 'now')")
        self.db.executescript((ROOT / "drizzle/0001_task_start_date.sql").read_text() + (ROOT / "drizzle/0002_subtask_progress.sql").read_text())

    def tearDown(self):
        self.db.close()

    def add_subtask(self, subtask_id, status="todo"):
        self.db.execute(
            "INSERT INTO subtasks (id, task_id, title, status, created_by, created_at, updated_at) VALUES (?, 'task', ?, ?, 'owner', 'now', 'now')",
            (subtask_id, subtask_id, status),
        )

    def test_start_date_is_set_in_lagos_day_only_when_empty(self):
        self.db.execute("UPDATE tasks SET status = 'in_progress' WHERE id = 'task'")
        actual = self.db.execute("SELECT start_date FROM tasks WHERE id = 'task'").fetchone()[0]
        expected = self.db.execute("SELECT date('now', '+1 hour')").fetchone()[0]
        self.assertEqual(actual, expected)
        self.db.execute("UPDATE tasks SET status = 'todo', start_date = '2026-01-02' WHERE id = 'task'")
        self.db.execute("UPDATE tasks SET status = 'in_progress' WHERE id = 'task'")
        self.assertEqual(self.db.execute("SELECT start_date FROM tasks WHERE id = 'task'").fetchone()[0], "2026-01-02")

    def test_multiple_subtasks_recalculate_progress_after_insert_status_change_and_delete(self):
        self.add_subtask("first")
        self.assertEqual(self.db.execute("SELECT progress_percent FROM tasks WHERE id = 'task'").fetchone()[0], 0)
        self.db.execute("UPDATE subtasks SET status = 'done' WHERE id = 'first'")
        self.assertEqual(self.db.execute("SELECT progress_percent FROM tasks WHERE id = 'task'").fetchone()[0], 100)
        self.add_subtask("second")
        self.assertEqual(self.db.execute("SELECT progress_percent FROM tasks WHERE id = 'task'").fetchone()[0], 50)
        self.db.execute("DELETE FROM subtasks WHERE id = 'second'")
        self.assertEqual(self.db.execute("SELECT progress_percent FROM tasks WHERE id = 'task'").fetchone()[0], 100)

    def test_manual_progress_is_rejected_while_subtasks_exist(self):
        self.add_subtask("first")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "calculated from its subtasks"):
            self.db.execute("UPDATE tasks SET progress_percent = 75 WHERE id = 'task'")

    def test_task_cannot_exceed_fifty_subtasks(self):
        for index in range(50):
            self.add_subtask(f"subtask-{index}")
        with self.assertRaisesRegex(sqlite3.IntegrityError, "50 subtasks"):
            self.add_subtask("subtask-51")


if __name__ == "__main__":
    unittest.main(verbosity=2)
