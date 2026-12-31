import type { SignQuizEntries, SignQuizEntry } from "./types";

const EXPRESSWAY = "/signboard/directional-and-distance-sign-expressway-sign";
const OLD_EXPRESSWAY = "/signboard/directional-and-distance-sign-expressway-signs-old-format";
const MOTORCYCLE = "/signboard/directional-and-distance-sign-motorcycle-lane";
const FEDERAL = "/signboard/directional-and-distance-sign-non-tolled-federal-state-and-m";
const ASIAN_HIGHWAY = "/signboard/asian-highway-route-sign";

export const ROUTE_SHIELDS: SignQuizEntries = {
  "/signboard/state/000-federal-roads-route-code-shield.svg": {
    answer: "A federal route number shield — you are on a federal road maintained by JKR.",
    decoys: [
      "A state route number shield — the road is maintained by the state government.",
      "An expressway route code shield — you are on a tolled expressway.",
      "A local authority route code — the road is maintained by the local council.",
      "An Asian Highway route number — the road is part of an international network.",
    ],
  },
  "/signboard/state/001-state-roads-route-code-shield.svg": {
    answer: "A state route number shield — the road is maintained by the state government.",
    decoys: [
      "A federal route number shield — you are on a federal road maintained by JKR.",
      "An expressway route code shield — you are on a tolled expressway.",
      "A service road route code — the road runs alongside a main road.",
      "A local authority route code — the road is maintained by the local council.",
    ],
  },
  "/signboard/state/002-expressway-toll-road-route-code-shield.png": {
    answer: "An expressway route code shield — you are on or heading to a tolled expressway.",
    decoys: [
      "A federal route number shield — you are on a federal road maintained by JKR.",
      "A state route number shield — the road is maintained by the state government.",
      "An Asian Highway route number — the road is part of an international network.",
      "A toll plaza code shown at the toll booth.",
    ],
  },
  "/signboard/state/003-service-road-route-code-shield.png": {
    answer: "A service road route code — the road runs alongside a main road or expressway.",
    decoys: [
      "A federal route number shield — you are on a federal road maintained by JKR.",
      "An expressway slip road exit code.",
      "A private estate road code.",
      "A road reserved for service vehicles only.",
    ],
  },
  "/signboard/state/004-local-authority-route-code-shield.png": {
    answer: "A local authority route code — a municipal road maintained by the local council.",
    decoys: [
      "A state route number shield — the road is maintained by the state government.",
      "A federal route number shield — you are on a federal road maintained by JKR.",
      "A private road code — entry for residents only.",
      "A police district code for the area.",
    ],
  },
};

const MAINTENANCE_BORDER: SignQuizEntry = {
  answer: "Marks where one company's maintenance responsibility for the expressway starts or ends.",
  decoys: [
    "Marks the border between two states.",
    "Marks where the expressway ends — normal road rules resume.",
    "Marks the boundary of a toll zone — the fare changes here.",
    "Marks the boundary of a police district.",
  ],
};

function exitDistance(distance: string, others: string[]): SignQuizEntry {
  return {
    answer: `The exit is ${distance} ahead — plan your move into the exit lane.`,
    decoys: [
      ...others.map((other) => `The exit is ${other} ahead — plan your move into the exit lane.`),
      `The toll plaza is ${distance} ahead.`,
      `The expressway ends ${distance} ahead.`,
    ],
  };
}

function gantryInterchange(distance: string, others: string[]): SignQuizEntry {
  return {
    answer: `An overhead sign showing the expressway interchange is ${distance} ahead.`,
    decoys: [
      ...others.map((other) => `An overhead sign showing the expressway interchange is ${other} ahead.`),
      `An overhead sign showing the toll plaza is ${distance} ahead.`,
      `An overhead sign showing a lane closure ${distance} ahead.`,
    ],
  };
}

