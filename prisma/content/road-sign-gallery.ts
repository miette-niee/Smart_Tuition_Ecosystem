import manifest from "../../public/signboard/manifest.json";
import type { LessonImageSeed } from "./it-programme-curriculum";

interface ManifestRow {
  row_idx: number;
  file: string;
  image_description: string | null;
  road_sign_type: string;
  road_sign_description: string;
  source_url: string;
}

const ROWS = manifest as ManifestRow[];

const MINOR_WORDS = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "in", "of", "on", "or", "the", "to", "with"]);

function titleCase(text: string): string {
  return text
    .split(" ")
    .map((word, index) => {
      if (word === "") return word;
      // Preserve all-caps acronyms/abbreviations (e.g. "AWAS", "JKR", "ATM").
      if (word === word.toUpperCase() && /[A-Z]/.test(word)) return word;
      const lower = word.toLowerCase();
      if (index > 0 && MINOR_WORDS.has(lower)) return lower;
      return lower.replace(/(^|[([/-])([a-z])/g, (_match, boundary, letter) => boundary + letter.toUpperCase());
    })
    .join(" ");
}

/**
 * The dataset's own `image_description` is a scrape of Wikipedia captions —
 * useful as raw material, but not always a name you'd put on a lesson card:
 * some are missing, some carry a "(Option 1)" dataset-only qualifier, some
 * are a full sentence rather than a name. These overrides give the sign its
 * proper, concise name; everything not listed here falls back to
 * title-casing the raw description (splitting off anything after the first
 * comma as extra detail folded into the description instead).
 */
const NAME_OVERRIDES: Record<number, string> = {
  11: "General Caution",
  12: "General Caution",
  20: "Staggered Junction (Near Right Closed)",
  21: "Staggered Junction (Near Left Closed)",
  22: "Staggered Junction (Far Right Closed)",
  23: "Staggered Junction (Far Left Closed)",
  33: "Pass Either Side",
  37: "Downhill Slope (10% Gradient)",
  38: "Uphill Slope (10% Gradient)",
  42: "Reduced Speed Limit Ahead",
  43: "Heavy Vehicles Keep Left",
  44: "Keep Left Except to Overtake",
  53: "Weight Limit (8 Tonnes)",
  56: "No Motorcycles",
  57: "No Heavy Vehicles",
  58: "No Bicycles or Tricycles",
  59: "No Slow-Moving Vehicles",
  60: "No Bicycles",
  63: "No Horns",
  65: "School Crossing Stop",
  67: "No Overtaking by Heavy Vehicles",
  68: "No Lorries or Buses in Right Lane",
  73: "Designated Vehicles Only",
  75: "Straight Ahead Only",
  76: "Cargo Bicycle Lane",
  77: "Motorcycle Lane",
  78: "Trishaw Lane",
  79: "Pass Either Side",
  80: "Bicycle Lane (With Info Panel)",
  127: "Hospital",
  128: "Hospital",
  130: "U-Turn Point",
  131: "P-Turn Point",
  132: "Layby (Rest Stop)",
  133: "Rest and Service Area (Expressway)",
  134: "Rest and Service Area (Federal Road)",
  138: "Disabled Parking (OKU)",
  146: "Wakaf (Rest Shelter)",
  150: "Touch 'n Go Reload",
  92: "Construction Works Ahead (Customisable)",
  93: "Construction Works Ahead (With Apology)",
  107: "Detour Ahead (With Distance)",
  124: "Double Arrow (Construction)",
  180: "Toll Plaza — ETC Only (Historical)",
  184: "Toll Rates List (ETC Only)",
  185: "Motorcycle Entry Lane (Expressway)",
  229: "Old Next Parking / R&R Sign (Variant)",
  345: "Highway Maintenance Boundary (PLUS Berhad)",
  346: "Highway Maintenance Boundary (E1)",
  347: "Highway Maintenance Boundary (E2)",
  308: "Centre Line (Urban / Residential Roads)",
  309: "Centre Line (Federal Roads)",
  310: "Solid Centre Line — No Overtaking",
  311: "Centre Line — Your Side May Overtake",
  312: "Centre Line — Your Side May Not Overtake",
  313: "Standard Edge Line",
  314: "Edge Line — No Parking",
  315: "Edge Line — Opening",
  316: "Edge Line — No Stopping or Parking",
  317: "Lane Divider (JKR R5)",
  318: "Lane Divider (JKR R6)",
  319: "Lane Divider — Overtaking Discouraged",
  320: "Straight Arrow",
  321: "Straight or Left Arrow",
  322: "Straight or Right Arrow",
  323: "Left Turn Arrow",
  324: "Right Turn Arrow",
  325: "Left or Right Turn Arrow",
  326: "Straight, Left or Right Arrow",
  327: "U-Turn Arrow",
  328: "Junction Direction Lettering",
  329: "Junction Direction Lettering (With Route Code)",
  330: "AWAS (Caution) Lettering",
  331: "PERLAHAN (Slow Down) Lettering",
  332: "Bus Lane Divider",
  333: "Bus Stop Box",
  334: "Taxi Stand Box",
  335: "Give Way Lettering",
  336: "Transverse Rumble Strip",
  337: "Shoulder Rumble Strips",
  338: "Touch 'n Go Lane Marker",
  339: "SmartTAG Lane Marker",
  340: "RFID (MyRFID) Lane Marker",
};

/** Fully custom description, for signs a keyword rule can't phrase well. */
const DESCRIPTION_OVERRIDES: Record<number, string> = {
  20: "The road ahead has two close junctions. Do not enter the first junction on the right — it is closed to traffic.",
  21: "The road ahead has two close junctions. Do not enter the first junction on the left — it is closed to traffic.",
  22: "The road ahead has two close junctions. Do not enter the second (far) junction on the right — it is closed to traffic.",
  23: "The road ahead has two close junctions. Do not enter the second (far) junction on the left — it is closed to traffic.",
  33: "An obstruction sits in the middle of the road. You may pass on either side of it.",
  37: "The road drops steeply at a 10% gradient. Change to a lower gear and control your speed with the engine, not just the brakes.",
  38: "The road climbs steeply at a 10% gradient. Change to a lower gear so you keep enough power to climb safely.",
  42: "A lower speed limit starts here. Slow down to the limit shown before you reach it.",
  43: "Heavy vehicles must keep to the left lane here.",
  44: "Keep to the left lane, moving right only when overtaking.",
  53: "Vehicles weighing more than 8 tonnes are not allowed to enter this road.",
  56: "Motorcycles are not allowed on this road.",
  57: "Heavy vehicles are not allowed on this road.",
  58: "Bicycles and tricycles are not allowed on this road.",
  59: "Vehicles that cannot keep up with normal traffic speed are not allowed on this road.",
  60: "Bicycles are not allowed on this road.",
  63: "Sounding your horn is not allowed in this area.",
  65: "Stop here — children may be crossing near a school.",
  67: "Heavy vehicles are not allowed to overtake here.",
  68: "Lorries and buses are not allowed to use the right-hand lane.",
  73: "Only the vehicle types pictured on the sign may use this road or lane.",
  75: "You must continue straight ahead — turning here is not allowed.",
  76: "This lane is reserved for cargo bicycles.",
  77: "This lane is reserved for motorcycles.",
  78: "This lane is reserved for trishaws.",
  79: "An obstruction sits ahead. You may pass on either side of it.",
  80: "This lane is reserved for bicycles — check the attached panel for any extra conditions.",
  127: "Marks the location of a hospital or first-aid post.",
  128: "Marks the location of a hospital or first-aid post.",
  130: "Marks a point ahead where a U-turn is possible.",
  131: "Marks a P-turn — a loop used to turn back without crossing oncoming traffic.",
  132: "Marks a layby where you can safely pull off the road to stop.",
  133: "Marks a rest and service area on the expressway ahead.",
  134: "Marks a rest and service area on this federal or trunk road ahead.",
  138: "Marks parking reserved for disabled drivers (OKU).",
  146: "Marks a wakaf — a small public rest shelter.",
  150: "Marks a point where you can top up or purchase a Touch 'n Go card.",
  308: "The default centre line on urban and residential roads — a broken line. You may cross it to overtake when the road ahead is clear.",
  309: "The default centre line on federal roads — a broken line. You may cross it to overtake when the road ahead is clear.",
  310: "A solid centre line. Overtaking is not allowed from either direction — treat it as a wall.",
  311: "A broken line on your side, solid on the other. You may overtake with care; oncoming traffic may not cross to overtake you.",
  312: "A solid line on your side, broken on the other. You may not overtake; oncoming traffic may cross to overtake.",
  313: "The standard line marking the edge of the carriageway. Keep inside it.",
  314: "Marks a stretch of roadside where parking is not allowed.",
  315: "A break in the edge line for a driveway, entrance, or side road joining the carriageway.",
  316: "Marks a stretch of roadside where you may not stop or park, even briefly.",
  317: "The standard broken line dividing lanes travelling the same direction on highways and urban or residential roads.",
  318: "The standard broken line dividing lanes travelling the same direction on highways and federal roads.",
  319: "Marks lanes where changing lanes or overtaking is discouraged, though not strictly forbidden.",
  320: "Painted in a lane that must go straight ahead at the junction.",
  321: "Painted in a lane that may go straight ahead or turn left.",
  322: "Painted in a lane that may go straight ahead or turn right.",
  323: "Painted in a lane reserved for turning left.",
  324: "Painted in a lane reserved for turning right.",
  325: "Painted in a lane that may turn left or right.",
  326: "Painted in a lane that may go straight ahead, turn left, or turn right.",
  327: "Painted in a lane where a U-turn is allowed.",
  328: "Lettering and an arrow ahead of a junction, naming the road or direction you are approaching.",
  329: "Lettering, an arrow, and a route code ahead of a junction, naming the road and route you are approaching.",
  330: 'Painted lettering meaning "caution" — a hazard is ahead, so slow down and pay attention.',
  331: 'Painted lettering meaning "slow down" — reduce your speed here.',
  332: "Marks a lane reserved for buses.",
  333: "A marked box on the road reserved for buses to stop and pick up passengers.",
  334: "A marked box on the road reserved for taxis waiting for passengers.",
  335: "Painted lettering at a give-way line, telling you to slow down and let other traffic go first.",
  336: "Raised strips laid across the lane before a junction, toll plaza, or hazard — you will feel and hear them as a cue to slow down.",
  337: "Raised strips along the road shoulder that alert you if you drift off the carriageway.",
  338: "Marks a lane at a toll plaza reserved for Touch 'n Go card payment.",
  339: "Marks a lane at a toll plaza reserved for SmartTAG payment.",
  340: "Marks a lane at a toll plaza reserved for RFID (MyRFID) payment.",
};

function splitNameAndDetail(row: ManifestRow): { name: string; detail: string | null } {
  const override = NAME_OVERRIDES[row.row_idx];
  if (override) return { name: override, detail: null };
  if (!row.image_description) return { name: "Road Sign", detail: null };
  const [first, ...rest] = row.image_description.split(",");
  return { name: titleCase(first), detail: rest.length > 0 ? rest.join(",").trim() : null };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function explainWarning(name: string, detail: string | null): string {
  if (detail) return `${capitalize(detail)}. Slow down and drive carefully until you are past it.`;
  const t = name.toLowerCase();
  if (t.includes("curve") || t.includes("winding")) return "The road bends here. Ease off the accelerator and take the bend at a safe, steady speed.";
  if (t.includes("junction") || t.includes("intersection") || t.includes("crossroad") || t.includes("merging"))
    return "Traffic may be entering from another direction. Slow down and be ready to give way.";
  if (t.includes("narrow")) return "The road narrows ahead. Slow down and keep clear of oncoming traffic.";
  if (t.includes("children") || t.includes("school")) return "Children may be nearby. Slow down and watch for them crossing.";
  if (t.includes("handicap")) return "Disabled pedestrians may be crossing. Slow down and be ready to stop.";
  if (t.includes("landslide")) return "The slope beside the road may give way. Watch for debris and drive with extra care.";
  if (t.includes("railroad") || t.includes("railway")) return "A railway crossing is ahead. Slow down and be ready to stop for a train.";
  if (t.includes("gradient") || t.includes("slope") || t.includes("downhill") || t.includes("uphill"))
    return "The road changes gradient here. Adjust your gear and speed for the slope.";
  if (t.includes("bridge")) return "A narrow bridge is ahead. Slow down and give way if oncoming traffic cannot pass at the same time.";
  if (t.includes("two-way")) return "You are entering a two-way stretch of road. Keep left and watch for oncoming traffic.";
  if (t.includes("traffic signals")) return "Traffic lights are ahead. Be ready to stop if they are red.";
  if (t.includes("roundabout")) return "A roundabout is ahead. Slow down and give way to traffic already on it.";
  if (t.includes("obstacle")) return "There is an obstacle on the road ahead. Slow down and be ready to steer around it safely.";
  if (t.includes("t-junction")) return "The road ends ahead in a T-junction. Slow down and prepare to turn left or right.";
  if (t.includes("fog")) return "This area is prone to fog. Slow down, use your fog lights or low beam, and increase your following distance.";
  if (t.includes("voltage")) return "High-voltage power lines or equipment are nearby. Keep clear and do not stop underneath them.";
  if (t.includes("reduce speed")) return "Slow down now — conditions ahead require a lower speed.";
  if (t.includes("stop sign ahead")) return "A Stop sign is coming up. Begin slowing down so you can stop fully when you reach it.";
  if (t.includes("yield sign ahead")) return "A Give Way sign is coming up. Begin slowing down so you can give way when you reach it.";
  if (t.includes("stacked") || t.includes("staggered")) return "Two junctions sit close together here. Slow down and check which one applies to you.";
  if (t.includes("tunnel")) return "A height-restricted tunnel is ahead. Check your vehicle's height before entering.";
  return "A hazard is ahead. Slow down and drive with extra care until you are past it.";
}

function explainProhibition(name: string, detail: string | null): string {
  const t = name.toLowerCase();
  if (t === "stop sign") return "Stop completely. Wait until the road is clear before you move again.";
  if (t === "yield") return "Slow down and let other traffic go first. Stop if you need to.";
  if (t === "no entry") return "Vehicles are not allowed to enter this road from this direction.";
  if (t === "no left turn") return "Turning left here is not allowed.";
  if (t === "no right turn") return "Turning right here is not allowed.";
  if (t === "no u-turn") return "Making a U-turn here is not allowed.";
  if (t === "no overtaking") return "Overtaking other vehicles is not allowed on this stretch of road.";
  if (t === "no parking") return "Stopping and leaving your vehicle here is not allowed.";
  if (t === "no stopping") return "Stopping your vehicle here, even briefly, is not allowed.";
  if (t === "width limit" || t === "road width limit") return "Vehicles wider than the width shown are not allowed to pass.";
  if (t.startsWith("height limit"))
    return detail ? `${capitalize(detail)}. Vehicles taller than the height shown are not allowed to pass.` : "Vehicles taller than the height shown are not allowed to pass.";
  if (detail) return `${capitalize(detail)}. You are not allowed to do this here.`;
  return "You are not allowed to do this here.";
}

function explainMandatory(name: string, detail: string | null): string {
  const t = name.toLowerCase();
  if (t === "turn left") return "You must turn left here.";
  if (t === "turn right") return "You must turn right here.";
  if (t === "keep left") return "You must keep to the left of the divider or obstruction ahead.";
  if (t === "keep right") return "You must keep to the right of the divider or obstruction ahead.";
  if (t === "bicycle lane") return "This lane is reserved for bicycles.";
  if (t === "one way street") return "Traffic on this street may only travel in the direction shown.";
  if (detail) return `${capitalize(detail)}. This is a rule, not a choice.`;
  return "You must do this — it is a rule, not a choice.";
}

function explainInformation(name: string): string {
  const t = name.toLowerCase();
  if (t === "no through road") return "The road ahead does not connect through — it ends without an exit.";
  if (t.includes("bus stop")) return "Marks where buses stop to pick up and drop off passengers.";
  if (t.includes("truck stop")) return "Marks a stop reserved for trucks and lorries.";
  if (t.includes("restaurant")) return "Marks the location of a restaurant or food outlet.";
  if (t.includes("toilet")) return "Marks the location of public toilets.";
  if (t.includes("petrol")) return "Marks the location of a petrol station.";
  if (t.includes("surau") || t.includes("mosque")) return "Marks the location of a surau or mosque.";
  if (t.includes("jetty")) return "Marks the location of a jetty.";
  if (t.includes("pier")) return "Marks the location of a pier.";
  if (t.includes("telephone")) return "Marks the location of an emergency telephone.";
  if (t === "parking") return "Marks an area where you may park.";
  if (t.includes("information centre")) return "Marks the location of an information centre.";
  if (t.includes("repair shop")) return "Marks the location of a vehicle repair shop.";
  if (t === "atm") return "Marks the location of an ATM.";
  if (t.includes("money changer")) return "Marks the location of a money changer.";
  if (t.includes("wi-fi")) return "Marks an area with free Wi-Fi access.";
  if (t.includes("airport")) return "Marks the direction of the airport.";
  if (t.includes("university")) return "Marks the direction of a university.";
  return "Shows there is one nearby.";
}

function gallery(
  roadSignType: string,
  explain: (name: string, detail: string | null) => string,
): LessonImageSeed[] {
  return ROWS.filter((row) => row.road_sign_type === roadSignType).map((row) => {
    const { name, detail } = splitNameAndDetail(row);
    const description = DESCRIPTION_OVERRIDES[row.row_idx] ?? explain(name, detail);
    return {
      src: `/${row.file}`,
      title: name,
      description,
    };
  });
}

export const WARNING_SIGN_GALLERY = gallery("Warning sign", explainWarning);
export const PROHIBITION_SIGN_GALLERY = gallery("Prohibition sign", explainProhibition);
export const MANDATORY_SIGN_GALLERY = gallery("Mandatory sign", explainMandatory);
export const INFORMATION_SIGN_GALLERY = gallery("Information sign", explainInformation);

const explainRoadMarking = () => "A road marking you will see on Malaysian roads.";

export const LINES_ALONG_THE_ROAD_GALLERY: LessonImageSeed[] = [
  ...gallery("Road markings: Centre lines", explainRoadMarking),
  ...gallery("Road markings: Edge lines", explainRoadMarking),
  ...gallery("Road markings: Lane dividers", explainRoadMarking),
];

export const LINES_ACROSS_THE_ROAD_GALLERY: LessonImageSeed[] = [
  ...gallery("Road markings: Directional markings", explainRoadMarking),
  ...gallery("Road markings: Other types", explainRoadMarking),
];

function explainSpeedLimit(name: string): string {
  const t = name.toLowerCase();
  if (t.includes("zone ends")) return "Marks where a specific speed limit zone ends.";
  if (t.includes("zone ahead")) return "Warns that a speed limit zone begins ahead.";
  if (t.includes("reminder")) return "A reminder of the speed limit already in force here.";
  if (t.includes("school")) return "A reduced speed limit near a school — watch for children crossing.";
  if (t.includes("trap") || t.includes("aes")) return "Marks a speed camera (AES) enforcement point.";
  return "Tells you the maximum speed allowed on this stretch of road.";
}

function explainConstruction(name: string, detail: string | null): string {
  const t = name.toLowerCase();
  if (t.includes("detour")) return "Marks a temporary alternate route around roadworks.";
  if (t.includes("flagman")) return "A flagman ahead is directing traffic through the roadworks — follow their signal.";
  if (t.includes("lane closed") || t.includes("narrow")) return "Warns that a lane or the road ahead narrows because of roadworks.";
  if (t.includes("apolog") || t.includes("cooperation") || t.includes("inconvenience") || t.includes("temporary") || t.includes("customisable"))
    return "A courtesy or explanatory notice you'll see posted near roadworks.";
  if (t.includes("end of construction")) return "Marks the end of the roadworks zone — normal road rules resume.";
  if (t.includes("chevron") || t.includes("curve") || t.includes("bend")) return "Warns of a bend or diversion caused by roadworks — slow down and follow the curve.";
  if (detail) return `${capitalize(detail)}. Slow down and follow the roadworks signage until you are clear of the site.`;
  return "Marks a temporary condition at a roadworks site. Slow down and follow it until you are clear of the site.";
}

function explainRouteShield(): string {
  return "A route number shield — tells you which numbered road you are on or heading toward.";
}

function explainExpressway(name: string): string {
  const t = name.toLowerCase();
  if (t.includes("toll") || t.includes("etc") || t.includes("touch 'n go") || t.includes("smarttag") || t.includes("rfid"))
    return "Marks a toll-related lane, plaza, or payment method on the expressway.";
  if (t.includes("r&r") || t.includes("layby") || t.includes("rest and service") || t.includes("obr"))
    return "Marks a rest and service area (R&R) or layby ahead, where you can pull off to rest.";
  if (t.includes("sos") || t.includes("emergency")) return "Marks an emergency phone or SOS point along the expressway.";
  if (t.includes("exit") || t.includes("interchange") || t.includes("gantry"))
    return "Marks an upcoming exit or interchange on the expressway — get into the correct lane early.";
  if (t.includes("kilometre") || t.includes("hectometre") || t.includes("distance"))
    return "A distance marker telling you how far you have travelled or how far to the next point.";
  if (t.includes("tunnel")) return "Marks a tunnel ahead on the expressway.";
  if (t.includes("start of expressway") || t.includes("end of expressway") || t.includes("entrance to the toll"))
    return "Marks where the expressway begins or ends.";
  return "Signage you'll see while driving on a Malaysian expressway.";
}

function explainMotorcycleLane(name: string): string {
  const t = name.toLowerCase();
  if (t.includes("rain shelter")) return "Marks a rain shelter where motorcyclists can pull in during heavy rain.";
  if (t.includes("gantry") || t.includes("direction")) return "An overhead or directional sign for the motorcycle lane.";
  return "Marks a lane or entrance reserved for motorcycles.";
}

function explainFederalRoad(name: string): string {
  const t = name.toLowerCase();
  if (t.includes("milestone") || t.includes("kilometre") || t.includes("hectometre") || t.includes("places distance"))
    return "A distance marker along a federal, state, or municipal road.";
  if (t.includes("gantry")) return "An overhead gantry sign naming the road or direction ahead.";
  if (t.includes("intersection") || t.includes("roundabout") || t.includes("junction"))
    return "A directional sign at an upcoming junction or roundabout.";
  if (t.includes("emergency phone")) return "Marks an emergency phone along the road.";
  return "A directional sign you'll see on federal, state, or municipal roads.";
}

function explainAsianHighway(): string {
  return "Marks a road that is part of the Asian Highway Network, an international route system passing through Malaysia.";
}

function explainBorder(name: string): string {
  const t = name.toLowerCase();
  if (t.includes("maintenance")) return "Marks the boundary of the stretch of road maintained by a specific authority or concessionaire.";
  if (t.includes("international")) return "Marks a border crossing into a neighbouring country.";
  if (t.includes("district")) return "Marks the boundary between two districts.";
  return "Marks the boundary between two states.";
}

function explainInstitution(name: string): string {
  const t = name.toLowerCase();
  if (t.includes("hospital")) return "Directs you toward a hospital.";
  if (t.includes("hotel")) return "Directs you toward a hotel.";
  if (t.includes("university")) return "Directs you toward a university.";
  if (t.includes("golf")) return "Directs you toward a golf course.";
  if (t.includes("industrial")) return "Directs you toward an industrial area.";
  if (t.includes("government")) return "Directs you toward a government institution.";
  if (t.includes("housing") || t.includes("township")) return "Directs you toward a housing estate or township.";
  if (t.includes("commercial")) return "Directs you toward a commercial centre.";
  if (t.includes("public transportation")) return "Names a nearby public transportation stop or station.";
  if (t.includes("entering town")) return "Marks that you are entering a town or settlement.";
  if (t.includes("tourist")) return "Directs you toward a tourist destination.";
  return "Directs you toward a nearby institution or building.";
}

function explainTouristDestination(): string {
  return "Marks a nearby tourist or recreational spot.";
}

function explainFacilitySign(name: string): string {
  const t = name.toLowerCase();
  if (t.includes("weigh")) return "Marks a weighing bridge, where heavy vehicles are checked for compliance.";
  if (t.includes("jpj")) return "Marks a Road Transport Department (JPJ) enforcement station.";
  return "A road name sign — styles vary by local authority.";
}

function explainTrafficLight(): string {
  return "Shows the sequence and meaning of a Malaysian traffic light.";
}

export const SPEED_LIMIT_SIGN_GALLERY = gallery("Speed Limit sign", explainSpeedLimit);
export const CONSTRUCTION_SIGN_GALLERY = gallery("Construction/Temporary sign", explainConstruction);
export const ROUTE_SHIELD_GALLERY = gallery("State", explainRouteShield);

export const EXPRESSWAY_SIGN_GALLERY = gallery("Directional and distance sign: Expressway sign", explainExpressway);
export const OLD_EXPRESSWAY_SIGN_GALLERY = gallery(
  "Directional and distance sign: Expressway signs (Old format)",
  explainExpressway,
);
export const MOTORCYCLE_LANE_SIGN_GALLERY = gallery(
  "Directional and distance sign: Motorcycle lane",
  explainMotorcycleLane,
);
export const FEDERAL_ROAD_SIGN_GALLERY = gallery(
  "Directional and distance sign: Non-tolled Federal, State and Municipal Roads",
  explainFederalRoad,
);
export const OLD_FEDERAL_ROAD_SIGN_GALLERY = gallery(
  "Directional and distance sign: Non-tolled Federal, State and Municipal Roads (Old format)",
  explainFederalRoad,
);
export const ASIAN_HIGHWAY_SIGN_GALLERY = gallery("Asian Highway route sign", explainAsianHighway);

export const BORDER_SIGN_GALLERY: LessonImageSeed[] = [
  ...gallery("Border sign: International border sign", explainBorder),
  ...gallery("Border sign: State border sign", explainBorder),
  ...gallery("Border sign: District border sign", explainBorder),
  ...gallery("Highway concessionaires border limit", explainBorder),
];

export const INSTITUTION_SIGN_GALLERY = gallery("Institution and building sign", explainInstitution);
export const TOURIST_DESTINATION_SIGN_GALLERY = gallery("Tourist destination sign", explainTouristDestination);

export const FACILITY_SIGN_GALLERY: LessonImageSeed[] = [
  ...gallery("Weighing bridge sign", explainFacilitySign),
  ...gallery("Road name sign", explainFacilitySign),
];

export const TRAFFIC_LIGHT_GALLERY = gallery("Traffic Light codes", explainTrafficLight);
