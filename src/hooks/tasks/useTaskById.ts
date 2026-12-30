import * as taskDb from "@/db";
import { useLiveQuery } from "dexie-react-hooks";

const useTaskById = (id: string | null) => {
    if(!id) return null;
    
    return useLiveQuery(
        () => taskDb.getTaskById(id),
        [id]
    );
};

export default useTaskById;