export const EXPRESSWAY_SIGNS: SignQuizEntries = {
  [`${EXPRESSWAY}/161-symbol-of-the-malaysian-expressways.svg`]: {
    answer: "The symbol marking a Malaysian expressway — a tolled, controlled-access road.",
    decoys: [
      "The symbol marking a federal trunk road.",
      "The symbol marking a road maintained by JKR.",
      "The symbol marking a road where motorcycles are not allowed.",
      "The symbol marking a road with no speed limit.",
    ],
  },
  [`${EXPRESSWAY}/162-direction-to-expressway-with-expressway-name.png`]: {
    answer: "Points the way to the named expressway.",
    decoys: [
      "Marks the end of the named expressway.",
      "Marks the toll plaza of the named expressway.",
      "Lists the exits on the named expressway.",
      "Marks the maintenance boundary of the named expressway.",
    ],
  },
  [`${EXPRESSWAY}/163-direction-to-expressway.png`]: {
    answer: "Points the way to an expressway entrance.",
    decoys: [
      "Marks the end of the expressway ahead.",
      "Marks an expressway exit ahead.",
      "Marks an expressway rest area ahead.",
      "Marks a road that runs parallel to the expressway.",
    ],
  },
  [`${EXPRESSWAY}/164-to-expressway-direction.png`]: {
    answer: "Directs you to the expressway along the route shown.",
    decoys: [
      "Directs you away from the expressway onto local roads.",
      "Marks the expressway's toll plaza ahead.",
      "Marks the start of a toll-free stretch.",
      "Marks a service road beside the expressway.",
    ],
  },
  [`${EXPRESSWAY}/165-entrance-to-the-toll-expressway-from-non-tolled-highway.png`]: {
    answer: "Marks the entrance from a non-tolled road onto a tolled expressway.",
    decoys: [
      "Marks the exit from a tolled expressway onto a non-tolled road.",
      "Marks the end of the tolled section of the expressway.",
      "Marks a toll-free stretch of the expressway.",
      "Marks the toll plaza where you pay on exit.",
    ],
  },
  [`${EXPRESSWAY}/166-white-with-black-letters-signs-for-expressway-names-of-close.png`]: {
    answer: "Names an expressway with a closed toll system — you pay by distance travelled.",
    decoys: [
      "Names an expressway with an open toll system — you pay a fixed amount at each plaza.",
      "Names an expressway with no tolls.",
      "Names an expressway that is still under construction.",
      "Names an expressway for heavy vehicles only.",
    ],
  },
  [`${EXPRESSWAY}/167-yellow-with-black-letters-signs-for-expressway-names-of-open.png`]: {
    answer: "Names an expressway with an open toll system — you pay a fixed amount at each plaza.",
    decoys: [
      "Names an expressway with a closed toll system — you pay by distance travelled.",
      "Names an expressway with no tolls.",
      "Names an expressway that is still under construction.",
      "Names an expressway under temporary maintenance.",
    ],
  },
  [`${EXPRESSWAY}/168-start-of-expressway-with-road-name-and-route-code-option-1.png`]: {
    answer: "Marks the start of the expressway, with its name and route code.",
    decoys: [
      "Marks the end of the expressway, with its name and route code.",
      "Marks the next exit on the expressway.",
      "Marks the operator's maintenance boundary.",
      "Marks the expressway's toll plaza.",
    ],
  },
  [`${EXPRESSWAY}/169-start-of-expressway-option-2.jpg`]: {
    answer: "Marks where the expressway begins — expressway rules apply from here.",
    decoys: [
      "Marks where the expressway ends — normal road rules resume.",
      "Marks the next toll plaza.",
      "Marks the operator's maintenance boundary.",
      "Marks the start of a motorcycle lane.",
    ],
  },
  [`${EXPRESSWAY}/170-end-of-expressway-with-road-name-and-route-code-option-1.png`]: {
    answer: "Marks the end of the expressway, with its name and route code.",
    decoys: [
      "Marks the start of the expressway, with its name and route code.",
      "Marks the last exit before the toll plaza.",
      "Marks the border between two states.",
      "Marks the end of the operator's maintenance stretch.",
    ],
  },
  [`${EXPRESSWAY}/171-end-of-expressway-option-2.jpg`]: {
    answer: "Marks where the expressway ends — normal road rules resume.",
    decoys: [
      "Marks where the expressway begins — expressway rules apply from here.",
      "Marks the last toll plaza on the expressway.",
      "Marks the end of the speed limit zone.",
      "Marks the end of the emergency lane.",
    ],
  },
  [`${EXPRESSWAY}/172-expressway-maintenance-border-limit-option-1.png`]: MAINTENANCE_BORDER,
  [`${EXPRESSWAY}/173-expressway-maintenance-border-limit-option-2.png`]: MAINTENANCE_BORDER,
  [`${EXPRESSWAY}/174-expressway-maintenance-border-limit-option-3.png`]: MAINTENANCE_BORDER,
  [`${EXPRESSWAY}/175-malaysian-expressway-shield-with-highway-concessionaire-logo.jpg`]: {
    answer: "Shows the expressway's operator and the hotline to call for help.",
    decoys: [
      "Shows the expressway's operator and its toll rates.",
      "Shows the police emergency number for the district.",
      "Shows where the operator's customer service office is.",
      "Shows the operator's sponsor advertisement.",
    ],
  },
  [`${EXPRESSWAY}/176-driver-location-signs-kilometre-markers.png`]: {
    answer: "A kilometre marker showing your position along the expressway.",
    decoys: [
      "A marker showing the distance to the next exit.",
      "A marker showing the distance to the next toll plaza.",
      "A marker showing the speed limit in km/h.",
      "A marker showing the distance to the next R&R.",
    ],
  },
  [`${EXPRESSWAY}/177-driver-location-signs-hectometre-markers.png`]: {
    answer: "A hectometre marker showing your position along the expressway to within 100 metres.",
    decoys: [
      "A kilometre marker showing the distance to the next town.",
      "A marker showing the distance to the next emergency phone.",
      "A marker showing a 100 km/h speed limit.",
      "A marker showing which lane you are in.",
    ],
  },
  [`${EXPRESSWAY}/178-driver-location-signs-interchange-hectometre-markers.jpg`]: {
    answer: "A hectometre marker on an interchange ramp showing your exact position there.",
    decoys: [
      "A marker counting down the distance to the interchange exit.",
      "A marker for the emergency lane.",
      "A kilometre marker on the main expressway.",
      "A marker showing the speed limit on the ramp.",
    ],
  },
  [`${EXPRESSWAY}/179-this-expressway-accepts-electronic-toll-collections-etc-only.png`]: {
    answer: "This expressway accepts electronic toll payment only — cash is not accepted.",
    decoys: [
      "This expressway accepts cash payment only.",
      "This expressway is toll-free.",
      "This expressway accepts Touch 'n Go cards but not SmartTAG.",
      "Electronic payment is optional — cash lanes are still available.",
    ],
  },
  [`${EXPRESSWAY}/180-this-toll-plaza-accepts-electronic-toll-collections-etc-only.png`]: {
    answer: "This toll plaza accepted electronic payment only — a sign from the switch to cashless tolls.",
    decoys: [
      "This toll plaza accepts cash payment only.",
      "This toll plaza has been removed — no toll is charged.",
      "This toll plaza gives a discount for electronic payment.",
      "This toll plaza is free for motorcycles only.",
    ],
  },
  [`${EXPRESSWAY}/181-toll-plaza-ahead-in-500-metres-with-its-name.png`]: {
    answer: "The named toll plaza is 500 metres ahead — prepare to pay.",
    decoys: [
      "The named exit is 500 metres ahead.",
      "The named R&R is 500 metres ahead.",
      "The named toll plaza is 5 kilometres ahead.",
      "The expressway ends 500 metres ahead.",
    ],
  },
  [`${EXPRESSWAY}/182-keep-your-lane.jpg`]: {
    answer: "Stay in your lane — do not change lanes here.",
    decoys: [
      "Keep to the left lane except when overtaking.",
      "Keep a safe distance from the vehicle ahead.",
      "The lanes split ahead — choose your lane now.",
      "Keep your lane clear for emergency vehicles.",
    ],
  },
  [`${EXPRESSWAY}/183-toll-fare-rates-list.jpg`]: {
    answer: "Lists the toll fares for each class of vehicle.",
    decoys: [
      "Lists the fines for toll evasion.",
      "Lists the distance to each exit.",
      "Lists the speed limit for each class of vehicle.",
      "Lists the toll plaza's opening hours.",
    ],
  },
  [`${EXPRESSWAY}/184-toll-rates-rates-list-electronic-toll-collection-etc-only.png`]: {
    answer: "Lists the toll fares for each class of vehicle — payable electronically only.",
    decoys: [
      "Lists the fines for vehicles without electronic payment.",
      "Lists the discount for paying with cash.",
      "Lists the reload amounts for Touch 'n Go cards.",
      "Lists the distance to each electronic payment lane.",
    ],
  },
  [`${EXPRESSWAY}/185-motocycle-entry-lane-on-expressway-signs.svg`]: {
    answer: "Marks the lane motorcycles use to enter the expressway or toll plaza.",
    decoys: [
      "Motorcycles are not allowed on the expressway.",
      "Marks a rain shelter for motorcyclists.",
      "Marks a lane where motorcycles pay toll.",
      "Marks a lane reserved for motorcycles along the whole expressway.",
    ],
  },
  [`${EXPRESSWAY}/186-touch-n-go-lane.jpg`]: {
    answer: "Marks a toll plaza lane for paying with a Touch 'n Go card.",
    decoys: [
      "Marks a toll plaza lane where you can top up your Touch 'n Go card.",
      "Marks a toll plaza lane for SmartTAG payment.",
      "Marks a toll plaza lane for cash payment.",
      "Marks a toll plaza lane for RFID payment.",
    ],
  },
  [`${EXPRESSWAY}/187-touch-n-go-reload-lane.jpg`]: {
    answer: "Marks a toll plaza lane where you can top up your Touch 'n Go card.",
    decoys: [
      "Marks a toll plaza lane for paying with a Touch 'n Go card.",
      "Marks a toll plaza lane for SmartTAG payment.",
      "Marks an ATM at the toll plaza.",
      "Marks a counter for replacing lost cards.",
    ],
  },
  [`${EXPRESSWAY}/188-smarttag-lane.png`]: {
    answer: "Marks a toll plaza lane for SmartTAG payment.",
    decoys: [
      "Marks a toll plaza lane for RFID payment.",
      "Marks a toll plaza lane for paying with a Touch 'n Go card.",
      "Marks a lane where SmartTAG devices are sold.",
      "Marks a toll plaza lane for heavy vehicles only.",
    ],
  },
  [`${EXPRESSWAY}/189-rfid-sign.png`]: {
    answer: "Marks a toll plaza lane for RFID sticker payment.",
    decoys: [
      "Marks a toll plaza lane for SmartTAG payment.",
      "Marks a toll plaza lane for paying with a Touch 'n Go card.",
      "Marks a speed camera that reads RFID stickers.",
      "Marks a toll plaza lane for government vehicles only.",
    ],
  },
  [`${EXPRESSWAY}/190-customer-service-centre-sign-usually-found-at-toll-plaza.jpg`]: {
    answer: "Marks a customer service centre at the toll plaza for toll and card enquiries.",
    decoys: [
      "Marks a police booth at the toll plaza.",
      "Marks the toll plaza's first-aid room.",
      "Marks an information centre for tourists.",
      "Marks the expressway operator's head office.",
    ],
  },
  [`${EXPRESSWAY}/191-expressway-distance-sign.png`]: {
    answer: "Lists the distances to the next exits and towns along the expressway.",
    decoys: [
      "Lists the distances to the next toll plazas only.",
      "Lists the travel time to each exit.",
      "Lists the speed limits for the next sections.",
      "Lists the distances to the next R&Rs only.",
    ],
  },
  [`${EXPRESSWAY}/192-expressway-distance-sign-with-asian-highway-route-shield.png`]: {
    answer: "Lists distances ahead and shows the expressway is also an Asian Highway route.",
    decoys: [
      "Lists distances to the next international border crossings.",
      "Lists distances to the next airports.",
      "Lists distances ahead on a route closed to foreign vehicles.",
      "Lists distances ahead and the expressway's toll code.",
    ],
  },
  [`${EXPRESSWAY}/193-emergency-signs-with-sos-logo.jpg`]: {
    answer: "Marks an emergency SOS point where you can call for help.",
    decoys: [
      "Marks a first-aid post.",
      "Marks a police station.",
      "Marks an emergency lane for ambulances only.",
      "Marks a fire hydrant.",
    ],
  },
  [`${EXPRESSWAY}/194-emergency-sos-sign-with-highway-hotline-number.jpg`]: {
    answer: "Marks an emergency point and gives the expressway hotline number.",
    decoys: [
      "Gives the number for toll enquiries.",
      "Gives the police emergency number only.",
      "Gives the number to report potholes.",
      "Marks where to wait for a tow truck.",
    ],
  },
  [`${EXPRESSWAY}/195-sos-nearby-signs-usually-found-at-road-barrier.jpg`]: {
    answer: "Tells you an SOS emergency phone is nearby, usually along the road barrier.",
    decoys: [
      "Marks the end of the emergency phone zone.",
      "Tells you to stop here only in an emergency.",
      "Marks an emergency exit through the road barrier.",
      "Tells you the distance to the next R&R.",
    ],
  },
  [`${EXPRESSWAY}/196-shelter-for-motorcycles-200-metres-away.png`]: {
    answer: "A rain shelter for motorcyclists is 200 metres ahead.",
    decoys: [
      "A motorcycle lane begins 200 metres ahead.",
      "Motorcycles must leave the expressway in 200 metres.",
      "A motorcycle toll lane is 200 metres ahead.",
      "A layby for all vehicles is 200 metres ahead.",
    ],
  },
  [`${EXPRESSWAY}/197-shelter-for-motorcycles-on-the-left.png`]: {
    answer: "A rain shelter for motorcyclists is on the left.",
    decoys: [
      "A motorcycle lane begins on the left.",
      "Motorcycles must keep to the left lane.",
      "A bus stop is on the left.",
      "A layby for all vehicles is on the left.",
    ],
  },
  [`${EXPRESSWAY}/198-layby-and-rest-and-service-area-distance-sign.png`]: {
    answer: "Shows the distance to the next layby and the next rest and service area.",
    decoys: [
      "Shows the distance to the next exit and toll plaza.",
      "Shows the distance to the next petrol stations only.",
      "Shows the distance to the next emergency phones.",
      "Shows the travel time to the next R&R.",
    ],
  },
  [`${EXPRESSWAY}/199-rest-and-service-area-1-kilometre-away.png`]: {
    answer: "A rest and service area is 1 kilometre ahead.",
    decoys: [
      "A layby is 1 kilometre ahead.",
      "The exit is 1 kilometre ahead.",
      "A toll plaza is 1 kilometre ahead.",
      "The next rest area is closed for 1 kilometre.",
    ],
  },
  [`${EXPRESSWAY}/200-r-r-entry.png`]: {
    answer: "Marks the entry into the rest and service area — turn in here.",
    decoys: [
      "Marks the exit from the rest area back onto the expressway.",
      "Marks an expressway exit to a town.",
      "Marks the entry to a layby.",
      "Marks the entry to a truck stop.",
    ],
  },
  [`${EXPRESSWAY}/201-overhead-bridge-restaurant-obr-entry-sign.png`]: {
    answer: "Marks the entry to an overhead bridge restaurant spanning the expressway.",
    decoys: [
      "Marks the entry to a rest and service area.",
      "Marks a pedestrian bridge over the expressway.",
      "Marks a restaurant at the next exit.",
      "Marks a lookout point on a bridge.",
    ],
  },
  [`${EXPRESSWAY}/202-next-r-r-signs-usually-found-after-r-r.png`]: {
    answer: "Shows the distance to the next rest and service area after this one.",
    decoys: [
      "Shows the distance back to the previous R&R.",
      "Shows the distance to the next exit.",
      "Shows the distance to the next layby.",
      "Shows the opening hours of the next R&R.",
    ],
  },
  [`${EXPRESSWAY}/203-layby-sign.png`]: {
    answer: "Marks a layby ahead — a short pull-off area with basic facilities.",
    decoys: [
      "Marks a rest and service area with food and fuel.",
      "Marks an emergency lane.",
      "Marks a stop reserved for trucks and lorries.",
      "Marks a police checkpoint area.",
    ],
  },
  [`${EXPRESSWAY}/204-layby-entry.png`]: {
    answer: "Marks the entry into the layby — turn in here.",
    decoys: [
      "Marks the exit from the layby back onto the expressway.",
      "Marks the entry to a rest and service area.",
      "Marks the entry to an emergency lane.",
      "Marks an expressway exit.",
    ],
  },
  [`${EXPRESSWAY}/205-next-layby-signs-usually-found-after-layby.png`]: {
    answer: "Shows the distance to the next layby after this one.",
    decoys: [
      "Shows the distance back to the previous layby.",
      "Shows the distance to the next R&R.",
      "Shows the distance to the next exit.",
      "Shows the distance to the next emergency phone.",
    ],
  },
  [`${EXPRESSWAY}/206-next-layby-r-r-signs-usually-found-near-the-entrance-of-layb.png`]: {
    answer: "Shows the distances to the next layby and the next rest and service area.",
    decoys: [
      "Shows the distances back to the previous layby and R&R.",
      "Shows the distances to the next exit and toll plaza.",
      "Shows the distances to the next petrol stations.",
      "Shows the opening hours of the next layby and R&R.",
    ],
  },
  [`${EXPRESSWAY}/207-direction-to-vista-point.png`]: {
    answer: "Points the way to a vista point where you can stop to view the scenery.",
    decoys: [
      "Points the way to a tourist hotel.",
      "Points the way to a hilltop radio tower.",
      "Points the way to a viewpoint closed to vehicles.",
      "Points the way to a tourist information centre.",
    ],
  },
  [`${EXPRESSWAY}/208-vista-point-sign.png`]: {
    answer: "Marks a vista point where you can stop to take in the view.",
    decoys: [
      "Marks a speed camera point.",
      "Marks a lookout used by traffic police.",
      "Marks an area where photography is not allowed.",
      "Marks a picnic area with tables.",
    ],
  },
  [`${EXPRESSWAY}/209-tunnel-500-metres-ahead.svg`]: {
    answer: "A tunnel is 500 metres ahead — get ready to switch on your headlights.",
    decoys: [
      "A tunnel ends 500 metres ahead.",
      "A height-restricted tunnel is 500 metres ahead — check your vehicle's height.",
      "A toll plaza is 500 metres ahead.",
      "An underpass exit is 500 metres ahead.",
    ],
  },
  [`${EXPRESSWAY}/210-tunnel-ahead-please-turn-on-headlights.jpg`]: {
    answer: "A tunnel is ahead — switch on your headlights.",
    decoys: [
      "A tunnel ahead is closed — use the detour.",
      "A tunnel ahead has a height limit.",
      "A tunnel is ahead — sound your horn before entering.",
      "A tunnel is ahead — overtaking inside it is allowed.",
    ],
  },
  [`${EXPRESSWAY}/211-penang-bridge-logo.jpg`]: {
    answer: "Shows the Penang Bridge logo — you are on or approaching the Penang Bridge.",
    decoys: [
      "Shows the Penang state border.",
      "Shows the way to the Penang ferry.",
      "Shows the Penang Bridge toll rates.",
      "Shows the route to Penang airport.",
    ],
  },
  [`${EXPRESSWAY}/212-next-interchange-exit-sign.png`]: {
    answer: "Shows the next interchange exit and the places it leads to.",
    decoys: [
      "Shows the interchange you have just passed.",
      "Shows the next toll plaza.",
      "Shows the next R&R.",
      "Shows where the expressway ends.",
    ],
  },
  [`${EXPRESSWAY}/213-name-of-interchange-including-exit-signs-usually-found-on-ex.png`]: {
    answer: "Names the upcoming interchange and its exits, as used on urban expressways.",
    decoys: [
      "Names the upcoming toll plaza and its lanes.",
      "Names the town you are entering.",
      "Names the expressway operator.",
      "Names the district you are entering.",
    ],
  },
  [`${EXPRESSWAY}/214-exit-2-kilometres-away.png`]: exitDistance("2 kilometres", ["200 metres", "1 kilometre"]),
  [`${EXPRESSWAY}/215-exit-1-kilometre-away.png`]: exitDistance("1 kilometre", ["2 kilometres", "500 metres"]),
  [`${EXPRESSWAY}/216-exit-500-metres-away.png`]: exitDistance("500 metres", ["1 kilometre", "250 metres"]),
  [`${EXPRESSWAY}/217-expressway-tourist-exit-sign.png`]: {
    answer: "Marks an exit leading to a tourist destination.",
    decoys: [
      "Marks an exit for tour buses only.",
      "Marks a tourist rest area on the expressway.",
      "Marks a scenic vista point.",
      "Marks an exit to the airport.",
    ],
  },
  [`${EXPRESSWAY}/218-gantry-signs-exit-approaching.png`]: {
    answer: "An overhead sign showing an exit is coming up — get into the correct lane.",
    decoys: [
      "An overhead sign showing the next toll plaza.",
      "An overhead sign showing a lane is closed ahead.",
      "An overhead sign showing the speed limit.",
      "An overhead sign showing the end of the expressway.",
    ],
  },
  [`${EXPRESSWAY}/219-exit-to-the-left-sign.png`]: {
    answer: "The exit leaves the expressway to the left.",
    decoys: [
      "The exit leaves the expressway to the right.",
      "The left lane is closed ahead.",
      "Keep left for the R&R.",
      "The left lane ends — merge right.",
    ],
  },
  [`${EXPRESSWAY}/220-gantry-sign-expressway-interchange-2-kilometres-away.png`]: gantryInterchange(
    "2 kilometres",
    ["1 kilometre", "500 metres"],
  ),
  [`${EXPRESSWAY}/221-gantry-sign-expressway-interchange-1-kilometre-away.png`]: gantryInterchange(
    "1 kilometre",
    ["2 kilometres", "250 metres"],
  ),
  [`${EXPRESSWAY}/222-gantry-sign-expressway-interchange-500-metres-away.png`]: gantryInterchange(
    "500 metres",
    ["250 metres", "1 kilometre"],
  ),
  [`${EXPRESSWAY}/223-gantry-sign-expressway-interchange-250-metres-away.png`]: gantryInterchange(
    "250 metres",
    ["500 metres", "2 kilometres"],
  ),
  [`${EXPRESSWAY}/224-gantry-exit-signs.png`]: {
    answer: "Overhead signs marking the exit lane where it leaves the expressway.",
    decoys: [
      "Overhead signs marking the toll lanes.",
      "Overhead signs marking lane closures.",
      "Overhead signs showing the next R&R.",
      "Overhead signs showing the start of the expressway.",
    ],
  },
  [`${EXPRESSWAY}/225-direction-lanes.png`]: {
    answer: "Shows which lane to use for each destination ahead.",
    decoys: [
      "Shows which lanes are closed ahead.",
      "Shows the speed limit for each lane.",
      "Shows which lane is for heavy vehicles.",
      "Shows which lane is for toll payment.",
    ],
  },
};

