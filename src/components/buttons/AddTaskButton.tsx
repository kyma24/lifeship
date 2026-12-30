import { useBottomSheet } from "@/context/BottomSheetContext";
import { PartialTask } from "@/types";
import CreateTaskSheet from "../tasks/CreateTaskSheet";
import useTaskActions from "@/hooks/tasks/useTaskActions";

const AddTaskButton = () => {
    const { openSheet, closeSheet } = useBottomSheet();
    const { createTask } = useTaskActions();

    const handleCreate = (draft: PartialTask) => {
        closeSheet();
        createTask(draft);
    }

    const handleCreateOpen = () => {
        openSheet(
            CreateTaskSheet,
            { onCreate: handleCreate }
        );
    };

    return (
        <button
            className="h-12 aspect-square rounded-full flex justify-center items-center p-1 bg-amber-100"
            onClick={handleCreateOpen}
        >
            <p className="font-dongle text-[3rem] h-4 text-amber-900">+</p>
        </button>
    );
}

export default AddTaskButton;