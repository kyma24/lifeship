import { PartialTask, DropdownOption, DateString, DayTaskBuckets } from "@/types";
import { getTimezone } from "./dateUtils";

export const defaultTask: PartialTask = {
  name: "",
  parentId: "",
  description: "",
  tags: [],
  doInfo: null,
  checked: false,
}

export const defaultDayTask = (day: DateString): PartialTask => (
  {...defaultTask, 
    doInfo: {
      date: day,
      timePeriod: null,
      duration: null,
      timezone: null,
      recurrence: null
    }
  }
);

export const defaultDayTaskBuckets: DayTaskBuckets = {
  overdue: [],
  unsorted: [],
  scheduled: [],
  /*morning: [],
  afternoon: [],
  evening: [],*/
  completed: []
};

export const getTimezoneDropdown = (): DropdownOption[] => [
  { label: "Floating time", description: "Time stays the same across time zones", meta: null },
  { label: `${getTimezone()}`, description: "Your current time zone", meta: getTimezone() }
];

export const recurrenceDropdown: DropdownOption[] = [
  { label: "Every day", meta: "FREQ=DAILY" },
  { label: "Custom" },
];

export const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const rruleWeekdays = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];