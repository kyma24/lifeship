import Dexie, { Table } from "dexie";
import { DateString, TaskOverrides, PartialTask, RecurrenceException, Task } from "@/types";
import { getBaseDoInfo, getRRuleDtStart, ISOToDateStr, taskWillOccurOn, nowISO } from "@/utils/dateUtils";
import { useLiveQuery } from "dexie-react-hooks";
import { compareTasksByDate, createTaskFromDraft } from "@/utils/taskUtils";
import { supabase } from "@/lib/supabase";
import { toLocalTaskShape, toRemoteTaskShape } from "@/utils/taskUtils";
import { debouncedSync, setLastSyncedAt } from "@/utils/backend/sync";
import { getCurrentUserId } from "@/utils/backend/auth";
import { getOverrides, toLocalExceptionShape, toRemoteExceptionShape } from "@/utils/exceptionUtils";
import { nanoid } from "nanoid";
import { getDeviceId } from "@/utils/backend/device";

interface SyncStateRec {
    key: string;
    value: string;
}

class AppDatabase extends Dexie {
    tasks!: Table<Task, string>;
    exceptions!: Table<RecurrenceException, string>;
    syncState!: Table<SyncStateRec, string>;

    constructor() {
        super("AppDatabase");
        this.version(1).stores ({
            tasks: "id, parentId, doInfo.date, [parentId+deletedAt], [doInfo.date+deletedAt]",
            exceptions: "id, itemId, effectDate, occurrenceDate, [itemId+effectDate], [itemId+occurrenceDate]",
            syncState: "key"
        });
    }
}

export const db = new AppDatabase();

// local

export const createTask = async (task: PartialTask, userId: string) => {
    const id: string = nanoid();
    const validTask: Task = createTaskFromDraft(id, {...task, userId});
    await db.tasks.add({...validTask,
        createdAt: nowISO(),
        updatedAt: nowISO(),
        dirty: true
    });
    debouncedSync();
}

const updateTaskHelper = async (
    id: string, 
    modTask: PartialTask
) => {
    await db.tasks.update(id, {...modTask,
        updatedAt: nowISO(),
        dirty: true
    });
    debouncedSync();
}

export const updateTask = async (
    taskId: string, 
    taskUpdates: PartialTask, 
    effectDate?: DateString,
    occurrenceDate?: DateString
) => {
    const task = await db.tasks.get(taskId);
    if(!task) return;

    // handle exception
    if(effectDate) {
        // current exception for effectDate
        const effException = await db.exceptions
            .where("[itemId+effectDate]")
            .equals([taskId, effectDate])
            .first();

        // get overrides
        let overrides: TaskOverrides = getOverrides(task, {...effException?.overrides, ...taskUpdates});

        // edge case: same date as og task
        if(task.doInfo && taskUpdates.doInfo && (task.doInfo.date === taskUpdates.doInfo.date)) {
            overrides = {
                ...overrides,
                doInfo: {...(overrides.doInfo ?? task.doInfo), date: taskUpdates.doInfo.date}
            };
        }

        // is different from original task?
        if(Object.keys(overrides).length > 0) {
            // create effException if doesn't exist
            if(!effException) createException(effectDate, taskId, "modified", overrides);
            // update effException if exists
            else updateException(effException.id, "modified", overrides);
        }
        // is same as original task? then delete exception
        else if(effException) deleteException(effException.id);

        // [revisit edge case] if in recurrence, remove og occurrence date's task
        if(occurrenceDate && (effectDate !== occurrenceDate) && taskWillOccurOn(task, occurrenceDate)) {
            const ogOccException = await db.exceptions
                .where("[itemId+effectDate]")
                .equals([taskId, occurrenceDate])
                .first();
            
            if(!ogOccException) createException(occurrenceDate, taskId, "deleted");
            else updateException(ogOccException.id, "deleted");
        }

        // get new occurrence date
        const targetOccDate = taskUpdates.doInfo?.date ?? effectDate;

        // get exceptions with same occurrence date
        const occExceptions = await db.exceptions
            .where("[itemId+occurrenceDate]")
            .equals([taskId, targetOccDate])
            .toArray();

        // update (remove) duplicate occExceptions
        for(const occEx of occExceptions) {
            // don't remove target
            if(occEx.effectDate === effectDate) continue;
            // if part of recurrence, remove task on og date [revisit]
            updateException(occEx.id, "deleted");
        }
    } 

    // handle base task updates
    else {
        const draftItem = {...task, ...taskUpdates} as Task;
        
        // get base date, recurrence rule
        const date = task?.doInfo?.date;
        const rruleStr = draftItem.doInfo?.recurrence?.rrule;

        // with date and recurrence
        if(date && rruleStr) {
            // set recurrence dtStart to valid date
            const validDtStart = getRRuleDtStart(date, rruleStr);
            if(validDtStart) {
                updateTaskHelper(taskId, {...taskUpdates,
                    doInfo: { ...(taskUpdates.doInfo ?? getBaseDoInfo()),
                        date: validDtStart
                    }
                });
            }
            // if valid date doesn't exist, no rrule
        } 
        // normal update otherwise
        else {
            updateTaskHelper(taskId, taskUpdates);
        }
    }
}

