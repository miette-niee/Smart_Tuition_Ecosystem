import { createLucideIcon } from "lucide-react";

const REPEAT_LOOP_TRACK = "M7 6H17A4 4 0 0 1 21 10V14A4 4 0 0 1 17 18H7A4 4 0 0 1 3 14V10A4 4 0 0 1 7 6Z";

export const RepeatLoop = createLucideIcon("repeat-loop", [
  ["path", { d: REPEAT_LOOP_TRACK, strokeDasharray: "17.283 9.283", strokeDashoffset: "7.283", key: "track" }],
  ["path", { d: "m13 2 4 4-4 4", key: "head-top" }],
  ["path", { d: "m11 14-4 4 4 4", key: "head-bottom" }],
]);
