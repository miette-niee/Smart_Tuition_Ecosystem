import type { SignQuizEntries, SignQuizEntry } from "./types";
import { PROHIBITION_AND_MANDATORY_SIGNS, SHAPE_AND_COLOUR, WARNING_SIGNS } from "./warning-and-regulatory";
import { INFORMATION_SIGNS, ROADWORKS_SIGNS, SPEED_LIMIT_SIGNS } from "./information-speed-roadworks";
import {
  ASIAN_HIGHWAY_SIGNS,
  EXPRESSWAY_SIGNS,
  FEDERAL_DIRECTION_SIGNS,
  MOTORCYCLE_LANE_SIGNS,
  OLD_EXPRESSWAY_SIGNS,
  OLD_FEDERAL_SIGNS,
  ROUTE_SHIELDS,
} from "./routes-and-expressways";
import {
  BORDER_SIGNS,
  INSTITUTION_SIGNS,
  ROAD_LINE_SIGNS,
  TOURIST_SIGNS,
  TRAFFIC_LIGHT_SIGNS,
  WEIGHING_AND_ROAD_NAME_SIGNS,
} from "./places-and-markings";

export type { SignQuizEntry } from "./types";

export const SIGN_QUIZ_ENTRIES: SignQuizEntries = {
  ...SHAPE_AND_COLOUR,
  ...WARNING_SIGNS,
  ...PROHIBITION_AND_MANDATORY_SIGNS,
  ...INFORMATION_SIGNS,
  ...SPEED_LIMIT_SIGNS,
  ...ROADWORKS_SIGNS,
  ...ROUTE_SHIELDS,
  ...EXPRESSWAY_SIGNS,
  ...OLD_EXPRESSWAY_SIGNS,
  ...MOTORCYCLE_LANE_SIGNS,
  ...FEDERAL_DIRECTION_SIGNS,
  ...OLD_FEDERAL_SIGNS,
  ...ASIAN_HIGHWAY_SIGNS,
  ...BORDER_SIGNS,
  ...INSTITUTION_SIGNS,
  ...TOURIST_SIGNS,
  ...WEIGHING_AND_ROAD_NAME_SIGNS,
  ...TRAFFIC_LIGHT_SIGNS,
  ...ROAD_LINE_SIGNS,
};

export function signQuizEntryFor(src: string): SignQuizEntry | undefined {
  return SIGN_QUIZ_ENTRIES[src];
}