export const OLD_EXPRESSWAY_SIGNS: SignQuizEntries = {
  [`${OLD_EXPRESSWAY}/226-old-interchange-sign.png`]: {
    answer: "An older-style sign showing the upcoming interchange and its destinations.",
    decoys: [
      "An older-style sign showing the next toll plaza.",
      "An older-style sign showing the next R&R.",
      "An older-style sign showing the end of the expressway.",
      "An older-style sign showing a detour.",
    ],
  },
  [`${OLD_EXPRESSWAY}/227-old-interchange-sign-with-exit-number.png`]: {
    answer: "An older-style interchange sign showing the exit number.",
    decoys: [
      "An older-style interchange sign showing the toll plaza code.",
      "An older-style interchange sign showing the kilometre marker.",
      "An older-style interchange sign showing the expressway route number.",
      "An older-style interchange sign showing the district code.",
    ],
  },
  [`${OLD_EXPRESSWAY}/228-old-next-parking-and-rest-and-service-area-signs.png`]: {
    answer: "An older-style sign showing distances to the next parking area and R&R.",
    decoys: [
      "An older-style sign showing distances to the next toll plazas.",
      "An older-style sign showing distances to the next exits.",
      "An older-style sign showing distances to the next petrol stations only.",
      "An older-style sign showing distances to the next emergency phones.",
    ],
  },
  [`${OLD_EXPRESSWAY}/229-old-next-parking-and-rest-service-area-signs-note-gua-tempur.jpg`]: {
    answer: "An older-style sign showing distances to the next parking area and R&R.",
    decoys: [
      "An older-style sign showing distances to the next toll plazas.",
      "An older-style sign showing distances to the next exits.",
      "An older-style sign showing distances to the next tunnels.",
      "An older-style sign showing distances to the next emergency phones.",
    ],
  },
  [`${OLD_EXPRESSWAY}/230-please-take-a-transit-ticket-sign-note-transit-ticket-system.jpg`]: {
    answer: "Tells you to take a transit ticket at the toll entry — a system no longer used.",
    decoys: [
      "Tells you to show your ticket to the attendant at the exit.",
      "Tells you to buy a bus ticket at the stop ahead.",
      "Tells you to pay for parking at the machine.",
      "Tells you to collect a receipt after paying the toll.",
    ],
  },
  [`${OLD_EXPRESSWAY}/231-please-take-a-transit-card-sign-note-transit-ticket-systems-.png`]: {
    answer: "Tells you to take a transit card at the toll entry — a system no longer used.",
    decoys: [
      "Tells you to top up your Touch 'n Go card here.",
      "Tells you to return your card at the rest area.",
      "Tells you to buy a parking card at the machine.",
      "Tells you to show your identity card at the checkpoint.",
    ],
  },
  [`${OLD_EXPRESSWAY}/232-old-start-of-expressway-sign.png`]: {
    answer: "An older-style sign marking where the expressway begins.",
    decoys: [
      "An older-style sign marking where the expressway ends.",
      "An older-style sign marking a toll plaza.",
      "An older-style sign marking a maintenance boundary.",
      "An older-style sign marking an interchange.",
    ],
  },
  [`${OLD_EXPRESSWAY}/233-old-end-of-expressway-sign.png`]: {
    answer: "An older-style sign marking where the expressway ends.",
    decoys: [
      "An older-style sign marking where the expressway begins.",
      "An older-style sign marking a toll plaza.",
      "An older-style sign marking a maintenance boundary.",
      "An older-style sign marking an interchange.",
    ],
  },
};

