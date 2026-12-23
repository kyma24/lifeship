import { DateString, ISOString, TaskOverrides, PartialTask, RecurrenceException, RemoteException, Task } from "@/types";
import { Json } from "@/types/database.types";
import { RRule, rrulestr } from "rrule";
import { getBaseDoInfo, getEndOfDay, getRRuleDtStart, getStartOfDay, toDateStr, toNativeDate } from "./dateUtils";
import { nanoid } from "nanoid";
import { isEqual } from "lodash";

export const getOverrides = (
    task: Task,
    taskUpdates: PartialTask
): Record<string, unknown> => {
    const overrides: Record<string, unknown> = {};

    // get changed properties
    for(const prop of Object.keys(taskUpdates)) {
        // adjust later? diff equality depending on individual props
        if(isEqual(
            taskUpdates[prop as keyof PartialTask],
            task[prop as keyof Task]
        )) continue;

        overrides[prop as keyof TaskOverrides]=(taskUpdates as Record<string, unknown>)[prop];
    }

    return overrides;
}

export const mergeTaskWithException = (
    task: Task,
    exception: RecurrenceException
): Task | null => {
    // if modified
    if(exception.variant === "modified")
        return {
            ...task, 
            ...exception.overrides, 
            doInfo: (task.doInfo)
                ? {...task.doInfo, date: exception.occurrenceDate }
                : {...getBaseDoInfo(), date: exception.occurrenceDate },
            exceptionId: exception.id,
        };
    
    // if deleted
    return null;
};

export const mergeTasksWithExceptions = (
    tasks: Task[], 
    exceptions: RecurrenceException[], 
    startDate: DateString, 
    endDate: DateString,
    today: DateString
) => {
    const exceptionsToApply = exceptions
        .filter((exc) => {
            // don't include deleted
            if(exc.deletedAt) return false;
            const newDate = exc.overrides?.doInfo?.date ?? null;
            // tasks w/ new date within range
            const newDateInRange = newDate && (newDate>=startDate) && (newDate<=endDate);
            // OR w/o new date, but effect/occ date within range
            const effDateInRange = (exc.effectDate>=startDate) && (exc.effectDate<=endDate);
            const occDateInRange = (exc.occurrenceDate>=startDate) && (exc.occurrenceDate<=endDate);

            return newDateInRange || effDateInRange || occDateInRange;
        });

    // map exceptions; key: base taskId
    const exceptionsByTaskId: Record<string,RecurrenceException[]> = {};
    for(const exc of exceptionsToApply) {
        const excId=exc.itemId;
        if(exceptionsByTaskId[excId]) exceptionsByTaskId[excId].push(exc);
        else exceptionsByTaskId[excId]=[exc];
    }
    
    const displayTasks: Task[] = [];
    const countTaskOnDate = new Map<DateString,number>();

    // go through all tasks:
    for(const task of tasks) {
        const curDate = task.doInfo?.date;
        if(!curDate || task.deletedAt) continue;

        // deal with no recurrence
        if(!task.doInfo?.recurrence?.rrule) {
            // (theoretically don't need this) has exception in range?
            const exc = exceptionsByTaskId[task.id] ?? [];
            if(exc.length>0) {
                const overrides = exc[0]?.overrides ?? {};
                displayTasks.push({...task, ...overrides, exceptionId: ""});
            }
            // account for overdue
            else if((startDate === today) && (curDate < today)) {
                displayTasks.push({...task, exceptionId: ""});
            }
            // account for normal task within range
            else if ((curDate >= startDate) && (curDate <= endDate)) {
                displayTasks.push({...task, exceptionId: ""});
            }
            continue;
        }

        // with recurrence
        if(exceptionsByTaskId[task.id]) {
            countTaskOnDate.clear();

            // go thru all exceptions with taskId=task.id 
            // (should only be one modified, others are deleted):
            for(const exc of exceptionsByTaskId[task.id] ?? []) {
                // omit if exc is a deletion
                if(exc.variant === "deleted") {
                    countTaskOnDate.set(exc.effectDate, -1);
                    continue;
                }

                const newDate = exc.overrides?.doInfo?.date;

                // if modifying without date
                if(!newDate) {
                    const newTask: Task = {
                        ...task, 
                        ...exc.overrides, 
                        doInfo: {...task.doInfo, date: exc.effectDate},
                        exceptionId: exc.id
                    };
                    displayTasks.push(newTask);

                    const curCount = countTaskOnDate.get(exc.effectDate) ?? 0;
                    countTaskOnDate.set(exc.effectDate,(curCount<=0)?(-1):(1));
                    continue;
                }

                // if newDate not in range or alrdy taken: don't include
                if(((countTaskOnDate.get(newDate) ?? 0) > 0) || (newDate<startDate) || (newDate>endDate)) {
                    // omit og date
                    countTaskOnDate.set(exc.effectDate, -1);
                }
                // if in range: merge overrides with taskId, exceptionId=exception.id
                else {
                    const newTask: Task = {...task, ...exc.overrides, exceptionId: exc.id};
                    displayTasks.push(newTask);

                    // mark exception.effectDate & newDate as "visited" (-1: removed, 0: untouched, 1: replaced)
                    const curCount = countTaskOnDate.get(exc.effectDate) ?? 0;
                    countTaskOnDate.set(exc.effectDate,(curCount<=0)?(-1):(1));
                    countTaskOnDate.set(newDate,1);
                }
            }
        }
        
        // guard against invalid date with recurrence
        const validDtStart = getRRuleDtStart(task.doInfo.date, task.doInfo.recurrence.rrule);
        const nativeDtStart = (validDtStart) ? toNativeDate(validDtStart) : null;
        const rruleObj = rrulestr(task.doInfo.recurrence.rrule, {
            dtstart: nativeDtStart,
        }) as RRule;
        
        // occDates -> all dates that task occurs on in range
        const occDates: DateString[] = rruleObj
            .between(
                getStartOfDay(toNativeDate(startDate)), 
                getEndOfDay(toNativeDate(endDate)),
                true
            )
            .map((date) => toDateStr(date));

        // for each non-"visited" in occDates: add base task to return, no exceptions found
        for(const date of occDates) {
            if((countTaskOnDate.get(date) === 0) || (!countTaskOnDate.has(date))) {
                displayTasks.push({...task, 
                    doInfo: {...task.doInfo, date},
                    exceptionId: nanoid() // FIX: MAKE SECURE LATER? (nanoid)
                });
            }
        }
    }

    return displayTasks;
}

