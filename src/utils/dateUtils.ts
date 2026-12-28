import { RRule, rrulestr } from "rrule";
import { AllTimesOfDay, DateComponents, DateString, DoInfo, ISOString, RecurrenceRule, RemoteTask, RRuleProps, Task, TimeOfDay, TimePeriod } from "../types"
import { toZonedTime } from "date-fns-tz";
import { rruleWeekdays } from "./constants";

// #region default info
export const getBaseDoInfo = (): DoInfo => ({
    date: getTodayString(),
    timePeriod: null,
    duration: null,
    timezone: null,
    recurrence: null
});
// #endregion

// #region recurrence
export const getRRuleDtStart = (date: DateString, rruleStr: string): DateString | null => {
    const rrule = parseRawRRule(rruleStr,date);
    if(!rrule) return null;

    const floatingDate = toFloatingDate(date);
    const validDtStart = rrule.after(floatingDate, true);
    return (validDtStart) ? toDateStr(fromFloatingDate(validDtStart)) : null;
}

export const getNextOccurrence = (doInfo: DoInfo, date: DateString): DateString | null => {
    if(!doInfo.recurrence?.rrule) return null;

    const rrule = parseRawRRule(doInfo.recurrence.rrule,date);
    if(!rrule) return null;

    const floatingDate = toFloatingDate(date);
    const next = rrule.after(floatingDate, false);
    return (next) ? toDateStr(fromFloatingDate(next)) : null;
}

export const taskWillOccurOn = (task: Task, date: DateString): boolean => {
    if(!task.doInfo) return false;
    if(!task.doInfo.recurrence?.rrule) return task.doInfo.date === date;

    const rrule = rrulestr(task.doInfo.recurrence.rrule, {
        dtstart: toFloatingDate(task.doInfo.date)
    });

    const targetStart = getStartOfDay(toFloatingDate(date));
    const targetEnd = getEndOfDay(targetStart);

    const matches = rrule.between(targetStart, targetEnd, true);
    return matches.length > 0;
}

export const createWeeklyRRule = (byDayArr: boolean[], everyXWeeks: number) => {
    if(everyXWeeks<0) return null;
    const byDayList = byDayArr.map((isOn,ind) => (isOn) ? rruleWeekdays[ind] : "").filter((val,_) => (val !== ""));
    return `FREQ=WEEKLY;INTERVAL=${everyXWeeks};${(byDayList.length > 0) ? `BYDAY=${byDayList.join(',')}` : ""}`;
}

// returns rrule with specified string & dtstart (adjusted)
const parseRawRRule = (rruleStr: string, dtStart: DateString): RRule | null => {
    if(rruleStr == '') return null;

    const props:RRuleProps = {};

    const clauses = rruleStr.split(';');
    for(const clause of clauses) {
        const parts = clause.split('=');
        if(parts.length <= 1) continue;

        const core=parts[0];
        switch (core) {
            case "FREQ":
                props.freq = parts[1];
                break;
            case "INTERVAL":
                props.interval = parts[1];
                break;
            case "BYDAY":
                props.byday = parts[1];
                break;
        }
    }

    // reconstruct string: remove start-date-dependent attributes
    if(!props.freq) return null;
    const adjStr = `FREQ=${props.freq}${(props.byday) ? `;BYDAY=${props.byday}` : ""}`;

    // construct rrule
    const rrule = rrulestr(adjStr, {
        dtstart: toFloatingDate(dtStart)
    });

    return rrule;
}
// #endregion

// #region basic conversions
export const toDateStr = (utcDate: Date, timezone?: string): DateString => {
    const properTimezone = (timezone) ? timezone : getTimezone();
    const zonedDate = toZonedTime(utcDate, properTimezone);
    // YYYY-MM-DD
    const formattedStr = new Intl.DateTimeFormat("en-CA", {
        timeZone: properTimezone,
        year: "numeric", month: "2-digit", day: "2-digit",
    }).format(zonedDate);

    return formattedStr as DateString;
};

