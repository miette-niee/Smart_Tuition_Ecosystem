import type { LevelSeed } from "./it-programme-curriculum";

export const CAR_PLATES_LEVEL: LevelSeed = {
  name: "Vehicle Registration Plates",
  description:
    "Before you learn the signs, learn to read the vehicles around you — the state a plate was registered in, and what its colour scheme tells you about the vehicle.",
  modules: [
    {
      name: "Reading a Malaysian Car Plate",
      lessons: [
        {
          title: "State Prefix Letters",
          body:
            "Every private vehicle registered in Malaysia carries a plate starting with one or two letters that identify the state (or federal territory) it was first registered in — separate from the road route-number letters you'll see on signs.\n\n" +
            "Knowing these at a glance helps you recognise where another driver is from, which is useful context on the road (a driver unfamiliar with local junctions, for instance) and is a common question in the KPP theory test.\n\n" +
            "A: Perak · B: Selangor · C: Pahang · D: Kelantan · F: Putrajaya · J: Johor · K: Kedah · M: Malacca · N: Negeri Sembilan · P: Penang · Q: Sarawak · R: Perlis · SA/SB/SD/SE/SG: Sabah · T: Terengganu · V/W and their variants: Kuala Lumpur.\n\n" +
            "A few letters are reserved rather than state-based — Z is for armed forces vehicles, and diplomatic and government vehicles follow their own separate colour scheme instead of a state letter.",
        },
        {
          title: "Plate Colour Schemes & State Prefixes",
          body:
            "The letters tell you the state; the colour scheme tells you the category of vehicle. Both are worth reading together — a black-on-yellow trade plate or a white-on-red diplomatic plate changes what you should expect from that vehicle's behaviour on the road.\n\n" +
            "Below is the colour scheme reference, followed by the full list of state prefix letters.",
        },
      ],
    },
  ],
};
