import * as taskDb from "@/db";
import { todoComparator } from "@/utils/sorting";
import { useLiveQuery } from "dexie-react-hooks";

const useTasks = () => {
    return {
        rootTasks: useLiveQuery(() => (
            taskDb.getTasksToDisplay()
        ), [])?.sort(todoComparator) ?? [],
    
        rootExceptions: taskDb.useExceptionsQueryAll() ?? []
    };
};

export default useTasks;