import { getTask } from "@/services/taskService"
import { TaskDetailContent } from "@/components/tasks/TaskDetailContent"
import { ProtectedPage } from "@/components/ProtectedPage"

export default async function TaskDetailPage({
  params,
}: {
  params: { id: string }
}) {
  const task = await getTask(params.id)

  if (!task) {
    return (
      <ProtectedPage>
        <div className="max-w-3xl mx-auto py-10">
          <h1 className="text-2xl font-bold">Task not found</h1>
          <p className="text-muted">The task you&rsquo;re looking for doesn&rsquo;t exist or you don&rsquo;t have access to it.</p>
        </div>
      </ProtectedPage>
    )
  }

  return <ProtectedPage><TaskDetailContent task={task} /></ProtectedPage>
}
