import { DateString, DoInfo, PartialTask, RecurrenceRule } from "@/types";
import { useState } from "react";
import Divider from "../Divider";
import DatePicker from "../doInfo/DatePicker";
import { getBaseDoInfo } from "@/utils/dateUtils";
import { useNavigate } from "react-router-dom";

const ExpandedCreateTaskBlock = ({ baseTask, onCreateTask, onClose }: {
    baseTask: PartialTask,
    onCreateTask: (draftTask: PartialTask) => void,
    onClose: () => void,
}) => {
    const [draftTask, setDraftTask] = useState<PartialTask>(baseTask);

    const navigate = useNavigate();

    const handleCancel = () => {
        setDraftTask(baseTask);
        onClose();
    };
    
    const handleSubmit = () => {
        if(draftTask.name?.trim() === "") return;
        onCreateTask(draftTask);
        setDraftTask(baseTask);
        onClose();
    }

    const handleDateChange = (newDate: DateString | null) => {
        const updates: PartialTask = { doInfo:
            (!newDate)
                ? null
                : { ...draftTask.doInfo ?? getBaseDoInfo(), date: newDate}
        }
        setDraftTask({...draftTask, ...updates});
    }

    const handleTimeChange = (newTime: Partial<DoInfo> | null) => {
        // feat: add date if none
        if(!draftTask.doInfo) return;

        const updates: PartialTask = { doInfo:
            (newTime)
                ? { ...draftTask.doInfo, ...newTime }
                : { ...draftTask.doInfo,
                    timePeriod: null,
                    duration: null,
                    timezone: null }
        };
        setDraftTask({...draftTask, ...updates});
    }

    const handleRecurrenceChange = (newRecurrence: RecurrenceRule | null, newDate: DateString | null) => {
        // feat: add date if none
        if(!draftTask.doInfo) return;

        const updates: PartialTask = { doInfo:
            (newDate)
                ? { ...draftTask.doInfo, 
                    date: newDate,
                    recurrence: newRecurrence }
                : null
        };
        setDraftTask({...draftTask, ...updates});
        if(newDate) navigate(`/plan/${newDate}`);
    }

    return (
        <li className="flex flex-col w-full border border-gray-700 rounded-2xl">
            <div className="flex flex-col px-4 p-3 gap-2">
                {/* task name / description */}
                <div className="flex flex-col">
                    <input
                        value={draftTask.name}
                        onChange={e => setDraftTask({...draftTask, name: e.target.value})}
                        placeholder="task name"
                        className={`outline-none font-bold text-xl ${(draftTask.name !== "") ? "text-[#f3f4f6]" : ""}`}
                    />
                    
                    <textarea
                        value={draftTask.description}
                        onChange={e => setDraftTask({...draftTask, description: e.target.value})}
                        placeholder="description"
                        className={`outline-none field-sizing-content text-lg ${(draftTask.name !== "") ? "text-[#f3f4f6]" : ""}`}
                    />
                </div>

                {/* property tags, e.g. doInfo/priority/tags */}
                <div className="flex flex-row gap-2">
                    <DatePicker 
                        doInfo={draftTask.doInfo!}
                        onDateChange={handleDateChange}
                        onTimeChange={handleTimeChange}
                        onRecurrenceChange={handleRecurrenceChange}
                    />
                </div>
            </div>

            <Divider color="gray-800" />

            {/* footer, e.g. parent project, cancel/create */}
            <div className="flex flex-row p-3">

                {/* INSERT PARENT PROJECT SELECTOR */}

                <div className="ml-auto flex flex-row gap-3">
                    <button
                        className="flex align-center justify-center p-2 bg-gray-800 rounded-md"
                        onClick={handleCancel}
                    >
                        <p className="leading-5">cancel</p>
                    </button>
                    <button
                        className="flex align-center justify-center p-2 bg-gray-800 rounded-md"
                        onClick={handleSubmit}
                    >
                        <p className="leading-5">add task</p>
                    </button>
                </div>
            </div>
        </li>
    );
};

export default ExpandedCreateTaskBlock;