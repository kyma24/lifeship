import Dexie, { Table } from "dexie";
import { Task, RecurrenceException } from "@/types";

interface SyncStateRec {
    key: string;
    value: string;
}

class AppDatabase extends Dexie {
    tasks!: Table<Task, string>;
    exceptions!: Table<RecurrenceException, string>;
    syncState!: Table<SyncStateRec, string>;

    constructor() {
        super("AppDatabase");
        this.version(1).stores ({
            tasks: "id, parentId, doInfo.date, [parentId+deletedAt], [doInfo.date+deletedAt]",
            exceptions: "id, itemId, effectDate, occurrenceDate, [itemId+effectDate], [itemId+occurrenceDate]",
            syncState: "key"
        });
    }
}

export const db = new AppDatabase();

export * from "./queries.ts";
export * from "./mutations.ts";
export * from "./sync.ts";