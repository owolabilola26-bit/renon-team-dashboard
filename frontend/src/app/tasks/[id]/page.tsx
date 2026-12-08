"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ProtectedPage } from "@/components/ProtectedPage";
import { TaskDetailContent } from "@/components/tasks/TaskDetailContent";
import { FullScreenMessage, LoadingScreen } from "@/components/common/FullScreenMessage";
import { getTask } from "@/services/taskService";
import type { TaskWithDetails } from "@/services/taskService";

export default function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [task, setTask] = useState<TaskWithDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTask = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const t = await getTask(id);
      setTask(t);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load task.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTask();
  }, [loadTask]);

  if (loading) return <LoadingScreen />;
  if (error) return <FullScreenMessage title="Task not found">{error}</FullScreenMessage>;
  if (!task) return <FullScreenMessage title="Task not found">The task you&rsquo;re looking for doesn&rsquo;t exist or you don&rsquo;t have access to it.</FullScreenMessage>;

  return <ProtectedPage><TaskDetailContent task={task} /></ProtectedPage>;
}