export const MOTORCYCLE_LANE_SIGNS: SignQuizEntries = {
  [`${MOTORCYCLE}/155-motorcycle-lane.svg`]: {
    answer: "Marks a lane reserved for motorcycles.",
    decoys: [
      "Motorcycles are not allowed on this road.",
      "Marks a lane where motorcycles pay toll.",
      "Marks a rain shelter for motorcyclists.",
      "Marks a lane shared by bicycles and motorcycles.",
    ],
  },
  [`${MOTORCYCLE}/156-motorcycle-lane-entrance.svg`]: {
    answer: "Marks the entrance to the motorcycle lane.",
    decoys: [
      "Marks the exit from the motorcycle lane.",
      "Motorcycles must leave the expressway here.",
      "Marks the entrance to a rain shelter.",
      "Marks the entrance to a motorcycle car park.",
    ],
  },
  [`${MOTORCYCLE}/157-motorcycle-lane-gantry-sign.svg`]: {
    answer: "An overhead sign directing motorcycles into their lane.",
    decoys: [
      "An overhead sign showing motorcycles are not allowed ahead.",
      "An overhead sign for the motorcycle toll lane.",
      "An overhead sign for a rain shelter.",
      "An overhead sign directing heavy vehicles into their lane.",
    ],
  },
  [`${MOTORCYCLE}/158-motorcycle-lane-directions-sign.png`]: {
    answer: "Shows where the motorcycle lane leads to.",
    decoys: [
      "Shows the distance to the next rain shelter.",
      "Shows where motorcycles must leave the road.",
      "Shows the speed limit for motorcycles.",
      "Shows the toll rate for motorcycles.",
    ],
  },
  [`${MOTORCYCLE}/159-rain-shelter-for-motorcycles-200-metres-ahead.png`]: {
    answer: "A rain shelter for motorcyclists is 200 metres ahead.",
    decoys: [
      "A motorcycle lane begins 200 metres ahead.",
      "Motorcycles must leave the road in 200 metres.",
      "A motorcycle toll lane is 200 metres ahead.",
      "A bus shelter is 200 metres ahead.",
    ],
  },
  [`${MOTORCYCLE}/160-rain-shelter-for-motorcycles-pull-in.png`]: {
    answer: "Pull in here for the motorcycle rain shelter.",
    decoys: [
      "Motorcycles must stop here for inspection.",
      "Motorcycles pay toll here.",
      "Motorcycle parking is here.",
      "Motorcycles must leave the road here.",
    ],
  },
};

