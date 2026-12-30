import TaskList from '@/components/tasks/TaskList';
import { useState } from 'react';
import { PartialTask } from '@/types';
import { ViewCreateTaskBlock } from '@/components/tasks/CreateTaskBlock';
import useTaskActions from '@/hooks/tasks/useTaskActions';
import useAllTasks from '@/hooks/tasks/useAllTasks';

const TodoView = () => {
  const [isCreating, setIsCreating] = useState<boolean>(false);

  const rootTasks = useAllTasks();

  const { createTask, toggleChecked } = useTaskActions();

  const handleCreateTask = (draftTask: PartialTask) => {
    createTask(draftTask);
  }

  return (
    <div className="flex flex-col justify-center items-center">
      <div className="sticky top-0 z-50 flex flex-row w-full justify-center align-center">
        <div className="flex flex-col font-dongle">
          <h2>Todo</h2>
          <div className="font-dongle font-bold text-2xl">things to do</div>
        </div>
      </div>
      <div className="flex flex-col w-full max-w-3xl overflow-y-auto p-3 gap-3">
        <TaskList
            tasks={rootTasks}
            onCompleteTask={toggleChecked} 
            withDate={true}
          />
        <ViewCreateTaskBlock 
          isCreating={isCreating}
          onToggleCreating={() => setIsCreating(!isCreating)}
          onCreateTask={handleCreateTask}
          isSmall={true}
        />
        </div>
    </div>
  )
}

export default TodoView