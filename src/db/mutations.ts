import { debouncedSync } from "@/utils/backend/sync";
import { db } from ".";

import { DateString, PartialTask, Task, TaskOverrides } from "@/types";
import { getBaseDoInfo, getRRuleDtStart, nowISO, taskWillOccurOn } from "@/utils/dateUtils";
import { createTaskFromDraft } from "@/utils/taskUtils";
import { nanoid } from "nanoid";
import { getOverrides } from "@/utils/exceptionUtils";
import { getCurrentUserId } from "@/utils/backend/auth";
import { getDeviceId } from "@/utils/backend/device";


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

export const createException = async (date: DateString, taskId: string, variant: "modified" | "deleted", overrides?: TaskOverrides) => {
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

export const updateException = async (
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

export const deleteException = async (id: string) => {
    await db.exceptions.update(id, {
        updatedAt: nowISO(),
        deletedAt: nowISO(),
        dirty: true
    });
}

export const deleteAllExceptionsOfTask = async (taskId: string) => {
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