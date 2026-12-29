import { createContext, useContext, useState } from "react";
import * as taskDb from "@/db";
import { DateString, PartialTask, RecurrenceException, Task } from "@/types";
import { useLiveQuery } from "dexie-react-hooks";
import { useAuth } from "./AuthContext";
import { todoComparator } from "@/utils/sorting";

interface TaskContextProps {
    error: string | null,
    rootTasks: Task[],
    rootExceptions: RecurrenceException[],
    createTask: (task: PartialTask) => void,
    editTaskAll: (id: string, modTask: PartialTask) => void,
    editTaskOne: (id: string, modTask: PartialTask, effectDate: DateString, occurrenceDate: DateString) => void,
    deleteTask: (id: string) => void,
    toggleChecked: (id: string, date?: DateString) => void,
}

const TaskContext = createContext<TaskContextProps>(null!);

export const ScheduleItemProvider = ({ children }: React.PropsWithChildren) => {
    const [error, setError] = useState<string | null>(null);

    const { userId } = useAuth();

    const rootTasks = useLiveQuery(() => (
        taskDb.getTasksToDisplay()
    ), [])?.sort(todoComparator) ?? [];

    const rootExceptions = taskDb.useExceptionsQueryAll() ?? [];

    const taskOps = {
        createTask: (task: PartialTask): void => {
            try {
                if(!userId) throw new Error("User not found");
                taskDb.createTask(task, userId);
            } catch (err) {
                if(err instanceof Error) setError(err.message);
                else setError(err as string);
            }
        },

        editTaskAll: (id: string, modTask: PartialTask): void => {
            try {
                taskDb.updateTask(id, modTask);
            } catch (err) {
                if(err instanceof Error) setError(err.message);
                else setError(err as string);
            }
        },

        editTaskOne: (id: string, taskUpdates: PartialTask, effectDate: DateString, occurrenceDate: DateString): void => {
            try {
                taskDb.updateTask(id, taskUpdates, effectDate, occurrenceDate);
            } catch (err) {
                if(err instanceof Error) setError(err.message);
                else setError(err as string);
            }
        },

        toggleChecked: (id: string, date?: DateString): void => {
            try {
                taskDb.toggleChecked(id, date);
            } catch (err) {
                if(err instanceof Error) setError(err.message);
                else setError(err as string);
            }
        },

        deleteTask: (id: string): void => {
            try {
                taskDb.deleteTask(id);
            } catch (err) {
                if(err instanceof Error) setError(err.message);
                else setError(err as string);
            }
        },
    }

    return (
        <TaskContext.Provider value={{error, rootTasks, rootExceptions, ...taskOps}}>
            {children}
        </TaskContext.Provider>
    );
}

export const useTasks = () => {
    const context = useContext(TaskContext);
    return context;
}