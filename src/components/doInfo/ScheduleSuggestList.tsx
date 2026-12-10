import { assert } from "@/utils/program/contracts";
import { DateString } from "@/types"
import { formatDateString, getTodayString, getTomorrowString, toWeekdayAbbrFormat } from "@/utils/dateUtils";
import { Calendar, CircleSlash, Forward, SkipForward, Sun } from "lucide-react"

const ScheduleSuggestList = ({ date, onToday, onTomorrow, onPostpone, getPostponeDate, onNoDate, onCustomDate }: {
    date: DateString | null,
    onToday: () => void,
    onTomorrow: () => void,
    onPostpone: (() => void) | null,
    getPostponeDate: (() => DateString | null) | null,
    onNoDate: () => void,
    onCustomDate: () => void,
}) => {
    assert((onPostpone == null) == (getPostponeDate == null), "postpone missing required function");

    const isNotToday = (): boolean => {
        if(!date) return true;
        return formatDateString(date, false) !== "Today";
    };

    const isNotTmrw = (): boolean => {
        if(!date) return true;
        return formatDateString(date, false) !== "Tomorrow";
    };

    return (
        <ul className="flex flex-col w-full p-3 gap-1">
            { isNotToday() && (
                <li>
                    <button
                        onClick={onToday}
                        className="flex flex-row w-full items-center justify-between p-1"
                    >
                        <div className="flex flex-row items-center justify-center gap-2">
                            <Calendar
                                strokeWidth={2}
                                className="size-4"
                            />
                            <p>Today</p>
                        </div>

                        <p>{toWeekdayAbbrFormat(getTodayString())}</p>
                    </button>
                </li>
            )}
            
            { isNotTmrw() && (
                <li>
                    <button
                        onClick={onTomorrow}
                        className="flex flex-row w-full items-center justify-between p-1"
                    >
                        <div className="flex flex-row items-center justify-center gap-2">
                            <Sun
                                strokeWidth={2}
                                className="size-4"
                            />
                            <p>Tomorrow</p>
                        </div>

                        <p>{toWeekdayAbbrFormat(getTomorrowString())}</p>
                    </button>
                </li>
            )}
            
            { (onPostpone && getPostponeDate) && (
                <li>
                    <button
                        onClick={onPostpone}
                        className="flex flex-row w-full items-center justify-between p-1"
                    >
                        <div className="flex flex-row items-center justify-center gap-2">
                            <SkipForward
                                strokeWidth={2}
                                className="size-4"
                            />
                            <p>Postpone</p>
                        </div>

                        <p>{formatDateString(getPostponeDate(), true)}</p>
                    </button>
                </li>
            )}

            { (date) && (
                <li>
                    <button
                        onClick={onNoDate}
                        className="flex flex-row w-full items-center justify-between p-1"
                    >
                        <div className="flex flex-row items-center justify-center gap-2">
                            <CircleSlash
                                strokeWidth={2}
                                className="size-4"
                            />
                            <p>No Date</p>
                        </div>
                    </button>
                </li>
            )}

            <li>
                <button
                    onClick={onCustomDate}
                    className="flex flex-row w-full items-center justify-between p-1"
                >
                    <div className="flex flex-row items-center justify-center gap-2">
                        <Forward
                            strokeWidth={2}
                            className="size-4"
                        />
                        <p>Reschedule</p>
                    </div>
                </button>
            </li>
        </ul>
    );
};

export default ScheduleSuggestList;