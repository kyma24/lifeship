import { getTasksByParentId } from "@/db"
import { useLiveQuery } from "dexie-react-hooks"

const useSubtasks = (parentId: string) => {
    const subtasks = useLiveQuery(
        () => getTasksByParentId(parentId),
        [parentId]
    );

    return { subtasks };
}

export default useSubtasks;