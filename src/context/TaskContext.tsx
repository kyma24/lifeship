import { createContext, useContext, useState } from "react";
import { createTaskAPI, deleteTaskAPI, getTaskByIdAPI, getTasksToDisplayAPI, getTasksByDateRangeAPI, getTasksByDayAPI, toggleCheckedAPI, updateTask, useExceptionsQueryAll } from "@/db";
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
    getTaskById: (id: string) => Promise<Task | undefined>,
    getTasksByDay: (day: DateString) => Promise<Task[]>,
    getTasksByDateRange: (startDate: DateString, endDate: DateString) => Promise<Task[]>,
}

const TaskContext = createContext<TaskContextProps>(null!);

export const ScheduleItemProvider = ({ children }: React.PropsWithChildren) => {
    const [error, setError] = useState<string | null>(null);

    const { userId } = useAuth();

    const rootTasks = useLiveQuery(() => (
        getTasksToDisplayAPI()
    ), [])?.sort(todoComparator) ?? [];

    const rootExceptions = useExceptionsQueryAll() ?? [];

    const tasksAPI = {
        createTask: (task: PartialTask): void => {
            try {
                if(!userId) throw new Error("User not found");
                createTaskAPI(task, userId);
            } catch (err) {
                if(err instanceof Error) setError(err.message);
                else setError(err as string);
            }
        },

        editTaskAll: (id: string, modTask: PartialTask): void => {
            try {
                updateTask(id, modTask);
            } catch (err) {
                if(err instanceof Error) setError(err.message);
                else setError(err as string);
            }
        },

        editTaskOne: (id: string, taskUpdates: PartialTask, effectDate: DateString, occurrenceDate: DateString): void => {
            try {
                updateTask(id, taskUpdates, effectDate, occurrenceDate);
            } catch (err) {
                if(err instanceof Error) setError(err.message);
                else setError(err as string);
            }
        },

        toggleChecked: (id: string, date?: DateString): void => {
            try {
                toggleCheckedAPI(id, date);
            } catch (err) {
                if(err instanceof Error) setError(err.message);
                else setError(err as string);
            }
        },

        deleteTask: (id: string): void => {
            try {
                deleteTaskAPI(id);
            } catch (err) {
                if(err instanceof Error) setError(err.message);
                else setError(err as string);
            }
        },

        getTaskById: (id: string) => getTaskByIdAPI(id),

        getTasksByDay: (day: DateString): Promise<Task[]> => getTasksByDayAPI(day),

        getTasksByDateRange: (startDate: DateString, endDate: DateString): Promise<Task[]> => getTasksByDateRangeAPI(startDate, endDate),
    }

    return (
        <TaskContext.Provider value={{error, rootTasks, rootExceptions, ...tasksAPI}}>
            {children}
        </TaskContext.Provider>
    );
}

export const useTasks = () => {
    const context = useContext(TaskContext);
    return context;
}