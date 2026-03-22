
import moment, { Moment } from "moment-timezone";
import { TzDate } from "../types";
export type ClassRange = {
  [key: string]: { start: Moment; end: Moment }[];
};

export const getClassOffsetMap = (ranges?: TzDate[]): Map<number, string> => {
  const classes = ["first", "second", "third"];
  if (!ranges) return new Map();
  return ranges?.reduce((acc, { offset }) => {
    // Creates a map of offset to class name
    // e.g. { -7: "first", -8: "second", -9: "third" }
    if (!acc.has(offset)) {
      acc.set(offset, classes.shift());
    }
    return acc;
  }, new Map());
};

export const defineColorClasses = (
  classOffsetMap: Map<number, string>,
  timeZone: string,
  ranges?: TzDate[]
): ClassRange => {
  if (!ranges) return {};
  const colorRanges = ranges.reduce((acc, { offset, start }, i, arr) => {
    const className = classOffsetMap.get(offset);
    const prevClassName = classOffsetMap.get(ranges[i - 1]?.offset);

    if (!className) return acc;

    /**
     * FIX for off-by-one error in DST transition days:
     * 
     * When a DST transition occurs on date X, the offset change takes effect
     * AT that date (at the transition time). Therefore, the day X should be
     * colored with the NEW offset, not the old one.
     * 
     * Previous code: startOf("day").add(1, "day") 
     *   This pushed the range to start on X+1, coloring X with the old color
     * 
     * Fixed code: startOf("day")
     *   This correctly starts the new color range on X itself
     * 
     * Example: DST spring forward on March 13, 2022 at 8:00 AM UTC
     *   - March 13, 2022 should show the DST-adjusted offset (already applied)
     *   - NOT March 14 as the previous code would show
     */
    const shiftStart = start
      ? start.clone().startOf("day")
      : moment().subtract(1, "year").endOf("year").add(1, "day");
    const shiftEnd = ranges[i + 1]
      ? moment(ranges[i + 1].start).clone().startOf("day").subtract(1, "day")
      : moment().add(1, "year").startOf("year").subtract(1, "day");

    if (!acc.has(className)) {
      acc.set(className, [{ start: shiftStart, end: shiftEnd }]);
    } else {
      acc.get(className)!.push({
        start: shiftStart,
        end: shiftEnd,
      });
    }
    
    const transitionClass =
      prevClassName === className ? className : `${prevClassName}_${className}`;

    if (acc.has(transitionClass)) {
      acc.get(transitionClass)!.push({ start: start!, end: shiftStart.clone().subtract(1, "day") });
    } else {
      acc.set(transitionClass, [{ start: start!, end: shiftStart.clone().subtract(1, "day") }]);
    }
    return acc;
  }, new Map<string, { start: Moment; end: Moment }[]>());

  return Object.fromEntries(colorRanges.entries());
};