export const ISOToDateStr = (isoStr: ISOString): DateString => {
    const nativeDate = new Date(isoStr as string);
    return toDateStr(nativeDate);
};

export const dateStrToISO = (str: DateString): ISOString => {
    const nativeDate = toNativeDate(str);
    return nativeDate.toISOString() as ISOString;
};

export const toLocalDoInfo = (remoteItem: RemoteTask): DoInfo => {
    const retInfo = {
        date: remoteItem.do_date,
        duration: remoteItem.duration ?? null,
        timezone: remoteItem.timezone ?? null,
        recurrence: {
            rrule: remoteItem.rrule ?? "",
            endDate: remoteItem.end_date ?? null,
        }
    } as DoInfo;

    if(remoteItem.time_period_type === "exact") {
        return {...retInfo,
            timePeriod: {
                type: "exact",
                minutesDayStart: remoteItem.exact_mins_date_start ?? 0
            } as TimePeriod
        };
    }
    
    return {...retInfo,
        timePeriod: {
            type: "tod",
            timeOfDay: remoteItem.time_of_day ?? "morning"
        } as TimePeriod
    };
}

export const nativeToDateInfo = (utcDate: Date, timezone?: string): DoInfo => {
    const properTimezone = (timezone) ? timezone : getTimezone();
    const zonedDate = toZonedTime(utcDate, properTimezone);
    const minutesDayStart = zonedDate.getHours()*60 + zonedDate.getMinutes();
    return {
        date: toDateStr(utcDate, timezone),
        timePeriod: {
            type: "exact",
            minutesDayStart: minutesDayStart
        } as TimePeriod,
        duration: null,
        timezone: timezone,
        recurrence: null,
    } as DoInfo;
}

export const toDateComponents = (dateString: DateString): DateComponents => {
    const [year, month, day] = dateString.split('-').map(Number);
    return { year, month, day } as DateComponents;
};

export const getDayComponent = (dateString: DateString): number => {
    const { day } = toDateComponents(dateString);
    return day;
};

export const getMonthComponent = (dateString: DateString): string => {
    const date = toNativeDate(dateString);
    return getMonthAbbr(date);
};

export const getYearComponent = (dateString: DateString): number => {
    const { year } = toDateComponents(dateString);
    return year;
};

export const toTimeComponents = (rawMinutes: number) => {
    const hrs = Math.floor(rawMinutes/60);
    const mins = rawMinutes % 60;
    return { hrs, mins };
}

export const getNumberTOD = (tod: TimeOfDay): number => {
    AllTimesOfDay.forEach((val: string, ind: number) => {
        if(val === tod) return ind;
    });
    return -1;
};

export const toNativeDate = (dateString: DateString, minutesDayStart?: number): Date => {
    const {year, month, day} = toDateComponents(dateString);
    const ret = new Date(year, month-1, day);
    if(minutesDayStart) {
        const {hrs, mins} = toTimeComponents(minutesDayStart);
        ret.setHours(hrs, mins);
    }
    return ret;
};

export const toFloatingDate = (dateString: DateString, minutesDayStart?: number): Date => {
    const {year, month, day} = toDateComponents(dateString);
    const ret = new Date(Date.UTC(year, month-1, day));
    if(minutesDayStart) {
        const {hrs, mins} = toTimeComponents(minutesDayStart);
        ret.setUTCHours(hrs, mins);
    }
    return ret;
};

export const fromFloatingDate = (date: Date) => 
    new Date(
        date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(),
        date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()
    );
// #endregion

// #region comparisons
const isTimePeriodEqual = (timep1: TimePeriod | null, timep2: TimePeriod | null) => {
    if(!timep1 && !timep2) return true;

    if((timep1?.type === "exact") && (timep2?.type === "exact")) {
        return (timep1.minutesDayStart === timep2.minutesDayStart);
    }

    if((timep1?.type === "tod") && (timep2?.type === "tod")) {
        return (timep1.timeOfDay === timep2.timeOfDay);
    }

    return false;
}

