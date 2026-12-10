-- RENON dashboard: subtask-driven task progress and a 50-subtask limit.
-- Proposed for production D1; review and approval are required before application.
CREATE TRIGGER subtasks_limit_50_before_insert
BEFORE INSERT ON subtasks
WHEN (SELECT count(*) FROM subtasks WHERE task_id = NEW.task_id) >= 50
BEGIN
  SELECT RAISE(ABORT, 'This task already has 50 subtasks, the maximum allowed.');
END;
--> statement-breakpoint
CREATE TRIGGER tasks_progress_guard_with_subtasks
BEFORE UPDATE OF progress_percent ON tasks
WHEN EXISTS (SELECT 1 FROM subtasks WHERE task_id = NEW.id)
 AND NEW.progress_percent <> (
   SELECT CAST(round(100.0 * sum(CASE WHEN status = 'done' THEN 1 ELSE 0 END) / count(*)) AS INTEGER)
     FROM subtasks WHERE task_id = NEW.id
 )
BEGIN
  SELECT RAISE(ABORT, 'Task progress is calculated from its subtasks.');
END;
--> statement-breakpoint
CREATE TRIGGER subtasks_progress_after_insert
AFTER INSERT ON subtasks
BEGIN
  UPDATE tasks
     SET progress_percent = (SELECT CAST(round(100.0 * sum(CASE WHEN status = 'done' THEN 1 ELSE 0 END) / count(*)) AS INTEGER) FROM subtasks WHERE task_id = NEW.task_id),
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
   WHERE id = NEW.task_id
     AND progress_percent <> (SELECT CAST(round(100.0 * sum(CASE WHEN status = 'done' THEN 1 ELSE 0 END) / count(*)) AS INTEGER) FROM subtasks WHERE task_id = NEW.task_id);
END;
--> statement-breakpoint
CREATE TRIGGER subtasks_progress_after_status_update
AFTER UPDATE OF status ON subtasks
WHEN OLD.status <> NEW.status
BEGIN
  UPDATE tasks
     SET progress_percent = (SELECT CAST(round(100.0 * sum(CASE WHEN status = 'done' THEN 1 ELSE 0 END) / count(*)) AS INTEGER) FROM subtasks WHERE task_id = NEW.task_id),
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
   WHERE id = NEW.task_id
     AND progress_percent <> (SELECT CAST(round(100.0 * sum(CASE WHEN status = 'done' THEN 1 ELSE 0 END) / count(*)) AS INTEGER) FROM subtasks WHERE task_id = NEW.task_id);
END;
--> statement-breakpoint
CREATE TRIGGER subtasks_progress_after_delete
AFTER DELETE ON subtasks
BEGIN
  UPDATE tasks
     SET progress_percent = COALESCE((SELECT CAST(round(100.0 * sum(CASE WHEN status = 'done' THEN 1 ELSE 0 END) / count(*)) AS INTEGER) FROM subtasks WHERE task_id = OLD.task_id), 0),
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
   WHERE id = OLD.task_id
     AND progress_percent <> COALESCE((SELECT CAST(round(100.0 * sum(CASE WHEN status = 'done' THEN 1 ELSE 0 END) / count(*)) AS INTEGER) FROM subtasks WHERE task_id = OLD.task_id), 0);
END;
