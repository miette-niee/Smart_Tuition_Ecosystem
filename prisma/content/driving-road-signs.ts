import type { LevelSeed } from "./it-programme-curriculum";
import { SIGN_FINAL_TEST } from "../../src/content/sign-quiz/final-test";
import {
  WARNING_SIGN_GALLERY,
  PROHIBITION_SIGN_GALLERY,
  MANDATORY_SIGN_GALLERY,
  INFORMATION_SIGN_GALLERY,
  LINES_ALONG_THE_ROAD_GALLERY,
  LINES_ACROSS_THE_ROAD_GALLERY,
} from "./road-sign-gallery";
import { MORE_ROAD_SIGNS_MODULES } from "./driving-more-signs";

export const ROAD_SIGNS_LEVEL: LevelSeed = {
  name: "Road Signs",
  description: "The sign families you must recognise on sight, from the four core shapes to expressway and facility signage.",
  modules: [
    {
      name: "Reading a Sign by Shape and Colour",
      lessons: [
        {
          title: "Shape and Colour Come First",
          body:
            "You will often read a sign before you are close enough to make out the symbol on it. That is why Malaysian road signs are built so the shape and the colour already tell you what kind of instruction is coming.\n\n" +
            "Four families cover almost everything you will meet:\n\n" +
            "Yellow diamond — a warning. Something ahead needs care.\n" +
            "White circle with a red border — a prohibition. Something is not allowed.\n" +
            "Blue circle — a mandatory instruction. Something you must do.\n" +
            "Rectangle — information or direction. Where things are, and how far.\n\n" +
            "Learn the four and you can classify a sign correctly even when the symbol is still unclear at distance.",
          images: [
            {
              src: "/signboard/warning-diamond-sign.svg",
              title: "Warning sign",
              description:
                "Yellow diamond, black border, black symbol. Warns of a hazard ahead — a bend, crossing, or narrowing road. It never gives an instruction; it tells you to slow down and stay alert until the hazard has passed.",
            },
            {
              src: "/signboard/white-circle-red-border-sign.png",
              title: "Prohibition sign — No Entry",
              description:
                "Red circle with a white bar. Forbids entry to a road or lane in that direction — most prohibition signs are white with a red border and bar, but this one, along with the octagonal Stop sign, is red for extra visibility because it matters more than any other sign.",
            },
            {
              src: "/signboard/blue-circle.png",
              title: "Mandatory sign",
              description:
                "Solid blue circle with a white symbol. Gives an instruction you must follow, not an option — here, keep right of the divider ahead. Other mandatory signs cover a required turn, a minimum speed, or a lane reserved for a class of vehicle.",
            },
            {
              src: "/signboard/rectangle-sign.png",
              title: "Direction sign",
              description:
                "Rectangular, colour-coded by road class — green for an expressway, blue for a federal or state road. Carries no obligation; it exists so you can plan your lane and turn well before the junction.",
            },
          ],
        },
        {
          title: "Warning Signs",
          body:
            "A warning sign is an amber or yellow diamond with a black border and a black symbol. It never tells you to do something. It tells you a hazard is coming and leaves the response to you.\n\n" +
            "The correct response is almost always the same. Ease off, cover the brake, and give yourself more space than usual until you can see that the hazard has passed.\n\n" +
            "Below is every warning sign in current use, so you can recognise the specific hazard, not just the shape.",
          images: WARNING_SIGN_GALLERY,
        },
        {
          title: "Prohibition and Mandatory Signs",
          body:
            "Both are circles, and the colour separates them.\n\n" +
            "Prohibition signs are a white circle with a thick red border. The symbol inside shows what is forbidden. A red bar across the face reinforces it. No entry is a red circle with a single white horizontal bar. Others forbid overtaking, U-turns, parking, or entry by a class of vehicle.\n\n" +
            "Two prohibitions break the circle rule because they matter more than any other sign, and their shapes are unique so they can be recognised even from behind or when dirty. BERHENTI is a red octagon and means a complete stop, wheels stationary, every time. BERI LALUAN is a white downward triangle with a red border and means give way, stopping if that is what giving way requires.\n\n" +
            "Mandatory signs are a solid blue circle with a white symbol. These are instructions you must follow, not options. Turn left ahead, keep left, a minimum speed, a lane reserved for a particular vehicle.\n\n" +
            "Below are the individual prohibition signs, followed by the mandatory signs.",
          images: [...PROHIBITION_SIGN_GALLERY, ...MANDATORY_SIGN_GALLERY],
        },
        {
          title: "Information and Direction Signs",
          body:
            "Information and direction signs are rectangular, and the background colour tells you what class of road you are being directed onto.\n\n" +
            "Green with white lettering is an expressway. Blue is a federal or state road. Brown is used for tourist and heritage destinations.\n\n" +
            "These signs never carry an obligation. They exist so you can plan the manoeuvre early instead of making a late decision at the junction itself. Read them as far ahead as you can and get into the correct lane before the exit, not at it.\n\n" +
            "Below are the common information signs you will see marking facilities and services along the road.",
          images: INFORMATION_SIGN_GALLERY,
        },
      ],
    },
    ...MORE_ROAD_SIGNS_MODULES,
  ],
};

