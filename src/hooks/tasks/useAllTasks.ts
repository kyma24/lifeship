import * as taskDb from "@/db";
import { todoComparator } from "@/utils/sorting";
import { useLiveQuery } from "dexie-react-hooks";

const useAllTasks = () => {
    return useLiveQuery(() => (
            taskDb.getTasksToDisplay()
        ), [])?.sort(todoComparator) ?? [];
};

export default useAllTasks;