import { DateString, DayTaskBuckets, Task } from "@/types";
import { getEndOfWeekStr, getFullWeekStrs, getStartOfWeekStr, getTodayString } from "@/utils/dateUtils";
import { mergeTasksWithExceptions } from "@/utils/exceptionUtils";
import { sortToDayTaskBuckets } from "@/utils/taskUtils";
import { useMemo } from "react";
import useAllTasks from "./useAllTasks";
import useAllExceptions from "../exceptions/useAllExceptions";

const useWeekTasks = (date: DateString) => {
    const startOfWeek = getStartOfWeekStr(date);
    const today = getTodayString();

    const startDate = (today > startOfWeek) ? today : startOfWeek;
    const endDate = getEndOfWeekStr(date);

    // get all tasks & exceptions
    const rootTasks = useAllTasks();
    const rootExceptions = useAllExceptions();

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