export const ROAD_MARKINGS_LEVEL: LevelSeed = {
  name: "Road Markings",
  description: "The lines painted on the road carry the same legal force as a sign — this is how to read them.",
  modules: [
    {
      name: "Road Markings",
      lessons: [
        {
          title: "Lines Along the Road",
          body:
            "🛣️ A painted line carries the same legal force as a sign, and it is the instruction you will see most often.\n\n" +
            "🟢 A single broken white line divides the flow. You may cross it to overtake when the road ahead is clear and it is safe.\n\n" +
            "🔴 A single solid white line means do not cross. No overtaking.\n\n" +
            "⛔ A double solid white line means neither direction may cross. Treat it as a wall.\n\n" +
            "🔀 One solid line beside one broken line applies to each side separately. If the line nearer you is broken you may cross when safe. If the line nearer you is solid you may not, even though oncoming traffic can.\n\n" +
            "🚫 Hatched or chevron markings bounded by a solid line are not a lane. Keep out of them.",
          images: LINES_ALONG_THE_ROAD_GALLERY,
        },
        {
          title: "Lines Across the Road, and Boxes",
          body:
            "🛑 A solid line drawn across your lane is a stop line. At a BERHENTI sign or a red light, stop behind it, not on it.\n\n" +
            "⚠️ A pair of broken lines across your lane is a give way line. Slow, look, and proceed only when the road is clear.\n\n" +
            "🚶 A zebra crossing is white bars across the carriageway. Pedestrians on it have priority. Do not overtake as you approach one.\n\n" +
            "🟨 A yellow box junction is a criss-crossed yellow square at a busy junction. Do not enter it unless your exit is already clear. The rule exists so a queue on your side cannot block the traffic crossing it.",
          images: LINES_ACROSS_THE_ROAD_GALLERY,
        },
      ],
    },
  ],
};

export const ROAD_SIGNS_TEST_LEVEL: LevelSeed = {
  name: "Test Yourself",
  description: "A final check on everything covered across road signs and road markings.",
  modules: [
    {
      name: "Check Yourself",
      lessons: [
        {
          title: SIGN_FINAL_TEST.lessonTitle,
          body:
            `One final test across everything in Road Signs and Road Markings — ${SIGN_FINAL_TEST.questionCount} questions drawn at random from every sign and marking in the course, all mixed together.\n\n` +
            "Each question shows a sign or marking and asks what it means. You get 15 seconds per question, and a fresh random set every time you take it, so no two attempts are the same.\n\n" +
            "Pick Easy, Medium or Hard before you start. Hard uses answers written to sound right for that exact sign — read carefully. Score more than half to complete the course.",
        },
      ],
    },
  ],
};