const getDescendantIds = async (rootId: string) => {
    const descendants: string[] = [rootId];
    let curParents = [rootId];

    while(curParents.length > 0) {
        const children = await db.tasks
            .where("parentId")
            .anyOf(curParents)
            .toArray();
        
        const childIds = children.map(ch => ch.id);
        descendants.push(...childIds);
        curParents = childIds;
    }

    return descendants;
}

export const deleteTask = async (id: string) => {
    const toDeleteIds = await getDescendantIds(id);
    await db.tasks
        .where("id")
        .anyOf(toDeleteIds)
        .modify({ 
            updatedAt: nowISO(),
            deletedAt: nowISO(),
            dirty: true
        });
    await db.exceptions
        .where("itemId")
        .anyOf(toDeleteIds)
        .modify({
            updatedAt: nowISO(),
            deletedAt: nowISO(),
            dirty: true
        });
    debouncedSync();
}

const createException = async (date: DateString, taskId: string, variant: "modified" | "deleted", overrides?: TaskOverrides) => {
    const userId = await getCurrentUserId();
    if(!userId) return;

    const id: string = nanoid();
    await db.exceptions.add({
        id,
        itemId: taskId,
        effectDate: date,
        occurrenceDate: overrides?.doInfo?.date ?? date,
        overrides: overrides ?? {},

        occurrenceIndex: 0,
        variant,

        deletedAt: null,
        createdAt: nowISO(),
        updatedAt: nowISO(),
        deviceId: getDeviceId(),
        userId,
        
        dirty: true,
    });
    debouncedSync();
};

const updateException = async (
    id: string, 
    variant: "modified" | "deleted", 
    overrides?: TaskOverrides
) => {
    if(variant === "modified") {
        const exc = await db.exceptions.get(id);
        if(!exc) return;

        const addExc = {
            occurrenceDate: overrides?.doInfo?.date ?? exc.occurrenceDate,
            overrides: {...exc.overrides, ...overrides},
            updatedAt: nowISO(),
            dirty: true
        };

        await db.exceptions.update(id, addExc);
    }
    if(variant === "deleted") {
        await db.exceptions.update(id, {
            variant: "deleted",
            updatedAt: nowISO(),
            dirty: true
        });
    }
    debouncedSync();
};

const deleteException = async (id: string) => {
    await db.exceptions.update(id, {
        updatedAt: nowISO(),
        deletedAt: nowISO(),
        dirty: true
    });
}

const deleteAllExceptionsOfTask = async (taskId: string) => {
    const toDeleteIds = (await db.exceptions
        .where("itemId")
        .equals(taskId)
        .toArray())
        .map((exc) => exc.id);

    for(const id of toDeleteIds) {
        await deleteException(id);
    }
}

const toggleCheckedEx = async (taskId: string, date: DateString) => {
    const occExceptions = await db.exceptions
        .where("[itemId+occurrenceDate]")
        .equals([taskId,date])
        .toArray();
        
    const taskException = occExceptions.find((ex) => ex.variant === "modified");

    const task = await db.tasks.get(taskId);
    if(!task) throw new Error(`Task ${taskId} not found`);

    if(!taskException) {
        // create if no exception exists yet
        await createException(date, taskId, "modified", {
            checked: !task.checked,
            checkedAt: (task.checked) ? null : nowISO(),
        });
    } else {
        // modify existing exception
        const ogOverrides = taskException.overrides;
        await updateException(taskException.id, "modified", {
            ...ogOverrides,
            checked: !ogOverrides.checked,
            checkedAt: (ogOverrides.checked) ? null : nowISO(),
        });
    }
}

export const toggleChecked = async (id: string, date?: DateString) => {
    const task = await db.tasks.get(id);
    if(!task) throw new Error(`Task ${id} not found`);

    const isRecurring = task.doInfo?.recurrence?.rrule || false;

    if(isRecurring && date) toggleCheckedEx(task.id, date);
    else {
        await db.tasks.update(id, {
            checked: !task.checked,
            checkedAt: (task.checked) ? null : nowISO(),
            updatedAt: nowISO(),
            dirty: true
        } as PartialTask);
    }

    debouncedSync();
}

// queries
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

