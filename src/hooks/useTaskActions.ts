import { useAuth } from "@/context/AuthContext";
import { DateString, PartialTask } from "@/types";
import * as taskDb from "@/db";

const useTaskActions = () => {
    const { userId } = useAuth();
    
    return {
        createTask: (task: PartialTask): void => {
            try {
                if(!userId) throw new Error("User not found");
                taskDb.createTask(task, userId);
            } catch (err) {
                console.log(err);
            }
        },

        editTaskAll: (id: string, modTask: PartialTask): void => {
            try {
                taskDb.updateTask(id, modTask);
            } catch (err) {
                console.log(err);
            }
        },

        editTaskOne: (id: string, taskUpdates: PartialTask, effectDate: DateString, occurrenceDate: DateString): void => {
            try {
                taskDb.updateTask(id, taskUpdates, effectDate, occurrenceDate);
            } catch (err) {
                console.log(err);
            }
        },

        toggleChecked: (id: string, date?: DateString): void => {
            try {
                taskDb.toggleChecked(id, date);
            } catch (err) {
                console.log(err);
            }
        },

        deleteTask: (id: string): void => {
            try {
                taskDb.deleteTask(id);
            } catch (err) {
                console.log(err);
            }
        },
    }
};

export default useTaskActions;