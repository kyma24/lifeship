import { ISOToDateStr } from "@/utils/dateUtils";
import { db } from ".";

import { DateString } from "@/types";
import { deleteAllExceptionsOfTask, deleteException, deleteTask } from "./mutations";
import { getCurrentUserId } from "@/utils/backend/auth";
import { toLocalTaskShape, toRemoteTaskShape } from "@/utils/taskUtils";
import { supabase } from "@/lib/supabase";
import { toLocalExceptionShape, toRemoteExceptionShape } from "@/utils/exceptionUtils";
import { setLastSyncedAt } from "@/utils/backend/sync";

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