function junctionAhead(distance: string, others: string[]): SignQuizEntry {
  return {
    answer: `Shows destinations and the exit number at the 3-way junction ${distance} ahead.`,
    decoys: [
      ...others.map((other) => `Shows destinations and the exit number at the 3-way junction ${other} ahead.`),
      `Shows destinations and the exit number at the 4-way intersection ${distance} ahead.`,
      `Shows that the road ends ${distance} ahead.`,
    ],
  };
}

export const FEDERAL_DIRECTION_SIGNS: SignQuizEntries = {
  [`${FEDERAL}/234-highway-interchange-directional-sign-with-exit-number.jpg`]: {
    answer: "Shows the destinations at the next highway interchange, with its exit number.",
    decoys: [
      "Shows the kilometre marker of the next interchange.",
      "Shows the toll code for the interchange.",
      "Shows the route number of the road you are on.",
      "Shows the distance to the next R&R.",
    ],
  },
  [`${FEDERAL}/235-4-way-intersection-directional-sign-with-exit-number.jpg`]: {
    answer: "Shows where each road goes at the 4-way intersection ahead, with exit numbers.",
    decoys: [
      "Shows where each exit goes at the roundabout ahead, with exit numbers.",
      "Shows where each road goes at the 3-way junction ahead, with exit numbers.",
      "Shows which lane you must use at the intersection ahead.",
      "Shows which roads at the intersection ahead are closed.",
    ],
  },
  [`${FEDERAL}/236-3-way-intersection-directional-signs-ahead.jpg`]: {
    answer: "Shows where each road goes at the 3-way junction ahead.",
    decoys: [
      "Shows where each road goes at the 4-way intersection ahead.",
      "Shows where each exit goes at the roundabout ahead.",
      "Warns of a T-junction ahead — slow down.",
      "Shows the distance to each town ahead.",
    ],
  },
  [`${FEDERAL}/237-3-way-intersection-directional-sign-with-exit-number-1000-me.png`]: junctionAhead(
    "1,000 metres",
    ["500 metres", "100 metres"],
  ),
  [`${FEDERAL}/238-3-way-intersection-directional-sign-with-exit-number-500-met.png`]: junctionAhead(
    "500 metres",
    ["1,000 metres", "100 metres"],
  ),
  [`${FEDERAL}/239-3-way-intersection-directional-sign-with-exit-number-100-met.png`]: junctionAhead(
    "100 metres",
    ["500 metres", "1,000 metres"],
  ),
  [`${FEDERAL}/240-3-way-intersection-directional-sign-including-institution-fa.jpg`]: {
    answer: "Shows destinations and nearby institutions at the 3-way junction 100 metres ahead.",
    decoys: [
      "Shows destinations and nearby tourist spots at the 3-way junction 100 metres ahead.",
      "Shows destinations and petrol stations at the 3-way junction 100 metres ahead.",
      "Shows the institutions you are passing right now.",
      "Shows destinations and nearby institutions at the roundabout 100 metres ahead.",
    ],
  },
  [`${FEDERAL}/241-3-way-intersection-exit-sign.png`]: {
    answer: "Marks the exit at the 3-way junction — turn here for the destinations shown.",
    decoys: [
      "Marks the point where you join the main road.",
      "Marks a U-turn point.",
      "Marks the end of the road.",
      "Marks a detour around roadworks.",
    ],
  },
  [`${FEDERAL}/242-route-number-direction-sign.jpg`]: {
    answer: "Shows the route number of the road each direction leads to.",
    decoys: [
      "Shows the kilometre marker for each direction.",
      "Shows the bus route numbers that stop here.",
      "Shows the postcode of each area.",
      "Shows the exit numbers of the next interchange.",
    ],
  },
  [`${FEDERAL}/243-4-way-roundabout-directional-sign-with-exit-number.png`]: {
    answer: "Shows where each exit of the roundabout ahead leads, with exit numbers.",
    decoys: [
      "Shows where each road goes at the 4-way intersection ahead, with exit numbers.",
      "Shows where each road goes at the 3-way junction ahead, with exit numbers.",
      "Shows who has priority at the roundabout ahead.",
      "Shows the speed limit on the roundabout ahead.",
    ],
  },
  [`${FEDERAL}/244-federal-road-distance-sign-with-road-name.png`]: {
    answer: "Shows the road name and distances to the towns ahead on this federal road.",
    decoys: [
      "Shows the road name and distances to the exits on the expressway.",
      "Shows the distances to the next petrol stations.",
      "Shows the travel time to the towns ahead.",
      "Shows the distance back to the last town.",
    ],
  },
  [`${FEDERAL}/245-federal-road-distance-sign-with-road-name-and-other-major-ro.png`]: {
    answer: "Shows distances ahead and where another major road branches off.",
    decoys: [
      "Shows distances ahead and where this road ends.",
      "Shows distances ahead and where the expressway starts.",
      "Shows distances ahead and a road that is closed.",
      "Shows distances back to the towns you have passed.",
    ],
  },
  [`${FEDERAL}/246-federal-road-distance-sign-with-road-name-and-tourist-destin.png`]: {
    answer: "Shows distances ahead, including to a tourist destination.",
    decoys: [
      "Shows distances ahead, including to the nearest hospital.",
      "Shows distances ahead, including to the airport.",
      "Shows distances ahead, including to the next R&R.",
      "Shows distances ahead, including to the next toll plaza.",
    ],
  },
  [`${FEDERAL}/247-federal-road-distance-sign-with-road-name-and-route-to-expre.png`]: {
    answer: "Shows distances ahead and the route onto the expressway.",
    decoys: [
      "Shows distances ahead and where the expressway ends.",
      "Shows distances ahead and the expressway's toll rates.",
      "Shows distances ahead and the exit from the expressway.",
      "Shows distances ahead and the route to the airport.",
    ],
  },
  [`${FEDERAL}/248-federal-road-distance-sign-with-road-name-and-asian-highway-.png`]: {
    answer: "Shows the road name, distances ahead, and that it is also an Asian Highway route.",
    decoys: [
      "Shows the road name, distances ahead, and that it leads to an international airport.",
      "Shows the road name, distances ahead, and that it is a tolled expressway.",
      "Shows the road name, distances ahead, and that foreign vehicles are not allowed.",
      "Shows the road name, distances ahead, and that it ends at the border.",
    ],
  },
  [`${FEDERAL}/249-federal-road-distance-sign-with-asian-highway-route-shield.jpg`]: {
    answer: "Shows distances ahead on a federal road that is also an Asian Highway route.",
    decoys: [
      "Shows distances ahead on a road that leads to an international airport.",
      "Shows distances ahead on a tolled expressway.",
      "Shows distances ahead on a road closed to foreign vehicles.",
      "Shows distances ahead to the international border only.",
    ],
  },
  [`${FEDERAL}/250-primary-milestones.png`]: {
    answer: "A primary milestone showing the distance to major towns along the road.",
    decoys: [
      "A secondary milestone showing the distance to nearby smaller places.",
      "A kilometre marker used for road maintenance.",
      "A marker showing the speed limit.",
      "A boundary marker between two districts.",
    ],
  },
  [`${FEDERAL}/251-secondary-milestones.png`]: {
    answer: "A secondary milestone showing the distance to nearby smaller places.",
    decoys: [
      "A primary milestone showing the distance to major towns along the road.",
      "A hectometre marker used for road maintenance.",
      "A marker showing the height limit.",
      "A boundary marker between two villages.",
    ],
  },
  [`${FEDERAL}/252-name-of-roads-gantry-sign.png`]: {
    answer: "An overhead gantry naming the roads each lane leads to.",
    decoys: [
      "An overhead gantry showing lane closures ahead.",
      "An overhead gantry showing the speed limit for each lane.",
      "An overhead gantry showing the toll lanes.",
      "An overhead gantry naming the town you are entering.",
    ],
  },
  [`${FEDERAL}/253-federal-route-gantry-sign.png`]: {
    answer: "An overhead gantry showing the federal route each lane follows.",
    decoys: [
      "An overhead gantry showing the expressway route each lane follows.",
      "An overhead gantry showing the speed limit for each lane.",
      "An overhead gantry showing lane closures ahead.",
      "An overhead gantry showing the district you are entering.",
    ],
  },
  [`${FEDERAL}/254-airport-gantry-sign.png`]: {
    answer: "An overhead gantry directing you to the airport.",
    decoys: [
      "An overhead gantry warning that the airport road is closed.",
      "An overhead gantry warning of low-flying aircraft.",
      "An overhead gantry directing you to an air force base.",
      "An overhead gantry directing you to a flight school.",
    ],
  },
  [`${FEDERAL}/255-gantry-sign-towards-smart-tunnel.png`]: {
    answer: "An overhead gantry directing you towards the SMART Tunnel.",
    decoys: [
      "An overhead gantry warning that the SMART Tunnel is closed for flooding.",
      "An overhead gantry showing the SMART Tunnel's height limit.",
      "An overhead gantry directing you to the MRT station.",
      "An overhead gantry directing you away from the tunnel.",
    ],
  },
  [`${FEDERAL}/256-4-way-intersection-directions-to-town-centre.png`]: {
    answer: "Shows which way to go at the 4-way junction to reach the town centre.",
    decoys: [
      "Shows which way to go at the 4-way junction to leave town.",
      "Shows which way to go at the 4-way junction to reach the expressway.",
      "Shows which way to go at the 4-way junction to reach the airport.",
      "Shows which lane to use at the 4-way junction.",
    ],
  },
  [`${FEDERAL}/257-white-with-black-letters-for-exit-signs.jpg`]: {
    answer: "An exit sign in white with black lettering, naming where the exit leads.",
    decoys: [
      "An exit sign marking an exit that is closed.",
      "An exit sign for emergency vehicles only.",
      "An exit sign for a car park.",
      "An exit sign for a private road.",
    ],
  },
  [`${FEDERAL}/258-road-name-signs-with-route-shield-local-authority.png`]: {
    answer: "Names the road and shows its local authority route code.",
    decoys: [
      "Names the road and shows its federal route number.",
      "Names the district and shows its police code.",
      "Names the road and shows its postcode.",
      "Names the road and shows its speed limit.",
    ],
  },
  [`${FEDERAL}/259-road-name-signs-with-route-shield-jkr-federal-routes.png`]: {
    answer: "Names the road and shows its JKR federal route number.",
    decoys: [
      "Names the road and shows its local authority route code.",
      "Names the road and shows its state route number.",
      "Names the road and shows its postcode.",
      "Names the road and shows its speed limit.",
    ],
  },
  [`${FEDERAL}/260-kilometre-markers-for-federal-roads-usually-found-on-non-tol.png`]: {
    answer: "A kilometre marker showing your position along the federal road.",
    decoys: [
      "A marker showing the distance to the next town.",
      "A marker showing the speed limit.",
      "A hectometre marker showing your position to within 100 metres.",
      "A marker for the district border.",
    ],
  },
  [`${FEDERAL}/261-hectometre-markers-for-federal-roads-usually-found-on-non-to.png`]: {
    answer: "A hectometre marker showing your position along the federal road to within 100 metres.",
    decoys: [
      "A kilometre marker showing your position along the federal road.",
      "A marker showing the distance to the next town.",
      "A marker showing a 100 km/h speed limit.",
      "A marker for the district border.",
    ],
  },
  [`${FEDERAL}/262-emergency-phone-in-250-metres-sign-on-federal-roads-mostly-f.png`]: {
    answer: "An emergency phone is 250 metres ahead on this federal road.",
    decoys: [
      "An emergency phone is 250 metres behind you.",
      "A police station is 250 metres ahead.",
      "A hospital is 250 metres ahead.",
      "A public payphone is 250 metres ahead.",
    ],
  },
};

