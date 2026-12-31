import { db } from ".";

import { DateString, RecurrenceException, Task } from "@/types";
import { compareTasksByDate } from "@/utils/taskUtils";
import { useLiveQuery } from "dexie-react-hooks";

export const useTasksQueryAll = (): Task[] =>
    useLiveQuery(async () => {
        const tasks = await db.tasks.toArray();
        return tasks.sort(compareTasksByDate);
    }, []) ?? [];

export const useExceptionsQueryAll = (): RecurrenceException[] => 
    useLiveQuery(async () => {
        const exceptions = await db.exceptions.toArray();
        return exceptions;
    }, []) ?? [];

export const getTaskById = async (id: string): Promise<Task | undefined> => {
    try {
        const rawBaseTask = db.tasks.get(id);
        return rawBaseTask;
    } catch (err) {
        throw new Error(`Failed to fetch task: ${err}`);
    }
}

export const getTasksByDay = async (today: DateString): Promise<Task[]> => {
    try {
        const rawBaseTasks= await db.tasks
            .where("[doInfo.date+deletedAt]")
            .equals([today,""])
            .toArray();
        return rawBaseTasks;
    } catch (err) {
        throw new Error(`Failed to fetch tasks: ${err}`);
    }
};

// NOT IN USE
export const getTasksBeforeDate = async (endDate: DateString): Promise<Task[]> => {
    try {
        const rawBaseTasks= await db.tasks
            .where("doInfo.date")
            .belowOrEqual(endDate)
            .toArray();
        // go thru exceptions w/ final doDate before endDate, collect
        return rawBaseTasks;
    } catch (err) {
        throw new Error(`Failed to fetch tasks: ${err}`);
    }
}

// NOT IN USE
export const getTasksByDateRange = async (startDate: DateString, endDate: DateString): Promise<Task[]> => {
    try {
        return await db.tasks
            .where("doInfo.date")
            .between(startDate, endDate)
            .sortBy("doInfo.date");
    } catch (err) {
        throw new Error(`Failed to fetch tasks: ${err}`);
    }
};

export const getTasksByParentId = async (parentId: string): Promise<Task[]> => {
    try {
        const rawBaseTasks = await db.tasks
            .where("[parentId+deletedAt]")
            .equals([parentId,""])
            .toArray();
        return rawBaseTasks;
    } catch (err) {
        throw new Error(`Failed to fetch tasks: ${err}`);
    }
};

export const getTasksToDisplay = async (): Promise<Task[]> => {
    try {
        const rawBaseTasks = await db.tasks  
            .where("[parentId+deletedAt]")
            .equals(["",""])
            .toArray();
        return rawBaseTasks;
    } catch (err) {
        throw new Error(`Failed to fetch tasks: ${err}`);
    }
}

export const getSubtaskCheckedCount = (parentId: string) => (
    db.tasks
    .where("[parentId+deletedAt]")
    .equals([parentId,""])
    .and(task => task.checked)
    .count()
);

export const getExceptionOccurOn = async (itemId: string, occDate: DateString) => {
    try {
        return await db.exceptions
            .where("[itemId+occurrenceDate]")
            .equals([itemId,occDate])
            .and(exc => exc.variant === "modified")
            .first();
    } catch (err) {
        throw new Error(`Failed to fetch exception: ${err}`);
    }
}
