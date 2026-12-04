import { getTask } from "@/services/taskService"
import { TaskEditForm } from "@/components/tasks/TaskEditForm"
import { ProtectedPage } from "@/components/ProtectedPage"

export default async function TaskEditPage({
  params,
}: {
  params: { id: string }
}) {
  const task = await getTask(params.id)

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