const isRecurrenceEqual = (recur1: RecurrenceRule | null, recur2: RecurrenceRule | null): boolean => {
    return (
        (recur1?.rrule === recur2?.rrule) &&
        (recur1?.endDate === recur2?.endDate)
    );
};

export const isDoInfoEqual = (doInfo1: DoInfo | null, doInfo2: DoInfo | null): boolean => {
    return (
        (doInfo1?.date === doInfo2?.date) &&
        (doInfo1?.duration == doInfo2?.duration) &&
        isRecurrenceEqual(doInfo1?.recurrence ?? null, doInfo2?.recurrence ?? null) &&
        isTimePeriodEqual(doInfo1?.timePeriod ?? null, doInfo2?.timePeriod ?? null) &&
        (doInfo1?.timezone === doInfo2?.timezone)
    );
}
// #endregion

// #region invariants
const isValidDoInfo = (doInfo: DoInfo | null): boolean => {
    if(doInfo == null) return true;
    return (
        // check date
        isValidDateString(doInfo.date) &&
        // check time period
        ((!doInfo.timePeriod) || (
            (doInfo.timePeriod.type === "exact")
                ? ((0 <= doInfo.timePeriod.minutesDayStart) && (doInfo.timePeriod.minutesDayStart < 1440))
                : isValidTimeOfDay(doInfo.timePeriod.timeOfDay)
        )) &&
        // check duration
        ((!doInfo.duration) || (0 < doInfo.duration)) &&
        // [INSERT timezone check?]
        // check recurrence
        ((!doInfo.recurrence) || (
            isValidRecurrence(doInfo.recurrence) &&
            (doInfo.date ? true : false)
        ))
    );
}

export const isValidDateComp = (year: number, month: number, day: number): boolean => {
    if(year<2026) return false;
    if((month<=0) || (month>12)) return false;
    if((day<=0) || (day>31)) return false;

    const date = new Date(year,month-1,day);

    return (
        date.getFullYear() === year &&
        date.getMonth() === month-1 &&
        date.getDate() === day &&
        !isNaN(date.getTime())
    );
};

export const isValidDateString = (str: string): boolean => {
    const args = str.split('-').map(Number);
    if(args.length !== 3) return false;
    return isValidDateComp(args[0]??-1, args[1]??-1, args[2]??-1);
};

const isValidTimeOfDay = (str: string): boolean => {
    return (str==="morning") || (str==="afternoon") || (str==="evening");
};

export const isValidRecurrence = (rrule: RecurrenceRule): boolean => {
    // todo: add check for enddate once implemented into frontend
    return isValidRRule(rrule.rrule);
}

const isValidRRule = (rrule: string): boolean => {
    if(!rrule.trim()) return false;
    try {
        rrulestr(rrule);
        return true;
    } catch {
        return false;
    }
}
// #endregion

// #region parsing
export const parseTimeString = (tstr: string): TimePeriod | null => {
    if(tstr==="") return null;
    // tod: "morning", "afternoon", "evening"
    if(isValidTimeOfDay(tstr)) return {
        type: "tod",
        timeOfDay: tstr as TimeOfDay
    };

    // exact: parse _ _ : _ _ (AM/PM)
    const regex: RegExp = /^(?<hours>0?\d|1\d|2[0-3]):(?<minutes>[0-5]\d)\s?(?<meridiem>am|pm)?$/i;
    const res = tstr.match(regex);
    if(res?.groups) {
        const { hours, minutes, meridiem } = res.groups;
        if(!hours || !minutes) return null;

        if(meridiem) {
            switch (meridiem.toLowerCase()) {
                case "am":
                    if((+hours)>12) return null;
                    return {
                        type: "exact",
                        minutesDayStart: (+hours%12)*60+(+minutes)
                    };
                case "pm":
                    if((+hours)>12) return null;
                    return {
                        type: "exact",
                        minutesDayStart: ((+hours%12)+12)*60+(+minutes)
                    };
                default:
                    return null;
            }
        } 
        else return {
            type: "exact",
            minutesDayStart: (+hours)*60+(+minutes)
        };
    }

    return null;
}