// runs on new day
export const processChecked = async (today: DateString) => {
    const checkedTasks = await db.tasks.filter(task => (task.checked || false)).toArray();
    const checkedExceptions = await db.exceptions.filter(ex => (ex.overrides?.checked || false)).toArray();

    // process checked tasks
    for(const task of checkedTasks) {
        if(!task.checked || !task.checkedAt) continue;

        // checked off future task -> don't process yet
        if((ISOToDateStr(task.checkedAt) >= today)
            || ((task.doInfo?.date ?? "") >= today))
            continue;

        // tentative; assumes no recurrence in subtasks
        if(task.parentId) continue;

        // tombstone task
        await deleteTask(task.id);

        // tombstone all exceptions connected to task
        await deleteAllExceptionsOfTask(task.id);
    }

    // process checked exceptions
    for(const exc of checkedExceptions) {
        const task = await db.tasks.get(exc.itemId);
        if(exc.deletedAt || !task) continue;
        
        const overrides = exc.overrides;
        // shouldn't happen, filtered out non-checked
        if(!overrides.checkedAt) continue;
        
        // checked off future task -> don't process yet
        if((ISOToDateStr(overrides.checkedAt) >= today)
            || ((overrides.doInfo?.date ?? exc.effectDate) >= today))
            continue;

        // tentative; assumes no recurrence in subtasks
        if(task.parentId) continue;
        
        // no recurrence: soft delete
        if(!task.doInfo?.recurrence?.rrule) {
            deleteTask(task.id);
            return;
        }

        // tombstone exception
        await deleteException(exc.id);
    }
}

// remote
export const pushChanges = async () => {
    const userId = await getCurrentUserId();

    // tasks
    const dirtyTasks = await db.tasks.filter(it => it.dirty).toArray();

    for(const task of dirtyTasks) {
        const remoteTask = { ...toRemoteTaskShape(task), user_id: userId };

        const { error } = await supabase
            .from("tasks")
            .upsert(remoteTask);
        
        if(!error) {
            await db.tasks.update(task.id, { dirty: false });
            console.log("success");
        } else {
            console.log(error);
        }
    }

    // exceptions
    const dirtyExceptions = await db.exceptions.filter(it => it.dirty).toArray();

    for(const ex of dirtyExceptions) {
        const remoteException = { ...toRemoteExceptionShape(ex), user_id: userId};

        const { error } = await supabase
            .from("exceptions")
            .upsert(remoteException);
        
        if(!error) {
            await db.exceptions.update(ex.id, { dirty: false });
            console.log("success");
        } else {
            console.log(error);
        }
    }
}

export const pullChanges = async (lastSyncedAt: string) => {
    const userId = await getCurrentUserId();

    // tasks
    const { data: remoteItems } = await supabase
        .from("tasks")
        .select("*")
        .eq("user_id", userId)
        .gt("updated_at", lastSyncedAt);
    
    for(const remote of (remoteItems ?? [])) {
        // remove dead rows
        if(remote.deleted_at) {
            await db.tasks.delete(remote.id);
            continue;
        }

        const local = await db.tasks.get(remote.id);
        // last write wins: local less recent
        if(!local || (remote.updated_at > local.updatedAt)) {
            await db.tasks.put(toLocalTaskShape(remote)!);
        }
    }

    // exceptions
    const { data: remoteExceptions } = await supabase
        .from("exceptions")
        .select("*")
        .eq("user_id", userId)
        .gt("updated_at", lastSyncedAt);

    for(const remote of (remoteExceptions ?? [])) {
        // remove dead rows
        if(remote.deleted_at) {
            await db.exceptions.delete(remote.id);
            continue;
        }

        const local = await db.exceptions.get(remote.id);
        // last write wins: local less recent
        if(!local || (remote.updated_at > local.updatedAt)) {
            await db.exceptions.put(toLocalExceptionShape(remote)!);
        }
    }
}

export const hardPull = async () => {
    const userId = await getCurrentUserId();

    // tasks
    const { data: allRemoteTasks, error: tasksError } = await supabase
        .from("tasks")
        .select("*")
        .eq("user_id", userId)
        // don't repull deleted tasks
        .is("deleted_at", null);
    
    if(tasksError) throw tasksError;

    await db.transaction("rw", db.tasks, async () => {
        await db.tasks.clear();
        await db.tasks.bulkPut(
            allRemoteTasks.map(task => toLocalTaskShape(task))
        );
    });

    // exceptions
    const { data: allRemoteExceptions, error: exceptionsError } = await supabase
        .from("exceptions")
        .select("*")
        .eq("user_id", userId)
        // don't repull deleted tasks
        .is("deleted_at", null);
    
    if(exceptionsError) throw exceptionsError;
    
    await db.transaction("rw", db.exceptions, async () => {
        await db.exceptions.clear();
        await db.exceptions.bulkPut(
            allRemoteExceptions.map(ex => toLocalExceptionShape(ex))
        );
    });

    await setLastSyncedAt(new Date().toISOString());
}