// dealing w/ remote exceptions
const serializeOverrides = (overrides: TaskOverrides | null): Json => {
    return overrides as Json;
}

const deserializeOverrides = (json: Json | null): TaskOverrides => {
    if(!json || typeof json !== "object" || Array.isArray(json)) return {};
    const overrides: Record<string,unknown> = {};
    for(const key of Object.keys(json)) {
        overrides[key as keyof TaskOverrides] = (json as Record<string,unknown>)[key];
    }
    return overrides;
}

export const toRemoteExceptionShape = (ex: RecurrenceException): RemoteException => {
    return {
        id: ex.id,
        item_id: ex.itemId,
        effect_date: ex.effectDate,
        occurrence_date: ex.occurrenceDate,
        occurrence_index: ex.occurrenceIndex,
        variant: ex.variant,
        overrides: serializeOverrides(ex.overrides),

        deleted_at: ex.deletedAt ?? null,
        updated_at: ex.updatedAt,
        created_at: ex.createdAt,
        device_id: ex.deviceId,
        user_id: ex.userId
    };
}

export const toLocalExceptionShape = (remoteEx: RemoteException): RecurrenceException => {
    return {
        id: remoteEx.id,
        itemId: remoteEx.item_id,
        // CHECK VALIDITY?
        effectDate: remoteEx.effect_date as DateString,
        occurrenceDate: remoteEx.occurrence_date as DateString,
        occurrenceIndex: remoteEx.occurrence_index ?? 0,
        variant: (remoteEx.variant === "deleted") ? "deleted" : "modified",
        overrides: deserializeOverrides(remoteEx.overrides),

        deletedAt: remoteEx.deleted_at as ISOString ?? null,
        updatedAt: remoteEx.updated_at as ISOString,
        createdAt: remoteEx.created_at as ISOString,
        deviceId: remoteEx.device_id,
        userId: remoteEx.user_id,

        dirty: false
    };
}