// only weekly for now
export const parseRRuleString = (rstr: string | null) => {
    const noDayArr = new Array<boolean>(7).fill(false);
    const defaultX = 1;

    if(!rstr) {
        return { byDayArr: noDayArr, everyXWeeks: defaultX };
    }

    const rrule = RRule.fromString(rstr);
    const type = rrule.options.freq;

    if(type === RRule.WEEKLY) {
        const rawInds: number[] = rrule.options.byweekday
            .map((cnt) => (cnt+1)%7);

        let byDayArr = noDayArr;
        for(const dayNo of rawInds) {
            byDayArr[dayNo]=true;
        }

        const everyXWeeks = rrule.options.interval;

        return { byDayArr, everyXWeeks };
    }

    return { byDayArr: noDayArr, everyXWeeks: defaultX };
};

// revise with current date later
export const getTodayString = () => {
    return toDateStr(getToday());
};

export const getTomorrowString = () => {
    return toDateStr(getTomorrow());
};
// #endregion

// #region time periods
export const createTimePeriod = (type: string, newMinutesDayStart?: number, newTimeOfDay?: TimeOfDay): TimePeriod => {
    if((type === "exact") && newMinutesDayStart) return { type: "exact", minutesDayStart: newMinutesDayStart } as TimePeriod;
    if((type === "tod") && newTimeOfDay) return { type: "tod", timeOfDay: newTimeOfDay} as TimePeriod;
    return null;
}

const addDurationTP = (timePeriod: TimePeriod, duration: number): TimePeriod => {
    if(timePeriod?.type !== "exact") return timePeriod;
    const ret = createTimePeriod(timePeriod.type, timePeriod.minutesDayStart + duration);
    return ret;
}

export const addDurationTPFormatted = (timePeriod: TimePeriod, duration: number): string => {
    const ret = formatTimePeriod(addDurationTP(timePeriod, duration));
    return ret;
}
// #endregion

// #region transformations
export const getStartOfWeekStr = (dateString: DateString): DateString => {
    const date = toNativeDate(dateString);
    const startDate = getStartOfWeek(date);
    const ret = toDateStr(startDate);
    return ret;
}

export const getEndOfWeekStr = (dateString: DateString): DateString => {
    const date = toNativeDate(dateString);
    const endDate = getEndOfWeek(date);
    const ret = toDateStr(endDate);
    return ret;
}

export const getFullWeekStrs = (dateString: DateString): DateString[] => {
    const date = toNativeDate(dateString);

    const curDate = getStartOfWeek(date);
    const endDate = getEndOfWeek(date);

    const retDateStrs: DateString[] = [];
    while(curDate <= endDate) {
        retDateStrs.push(toDateStr(curDate));
        curDate.setDate(curDate.getDate() + 1);
    }

    return retDateStrs;
}

export const getBackOneWeekStr = (dateString: DateString): DateString => {
    const date = toNativeDate(dateString);
    date.setDate(date.getDate() - 7);
    return toDateStr(date);
}

export const getForwardOneWeekStr = (dateString: DateString): DateString => {
    const date = toNativeDate(dateString);
    date.setDate(date.getDate() + 7);
    return toDateStr(date);
}
// #endregion

// #region formatting
export const toWeekdayFormat = (dateString: DateString): string => {
    const date: Date = toNativeDate(dateString);
    const weekdayString: string = date.toLocaleDateString("en-US", { weekday: "long" });
    return weekdayString;
}

export const toWeekdayAbbrFormat = (dateString: DateString): string => {
    const date: Date = toNativeDate(dateString);
    const weekdayString: string = date.toLocaleDateString("en-US", { weekday: "short" });
    return weekdayString;
}

