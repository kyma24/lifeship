import { getExceptionOccurOn } from "@/db";
import { DateString } from "@/types";
import { useLiveQuery } from "dexie-react-hooks";

const useExceptionOccurOn = (itemId: string | null, occDate: DateString | null) => {
    if(!itemId || !occDate) return null;
    
    return useLiveQuery(
        () => getExceptionOccurOn(itemId, occDate)
    , [itemId, occDate]) ?? null;
};

export default useExceptionOccurOn;