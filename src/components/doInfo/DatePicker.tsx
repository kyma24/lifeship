import { DateString, DoInfo, RecurrenceRule, TimePeriod } from "@/types";
import { useState } from "react";
import DoDateDisplay from "./DoDateDisplay";
import { autoUpdate, flip, FloatingNode, FloatingPortal, FloatingTree, offset, shift, useClick, useDismiss, useFloating, useFloatingNodeId, useInteractions, useRole } from "@floating-ui/react";
import Divider from "../Divider";
import TimeSelector from "./TimeSelector";
import RecurrenceSelector from "./RecurrenceSelector";
import ScheduleSuggestList from "./ScheduleSuggestList";
import { getNextOccurrence, getRRuleDtStart, getTodayString, getTomorrowString, isValidRecurrence } from "@/utils/dateUtils";
import { useBottomSheet } from "@/context/BottomSheetContext";
import CustomDateSheet from "./CustomDateSheet";
import { assert } from "@/utils/program/contracts";

const DatePicker = ({doInfo, onDateChange, onTimeChange, onRecurrenceChange}: {
    doInfo: DoInfo | null,
    onDateChange: (newDate: DateString | null) => void,
    onTimeChange: (newTime: Partial<DoInfo> | null) => void,
    onRecurrenceChange: (newRRule: RecurrenceRule | null, newDate: DateString | null) => void
}) => {
    const [popupOpen, setPopupOpen] = useState<boolean>(false);

    const togglePopupOpen = () => {
        setPopupOpen(!popupOpen);
    };

    // date change
    const handleUpdateDate = (dateStr: DateString) => {
        onDateChange(dateStr);
        setPopupOpen(false);
    }

    // schedule suggestions
    const handleToToday = () => {
        handleUpdateDate(getTodayString());
    };

    const handleToTomorrow = () => {
        handleUpdateDate(getTomorrowString());
    };

    const handleToNoDate = () => {
        onDateChange(null);
        setPopupOpen(false);
    };
    
    const handleToNext = () => {
        if(!doInfo) return;
        const next = getNextOccurrence(doInfo, doInfo.date);
        // no valid next occurrence?
        if(!next) return;
        // change date to next occurrence
        handleUpdateDate(next);
    };

    const handleGetNext = (): DateString | null => {
        if(!doInfo) return null;
        return getNextOccurrence(doInfo, doInfo.date);
    };

    // custom date sheet
    const { openSheet, closeSheet } = useBottomSheet();

    const handleCustomDate = () => {
        openSheet(
            CustomDateSheet,
            { 
                dateStr: doInfo?.date ?? null,
                onSubmit: handleUpdateDate,
                onClose: closeSheet
            }
        );
    };

    // time
    const handleRemoveTime = () => {
        onTimeChange(null);
    }

    const handleUpdateTime = (timePeriod: TimePeriod, duration: number, timezone: string | null) => {
        const newTime: Partial<DoInfo> = {
            timePeriod, duration, timezone
        };
        onTimeChange(newTime);
    }

    // recurrence
    const handleUpdateRecurrence = (rrule: string | null) => {
        const newRecurrence: RecurrenceRule | null = (rrule)
            ? { rrule }
            : null;
        const newDate: DateString | null = (rrule)
            ? getRRuleDtStart(doInfo?.date ?? getTodayString(), rrule)
            : null;
        if(newRecurrence) assert(isValidRecurrence(newRecurrence), "Invalid recurrence");
        onRecurrenceChange(newRecurrence, newDate);
    }

    // floating ui
    const nodeId = useFloatingNodeId();

    const { refs, floatingStyles, context } = useFloating({
        nodeId,
        open: popupOpen,
        onOpenChange: setPopupOpen,
        placement: "top-end",
        middleware: [
            offset(10), 
            flip({ 
                fallbackPlacements: [
                    "top-start",
                    "right", 
                    "bottom-end",
                ],
                padding: 5 
            }), 
            shift({ padding: 8 })
        ],
        whileElementsMounted: autoUpdate
    });

    const click = useClick(context);
    const dismiss = useDismiss(context, {
        bubbles: false,
        outsidePress: (event) => !(event.target as HTMLElement).closest("#bottom-sheet-root"),
    });
    const role = useRole(context, { role: "combobox" });

    const { getReferenceProps, getFloatingProps } = useInteractions([click, dismiss, role]);

    const floatingRoot = document.getElementById("floating-root");

    return (
        <FloatingTree>
            <FloatingNode id={nodeId}>
                <button
                    onClick={togglePopupOpen}
                    ref={refs.setReference} {...getReferenceProps}
                    className="relative flex items-center w-fit 
                        px-3 py-1.5 rounded-full border border-gray-700"
                >
                    { !doInfo
                        ? "none" 
                        : (
                            <DoDateDisplay
                                doInfo={doInfo}
                                withDate={true}
                            />
                        )
                    }
                </button>

                { popupOpen && (
                    <FloatingPortal root={floatingRoot}>
                        <div
                            ref={refs.setFloating} {...getFloatingProps}
                            style={floatingStyles}
                            className="flex flex-col w-max min-w-50
                                        bg-gray-800 border border-gray-700 rounded-lg"
                        >
                            {/* current date / text rep */}
                            <div className="p-3">
                                { !doInfo
                                    ? "select a date" 
                                    : (
                                        <DoDateDisplay
                                            doInfo={doInfo}
                                            withDate={true}
                                        />
                                    )
                                }
                            </div>

                            <Divider color="gray-700" />
                            {/* common options (today/tmrw/no date) */}
                            <ScheduleSuggestList
                                date={doInfo?.date ?? null}
                                onToday={handleToToday}
                                onTomorrow={handleToTomorrow}
                                onNoDate={handleToNoDate}
                                onPostpone={(doInfo?.recurrence?.rrule) ? handleToNext : null}
                                getPostponeDate={(doInfo?.recurrence?.rrule) ? handleGetNext : null}
                                onCustomDate={handleCustomDate}
                            />

                            <Divider color="gray-700" />
                            <div className="flex flex-col p-3 gap-2">
                                {/* time selector (another menu) */}
                                <TimeSelector
                                    timePeriod={doInfo?.timePeriod ?? null}
                                    duration={doInfo?.duration ?? null}
                                    timezone={doInfo?.timezone ?? null}
                                    onRemoveTime={handleRemoveTime}
                                    onChange={handleUpdateTime}
                                />

                                {/* recurrence selector (another menu) */}
                                <RecurrenceSelector 
                                    recurrence={doInfo?.recurrence ?? null}
                                    onChange={handleUpdateRecurrence}
                                />
                            </div>
                        </div>
                    </FloatingPortal>
                )}
            </FloatingNode>
        </FloatingTree>
    );
}

export default DatePicker;