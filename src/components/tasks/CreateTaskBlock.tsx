import { DateString, PartialTask } from "@/types";
import { useState } from "react";
import ExpandedCreateTaskBlock from "./ExpandedCreateTaskBlock";
import { Plus } from "lucide-react";
import { defaultDayTask, defaultTask } from "@/utils/constants";

export const CreateTaskBlock = ({ baseTask, onCreateTask, isSmall=false }: {
    baseTask: PartialTask,
    onCreateTask: (draftTask: PartialTask) => void,
    isSmall?: boolean
}) => {
    const [isCreating, setIsCreating] = useState<boolean>(false);

    const handleCreate = (draftTask: PartialTask) => {
        onCreateTask(draftTask);
    }

    if(isCreating)
        return (
            <ExpandedCreateTaskBlock
                baseTask={baseTask}
                onCreateTask={handleCreate}
                onClose={() => setIsCreating(false)}
            />
        );

    return (
        (isSmall) ? (
            <li className="flex flex-row items-center justify-start w-full gap-3 px-3">
                <button
                    onClick={() => setIsCreating(true)}
                    className="bg-gray-700 p-1 rounded-full"
                >
                    <Plus
                        strokeWidth={3}
                        className="size-4"
                    />
                </button>
                <p className="font-bold text-gray-600">add task</p>
            </li>
        ) : (
            <li
                className="flex flex-row items-center w-full h-15 p-3 gap-3 border border-gray-800 rounded-2xl"
                onClick={() => setIsCreating(true)}
            >
                <div className="text-left justify-center font-bold text-gray-600">
                    add task
                </div>
                <div className="ml-auto w-6 h-6 p-4 rounded-full shrink-0 flex items-center justify-center">
                    <p className="font-dongle text-[3rem] h-4 text-gray-700">+</p>
                </div>
            </li>
        )
    );
};

export const ViewCreateTaskBlock = ({ date, isCreating, onToggleCreating, onCreateTask, isSmall=false }: {
    date?: DateString,
    isCreating: boolean,
    onToggleCreating: () => void,
    onCreateTask: (draftItem: PartialTask) => void,
    isSmall?: boolean
}) => {

    if(isCreating) {
        return (
            <ExpandedCreateTaskBlock
                baseTask={date ? defaultDayTask(date) : defaultTask}
                onCreateTask={onCreateTask}
                onClose={onToggleCreating}
            />
        );
    }

    return (
        (isSmall) ? (
            <li className="flex flex-row items-center justify-start w-full gap-3 px-3">
                <button
                    onClick={onToggleCreating}
                    className="bg-gray-700 p-1 rounded-full"
                >
                    <Plus
                        strokeWidth={3}
                        className="size-4"
                    />
                </button>
                <p className="font-bold text-gray-600">add task</p>
            </li>
        ) : (
            <li
                className="flex flex-row items-center w-full h-15 p-3 gap-3 border border-gray-800 rounded-2xl"
                onClick={onToggleCreating}
            >
                <div className="text-left justify-center font-bold text-gray-600">
                    add task
                </div>
                <div className="ml-auto w-6 h-6 p-4 rounded-full shrink-0 flex items-center justify-center">
                    <p className="font-dongle text-[3rem] h-4 text-gray-700">+</p>
                </div>
            </li>
        )
    );
};