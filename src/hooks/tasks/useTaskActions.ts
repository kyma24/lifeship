import { useAuth } from "@/context/AuthContext";
import { DateString, PartialTask } from "@/types";
import * as taskDb from "@/db";
import { toast } from "sonner";

const useTaskActions = () => {
    const { userId } = useAuth();
    
    return {
        createTask: (task: PartialTask): void => {
            try {
                if(!userId) throw new Error("User not found");
                taskDb.createTask(task, userId);
                toast.success("Task created");
            } catch (err) {
                toast.error(`Task creation error: ${err}`);
                console.log(err);
            }
        },

        editTaskAll: (id: string, modTask: PartialTask): void => {
            try {
                taskDb.updateTask(id, modTask);
                toast.success("Task updated");
            } catch (err) {
                toast.error(`Task update error: ${err}`);
                console.log(err);
            }
        },

        editTaskOne: (id: string, taskUpdates: PartialTask, effectDate: DateString, occurrenceDate: DateString): void => {
            try {
                taskDb.updateTask(id, taskUpdates, effectDate, occurrenceDate);
                toast.success("Task updated");
            } catch (err) {
                toast.error(`Task update error: ${err}`);
                console.log(err);
            }
        },

        toggleChecked: (id: string, date?: DateString): void => {
            try {
                taskDb.toggleChecked(id, date);
                toast.success("Task checked");
            } catch (err) {
                toast.error(`Task check error: ${err}`);
                console.log(err);
            }
        },

        deleteTask: (id: string): void => {
            try {
                taskDb.deleteTask(id);
                toast.success("Task deleted");
            } catch (err) {
                toast.error(`Task deletion error: ${err}`)
                console.log(err);
            }
        },
    }
};

export default useTaskActions;