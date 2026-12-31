import type { LevelSeed } from "./it-programme-curriculum";
import { CAR_PLATES_LEVEL } from "./driving-car-plates";
import { ROAD_SIGNS_LEVEL, ROAD_MARKINGS_LEVEL, ROAD_SIGNS_TEST_LEVEL } from "./driving-road-signs";

const COLOUR_BLIND_TEST_LEVEL: LevelSeed = {
  name: "Colour Blind Test",
  description: "A screening check before the KPP theory sections — confirms you can read colours the way road signs and signals rely on.",
  modules: [
    {
      name: "Colour Blind Test",
      lessons: [
        {
          title: "Colour Blind Test",
          body:
            "Before the KPP theory sections, JPJ requires a colour-vision check — road signs, traffic lights and vehicle plates all depend on telling colours apart correctly.\n\n" +
            "Why this matters: misreading a red light as green, missing a coloured warning sign, or misreading a plate at a checkpoint can put you and others at risk. A quick, honest check now is far better than finding out on the road.\n\n" +
            "If you find several of these hard to tell apart, that can be a sign of colour vision deficiency (colour blindness). This doesn't automatically stop you from driving, but you should see an eye doctor (ophthalmologist or optometrist) for a proper diagnosis — they can advise on corrective lenses or other options where needed.\n\n" +
            "Each image below hides a number, shape, plate, or colour. Pick the option that matches what you see, then submit to get your score.",
        },
      ],
    },
  ],
};

export const DRIVING_PROGRAMME_CURRICULUM: LevelSeed[] = [
  CAR_PLATES_LEVEL,
  ROAD_SIGNS_LEVEL,
  ROAD_MARKINGS_LEVEL,
  COLOUR_BLIND_TEST_LEVEL,
  ROAD_SIGNS_TEST_LEVEL,
];
