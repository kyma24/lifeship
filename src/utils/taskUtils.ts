import { DateString, DayTaskBuckets, ISOString, PartialTask, RemoteTask, Task } from "@/types";
import { getTodayString, isDoInfoEqual, nowISO, toLocalDoInfo } from "./dateUtils";
import { getDeviceId } from "./backend/device";

export const createTaskFromDraft = (id: string, draftTask: PartialTask): Task => (
    {
        id: id,
        name: draftTask.name ?? "",
        description: draftTask.description ?? "",
        parentId: draftTask.parentId ?? "",
        childOrder: draftTask.childOrder ?? 0,

        priority: draftTask.priority ?? 3,
        tags: draftTask.tags ?? [],
        doInfo: draftTask.doInfo ?? null,
        checked: draftTask.checked ?? false,
        checkedAt: draftTask.checkedAt ?? null,
        
        deletedAt: draftTask.deletedAt ?? "",
        updatedAt: nowISO(),
        createdAt: draftTask.createdAt ?? nowISO(),
        deviceId: getDeviceId(),
        userId: draftTask.userId,
        dirty: true,
    } as Task
);

// -1: a < b, 0: a = b, 1: a > b
export const compareTasksByDate = (a: Task, b: Task): number => {
    if(!a.doInfo?.date && !b.doInfo?.date) return 0;
    if(!a.doInfo?.date) return -1;
    if(!b.doInfo?.date) return 1;
    return 0;
};

export const isPartialTaskDifferent = (task: Task, modTask: PartialTask): boolean => {
    if(!task || !modTask) return false;

    return (
        (task.name !== modTask.name) ||
        (task.description !== modTask.description) ||
        (JSON.stringify(task.tags) !== JSON.stringify(modTask.tags)) ||
        (!isDoInfoEqual(task.doInfo ?? null, modTask.doInfo ?? null)) ||
        (task.color !== modTask.color) ||
        (task.icon !== modTask.icon) ||
        (task.checked !== modTask.checked)
    );
    
    /*const {id, ...noIdTask} = task;
    return JSON.stringify(noIdTask) !== JSON.stringify(modTask);*/
}

export const sortToDayTaskBuckets = (date: DateString, tasks: Task[]): DayTaskBuckets => {
    const taskBuckets: DayTaskBuckets = {
        overdue: [],
        unsorted: [],
        scheduled: [],
        /*morning: [],
        afternoon: [],
        evening: [],*/
        completed: []
    };

    const today = getTodayString();

    for(const task of tasks) {
        // checked
        if(task.checked) 
            taskBuckets.completed.push(task);
        // overdue
        else if((date === today) && ((task.doInfo?.date ?? "") < today))
            taskBuckets.overdue.push(task);
        // time period
        else if(task.doInfo?.timePeriod)
            taskBuckets.scheduled.push(task);
        /*else if(task.doInfo?.timePeriod && (task.doInfo.timePeriod.type === "exact")) {
            const minutesDayStart = task.doInfo.timePeriod.minutesDayStart;
            // before 12PM
            if(minutesDayStart <= 720) taskBuckets.morning.push(task);
            // before 6PM
            else if(minutesDayStart < 1080) taskBuckets.afternoon.push(task);
            // after 6PM
            else taskBuckets.evening.push(task);
        }
        else if(task.doInfo?.timePeriod && (task.doInfo.timePeriod.type === "tod")) {
            const timeOfDay = task.doInfo.timePeriod.timeOfDay;
            if(timeOfDay === "morning") taskBuckets.morning.push(task);
            else if(timeOfDay === "afternoon") taskBuckets.afternoon.push(task);
            else taskBuckets.evening.push(task);
        }*/
        // unsorted
        else taskBuckets.unsorted.push(task);
    }

    return taskBuckets;
}

export const toRemoteTaskShape = (task: Task): RemoteTask => (
    {
        id: task.id,
        name: task.name,
        parent_id: (task.parentId === "") ? null : task.parentId,
        child_order: task.childOrder,

        description: task.description ?? "",
        tags: task.tags ?? [],
        do_date: task.doInfo?.date ?? null,
        duration: task.doInfo?.duration ?? 0,
        timezone: task.doInfo?.timezone ?? null,
        time_period_type: task.doInfo?.timePeriod?.type ?? null,
        exact_mins_date_start: (task.doInfo?.timePeriod?.type === "exact") ? task.doInfo.timePeriod.minutesDayStart : null,
        time_of_day: (task.doInfo?.timePeriod?.type === "tod") ? task.doInfo.timePeriod.timeOfDay : null,
        rrule: task.doInfo?.recurrence?.rrule ?? null,
        end_date: task.doInfo?.recurrence?.endDate ?? null,

        color: task.color ?? null,
        icon: task.icon ?? null,

        priority: task.priority ?? null,
        checked: task.checked,
        checked_at: task.checkedAt,

        deleted_at: (task.deletedAt === "") ? null : task.deletedAt,
        updated_at: task.updatedAt,
        created_at: task.createdAt,
        user_id: task.userId,
        device_id: task.deviceId,

        // TODO: deal with variant
        variant: "filler",
    } as RemoteTask
);

export const toLocalTaskShape = (remoteTask: RemoteTask): Task => {
    return {
        id: remoteTask.id,
        name: remoteTask.name,
        description: remoteTask.description,
        parentId: remoteTask.parent_id ?? "",
        childOrder: remoteTask.child_order,
        tags: remoteTask.tags,
        doInfo: (remoteTask.do_date) ? toLocalDoInfo(remoteTask) : null,

        color: remoteTask.color ?? "",
        icon: remoteTask.icon ?? "",
        
        priority: remoteTask.priority,
        checked: remoteTask.checked,
        checkedAt: remoteTask.checked_at ?? null,
        exceptionId: "",

        deletedAt: remoteTask.deleted_at ?? ("" as ISOString),
        updatedAt: remoteTask.updated_at,
        createdAt: remoteTask.created_at,
        userId: remoteTask.user_id,
        deviceId: remoteTask.device_id,

        dirty: false
    };
}