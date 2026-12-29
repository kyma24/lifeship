import { getSubtaskCheckedCount } from "@/db"
import { useLiveQuery } from "dexie-react-hooks"

const useSubtaskCompletion = (parentId: string) => {
    return useLiveQuery(
        () => getSubtaskCheckedCount(parentId),
        [parentId]
    );
}

export default useSubtaskCompletion;