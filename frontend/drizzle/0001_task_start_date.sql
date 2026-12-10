-- RENON dashboard: set task start dates in Africa/Lagos when a To Do task starts.
-- Proposed for production D1; review and approval are required before application.
CREATE TRIGGER tasks_set_start_date_after_status
AFTER UPDATE OF status ON tasks
WHEN OLD.status = 'todo' AND NEW.status = 'in_progress' AND NEW.start_date IS NULL
BEGIN
  UPDATE tasks
     SET start_date = date('now', '+1 hour')
   WHERE id = NEW.id AND start_date IS NULL;
END;
