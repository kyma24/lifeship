import { useTasks } from "@/context/TaskContext";
import { DateString, DayTaskBuckets, Task } from "@/types";
import { getEndOfWeekStr, getFullWeekStrs, getStartOfWeekStr, getTodayString } from "@/utils/dateUtils";
import { mergeTasksWithExceptions } from "@/utils/exceptionUtils";
import { sortToDayTaskBuckets } from "@/utils/taskUtils";
import { useMemo } from "react";

const useWeekTasks = (date: DateString) => {
    const startOfWeek = getStartOfWeekStr(date);
    const today = getTodayString();

    const startDate = (today > startOfWeek) ? today : startOfWeek;
    const endDate = getEndOfWeekStr(date);

    // get all tasks & exceptions from context
    const { rootTasks, rootExceptions } = useTasks();

    const displayTasksInRange: Task[] = useMemo(() => 
        mergeTasksWithExceptions(rootTasks, rootExceptions, startDate, endDate, today)
    , [rootTasks, rootExceptions, startDate, endDate, today]);

    const tasksByDay: Record<DateString, DayTaskBuckets> = useMemo(() => {
        const weekDates = getFullWeekStrs(startDate);
        const res: Record<DateString, DayTaskBuckets> = {};

        for(const date of weekDates) {
            res[date] = sortToDayTaskBuckets(date, 
                // filter out for date
                displayTasksInRange.filter(
                    task => {
                        return (!task.deletedAt) && (task.doInfo?.date) && (
                        // overdue
                        ((date === today) && (task.doInfo.date < date))
                        /* recurring
                        || taskWillOccurOn(task, date)*/
                        || (task.doInfo.date === date)
                    );
                }
                )
            );
        }

        return res;
    }, [displayTasksInRange]) ?? {};

    return tasksByDay;
}

export default useWeekTasks;