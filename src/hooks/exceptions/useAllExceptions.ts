import * as taskDb from "@/db";

const useAllExceptions = () => {
    return taskDb.useExceptionsQueryAll() ?? [];
};

export default useAllExceptions;