export const OLD_FEDERAL_SIGNS: SignQuizEntries = {
  [`${FEDERAL}/263-exit-to-next-destinations-usually-for-highways.jpg`]: {
    answer: "An older-style sign showing a highway exit and the destinations it leads to.",
    decoys: [
      "An older-style sign showing the toll plaza ahead.",
      "An older-style sign showing where the highway ends.",
      "An older-style sign showing distances only.",
      "An older-style sign showing a detour.",
    ],
  },
  [`${FEDERAL}/264-intersection-to-next-destinations-usually-for-trunk-roads.jpg`]: {
    answer: "An older-style sign showing where each road goes at an intersection on a trunk road.",
    decoys: [
      "An older-style sign showing a highway exit and its destinations.",
      "An older-style sign showing a roundabout's exits.",
      "An older-style sign showing distances only.",
      "An older-style sign showing a road closure.",
    ],
  },
  [`${FEDERAL}/265-4-way-intersection-directions.jpg`]: {
    answer: "An older-style sign showing where each road goes at a 4-way intersection.",
    decoys: [
      "An older-style sign showing where each exit goes at a 4-way roundabout.",
      "An older-style sign showing where each road goes at a 3-way junction.",
      "An older-style sign showing which lane to use.",
      "An older-style sign showing which roads are closed.",
    ],
  },
  [`${FEDERAL}/266-4-way-roundabout-directions.jpg`]: {
    answer: "An older-style sign showing where each exit of a 4-way roundabout leads.",
    decoys: [
      "An older-style sign showing where each road goes at a 4-way intersection.",
      "An older-style sign showing where each road goes at a 3-way junction.",
      "An older-style sign showing who has priority at the roundabout.",
      "An older-style sign showing the speed limit on the roundabout.",
    ],
  },
  [`${FEDERAL}/267-places-distance.jpg`]: {
    answer: "Lists the distances to places along the road ahead.",
    decoys: [
      "Lists the travel time to places along the road ahead.",
      "Lists the population of towns along the road.",
      "Lists the speed limits along the road ahead.",
      "Lists the distances back to places you have passed.",
    ],
  },
};

