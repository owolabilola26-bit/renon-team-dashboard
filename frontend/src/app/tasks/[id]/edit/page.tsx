"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { getTask } from "@/services/taskService"
import type { TaskWithDetails } from "@/services/taskService"
import { TaskEditForm } from "@/components/tasks/TaskEditForm"
import { ProtectedPage } from "@/components/ProtectedPage"
import { FullScreenMessage, LoadingScreen } from "@/components/common/FullScreenMessage"

export default function TaskEditPage() {
  const { id } = useParams<{ id: string }>()
  const [task, setTask] = useState<TaskWithDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    getTask(id)
      .then((result) => {
        if (active) setTask(result)
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load task.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [id])

  if (loading) return <LoadingScreen />
  if (error) return <FullScreenMessage title="Unable to load task">{error}</FullScreenMessage>

  if (!task) {
    return (
      <ProtectedPage requireAdmin>
        <div className="max-w-3xl mx-auto py-10">
          <h1 className="text-2xl font-bold">Task not found</h1>
          <p className="text-muted">The task you&rsquo;re looking for doesn&rsquo;t exist or you don&rsquo;t have access to it.</p>
        </div>
      </ProtectedPage>
    )
  }

  return <ProtectedPage requireAdmin><TaskEditForm task={task} /></ProtectedPage>
}