export const toMonthDayFormat = (dateString: DateString): string => {
    const date: Date = toNativeDate(dateString);
    const monthDayString: string = date.toLocaleDateString("en-US", { month: "long", day: "numeric" });
    return monthDayString;
}

export const formatDateString = (dateString: DateString | null, isAbbr: boolean): string => {
    if(!dateString || !isValidDateString(dateString)) return "";
    const date: Date = toNativeDate(dateString);
    return formatDate(date, isAbbr);
}

const formatTimeComponent = (comp: number | null): string => {
    if(comp === null) return "";
    return String(comp).padStart(2,'0');
}

export const formatTimePeriod = (timePeriod: TimePeriod): string => {
    if(timePeriod?.type === "exact") {
        const {hrs, mins} = toTimeComponents(timePeriod.minutesDayStart);
        return `${formatTimeComponent(hrs)}:${formatTimeComponent(mins)}`;
    } else if (timePeriod?.type === "tod") {
        return timePeriod.timeOfDay;
    }
    return "";
}

export const formatRRule = (rrule: string | null): string => {
    if(!rrule) return "repeat";

    if(rrule === "FREQ=DAILY") {
        return "every day";
    }
    
    return "custom";
}
// #endregion

// #region to be reprocessed

export const nowISO = (): ISOString => {
    const now = new Date();
    return now.toISOString() as ISOString;
}

export const getTimezone = (task?: Task): string => 
    task?.doInfo?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;


const getToday = (): Date => new Date();
const getTomorrow = (): Date => {
    const tmrw = new Date();
    tmrw.setDate(tmrw.getDate()+1);
    return tmrw;
};
const getYesterday = (): Date => {
    const ystr = new Date();
    ystr.setDate(ystr.getDate()-1);
    return ystr;
};

export const getStartOfDay = (today: Date): Date => new Date(new Date(today).setHours(0,0,0,0));
export const getEndOfDay = (today: Date): Date => new Date(new Date(today).setHours(23,59,59,999));

const getWeekday = (date: Date): string => date.toLocaleDateString("en-US", { weekday: "long" });
const getWeekdayAbbr = (date: Date): string => date.toLocaleDateString("en-US", { weekday: "short" });
const getMonthAbbr = (date: Date): string => date.toLocaleDateString("en-US", { month: "short" });
const getDay = (date: Date): string => date.toLocaleDateString("en-US", { day: "numeric" });

const getStartOfWeek = (date: Date): Date => {
    const weekday = date.getDay();
    const retDate = getStartOfDay(date);
    retDate.setDate(date.getDate() - weekday);
    retDate.setHours(0,0,0,0);
    return retDate;
};

const getEndOfWeek = (date: Date): Date => {
    const retDate = getStartOfWeek(date);
    retDate.setDate(retDate.getDate() + 6);
    retDate.setHours(23,59,59,999);
    return retDate;
};

const isSameDay = (today: Date, date: Date): boolean =>
    (date.getDate() === today.getDate()) && (date.getMonth() === today.getMonth()) && (date.getFullYear() === today.getFullYear());
const isSameWeek = (today: Date, date: Date): boolean => {
    const startOfWeek = getStartOfDay(today);
    const endOfWeek = getEndOfWeek(startOfWeek);

    return (date >= startOfWeek) && (date <= endOfWeek);
};

export const formatDate = (date: Date, isAbbr: boolean): string => {
    if(isSameDay(getToday(), date)) return "Today";
    if(isSameDay(getYesterday(), date)) return "Yesterday";
    if(isSameDay(getTomorrow(), date)) return "Tomorrow";
    if(isSameWeek(getToday(), date)) return ((isAbbr) ? getWeekdayAbbr(date) : getWeekday(date));
    return `${getMonthAbbr(date)} ${getDay(date)}`;
};
// #endregion