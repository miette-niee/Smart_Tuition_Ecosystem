import type { ModuleSeed } from "./it-programme-curriculum";
import {
  SPEED_LIMIT_SIGN_GALLERY,
  CONSTRUCTION_SIGN_GALLERY,
  ROUTE_SHIELD_GALLERY,
  EXPRESSWAY_SIGN_GALLERY,
  OLD_EXPRESSWAY_SIGN_GALLERY,
  MOTORCYCLE_LANE_SIGN_GALLERY,
  FEDERAL_ROAD_SIGN_GALLERY,
  OLD_FEDERAL_ROAD_SIGN_GALLERY,
  ASIAN_HIGHWAY_SIGN_GALLERY,
  BORDER_SIGN_GALLERY,
  INSTITUTION_SIGN_GALLERY,
  TOURIST_DESTINATION_SIGN_GALLERY,
  FACILITY_SIGN_GALLERY,
  TRAFFIC_LIGHT_GALLERY,
} from "./road-sign-gallery";

export const MORE_ROAD_SIGNS_MODULES: ModuleSeed[] = [
    {
      name: "Speed, Roadworks & Route Shields",
      lessons: [
        {
          title: "Speed Limit Signs",
          body:
            "A speed limit sign is a white circle with a red border and the limit in black. It is a mandatory limit, not a suggestion — the number is the fastest you may legally go in good conditions, not a target.\n\n" +
            "Some variants remind you of the limit, mark a school zone, or mark the start and end of a speed camera (AES) zone. Treat all of them the same way: check your speedometer, not your sense of how fast you're going.",
          images: SPEED_LIMIT_SIGN_GALLERY,
        },
        {
          title: "Roadworks & Detours",
          body:
            "Roadworks signs are orange and black, usually diamond-shaped on a rectangular board. They mark a temporary condition — a closed lane, a detour, a narrower road — that will be removed once the work is finished.\n\n" +
            "Because the hazard is temporary and often set up in a hurry, treat every one of these as a fresh situation: slow down, expect workers and machinery close to your lane, and follow detour arrows exactly rather than relying on what you remember from the last time you drove this road.\n\n" +
            "Below is the full set you'll see at a Malaysian roadworks site, from the warning boards to the courtesy notices asking for your patience.",
          images: CONSTRUCTION_SIGN_GALLERY,
        },
        {
          title: "Route Number Shields",
          body:
            "Every numbered road in Malaysia carries a shield that tells you what kind of road it is before you even read the number. Federal roads use plain numbers, state roads use a letter matching the state, expressways use an E-prefix, and service roads and local authority roads have their own shields.\n\n" +
            "Recognising the shield shape and colour at a glance helps you confirm you're on the road you think you're on, especially when following directions given by route number.",
          images: ROUTE_SHIELD_GALLERY,
        },
      ],
    },
    {
      name: "Signs for Highways & Long-Distance Driving",
      lessons: [
        {
          title: "Expressway Signs",
          body:
            "Expressway signs have a green background — if a sign is guiding you toward an expressway rather than sitting on one, it will be blue with a green box instead.\n\n" +
            "This is the largest single family of signs you'll meet: exits and interchanges, toll plazas and payment lanes, distance and kilometre markers, rest and service areas (R&R) and laybys, tunnels, and emergency SOS points. Most exist to help you plan a lane change well before you need it — expressway traffic moves fast, so read the sign, not the exit itself.",
          images: EXPRESSWAY_SIGN_GALLERY,
        },
        {
          title: "Older Expressway Sign Formats",
          body:
            "These are outdated expressway sign designs that have mostly been replaced, including transit ticket and card signs from ticket-based toll systems no longer in use. You may still see a few of them on older stretches of road, so it's worth recognising them even though they're being phased out.",
          images: OLD_EXPRESSWAY_SIGN_GALLERY,
        },
        {
          title: "Motorcycle Lane Signs",
          body:
            "Malaysia's motorcycle lanes run alongside many federal roads and expressways, and are marked with their own blue signage — entrances, direction signs, and rain shelters built specifically for motorcyclists to pull in during a downpour.",
          images: MOTORCYCLE_LANE_SIGN_GALLERY,
        },
        {
          title: "Directions on Federal & State Roads",
          body:
            "Off the expressway network, federal, state, and municipal roads use their own directional signage: intersection and roundabout signs with exit numbers, distance signs naming the road ahead, milestones, and gantry signs over the road naming the route.\n\n" +
            "These carry the same planning logic as expressway signs — read them early enough to choose the correct lane before the junction, not at it.",
          images: FEDERAL_ROAD_SIGN_GALLERY,
        },
        {
          title: "Older Federal Road Sign Formats",
          body:
            "Older directional sign designs for federal and trunk roads, mostly superseded by the current format but still visible in places.",
          images: OLD_FEDERAL_ROAD_SIGN_GALLERY,
        },
        {
          title: "Asian Highway Route Signs",
          body:
            "Some Malaysian expressways and federal roads are also part of the Asian Highway Network, an international route system connecting Malaysia to neighbouring countries. Where this applies, you'll see the Asian Highway shield alongside the usual Malaysian route number.",
          images: ASIAN_HIGHWAY_SIGN_GALLERY,
        },
      ],
    },
    {
      name: "Borders, Facilities & Destinations",
      lessons: [
        {
          title: "Border & Boundary Signs",
          body:
            "Malaysia marks the boundary between countries, states, and districts with colour-coded signs — green for international and state borders, blue for district boundaries. A related set marks where one road authority's or highway concessionaire's maintenance responsibility ends and another's begins.",
          images: BORDER_SIGN_GALLERY,
        },
        {
          title: "Institution & Building Signs",
          body:
            "These direction signs point toward specific institutions and places — hospitals, hotels, universities, government buildings, industrial areas, and residential townships — rather than toward a road or route number.",
          images: INSTITUTION_SIGN_GALLERY,
        },
        {
          title: "Tourist Destination Signs",
          body:
            "Maroon signs with white and black icons mark recreational and tourist spots along the road — waterfalls, camping and swimming areas, and fishing spots — usually with a distance shown before the turn-off itself.",
          images: TOURIST_DESTINATION_SIGN_GALLERY,
        },
        {
          title: "Weighing Bridge & Road Name Signs",
          body:
            "Weighing bridge signs mark where heavy vehicles are checked for compliance, often alongside a Road Transport Department (JPJ) enforcement station. Road name signs vary widely in colour and style from one local authority to the next, so recognise them by what they say rather than a fixed design.",
          images: FACILITY_SIGN_GALLERY,
        },
        {
          title: "Traffic Light Codes",
          body:
            "Malaysian traffic lights follow the standard red–amber–green sequence. Red means stop, amber means prepare to stop unless it's unsafe to do so, and green means go if the junction ahead is clear. Some junctions use older light arrangements that are being phased out — recognise these too, since they still control real traffic.",
          images: TRAFFIC_LIGHT_GALLERY,
        },
      ],
    },
];