const ASIAN_HIGHWAY_DECOYS = [
  "Marks a road reserved for foreign-registered vehicles.",
  "Marks a road built with Asian Development Bank funding.",
  "Marks a road that leads only to an international airport.",
  "Marks a road that crosses the international border within 1 kilometre.",
];

export const ASIAN_HIGHWAY_SIGNS: SignQuizEntries = {
  [`${ASIAN_HIGHWAY}/268-asian-highway-route-shield.jpg`]: { decoys: ASIAN_HIGHWAY_DECOYS },
  [`${ASIAN_HIGHWAY}/269-expressway-distance-sign-with-asian-highway-route-shield.png`]: {
    answer: "Shows distances ahead on an expressway that is also part of the Asian Highway Network.",
    decoys: [
      "Shows distances ahead on an expressway reserved for foreign-registered vehicles.",
      "Shows distances ahead to the next international airport.",
      "Shows distances ahead on an expressway that ends at the border.",
      "Shows distances ahead and the expressway's toll code.",
    ],
  },
  [`${ASIAN_HIGHWAY}/270-federal-road-distance-sign-with-asian-highway-route-shield.jpg`]: {
    answer: "Shows distances ahead on a federal road that is also part of the Asian Highway Network.",
    decoys: [
      "Shows distances ahead on a federal road reserved for foreign-registered vehicles.",
      "Shows distances ahead to the next international airport.",
      "Shows distances ahead on a tolled expressway.",
      "Shows distances ahead to the international border only.",
    ],
  },
  [`${ASIAN_HIGHWAY}/271-federal-road-distance-sign-with-road-name-and-asian-highway-.png`]: {
    answer: "Shows the road name and distances ahead on a road that is also an Asian Highway route.",
    decoys: [
      "Shows the road name and distances ahead on a road built with foreign funding.",
      "Shows the road name and distances ahead to the international airport.",
      "Shows the road name and distances ahead on a tolled expressway.",
      "Shows the road name and distances ahead to the border crossing only.",
    ],
  },
};
