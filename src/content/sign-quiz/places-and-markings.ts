import type { SignQuizEntries } from "./types";

export const BORDER_SIGNS: SignQuizEntries = {
  "/signboard/border-sign-international-border-sign/272-international-border-signboard.svg": {
    decoys: [
      "Marks the boundary between two states.",
      "Marks a customs checkpoint for goods vehicles only.",
      "Marks the boundary of a duty-free zone.",
      "Marks the entrance to a military area.",
    ],
  },
  "/signboard/border-sign-state-border-sign/273-selangor-state-border-signboard.png": {
    answer: "Marks the border where you enter Selangor state.",
    decoys: [
      "Marks the boundary of a district within Selangor.",
      "Marks the border with a neighbouring country.",
      "Marks the start of Selangor's state road network.",
      "Marks the way to the Selangor state government offices.",
    ],
  },
  "/signboard/border-sign-state-border-sign/274-federal-territory-of-kuala-lumpur-border-signboard.svg": {
    answer: "Marks the border where you enter the Federal Territory of Kuala Lumpur.",
    decoys: [
      "Marks the entrance to Kuala Lumpur city centre.",
      "Marks the boundary of a Selangor district called Kuala Lumpur.",
      "Marks the start of a Kuala Lumpur toll zone.",
      "Marks the way to Kuala Lumpur City Hall.",
    ],
  },
  "/signboard/border-sign-district-border-sign/275-hulu-selangor-district-border-signboard-with-jkr-logo.png": {
    answer: "Marks the boundary of the Hulu Selangor district.",
    decoys: [
      "Marks the Selangor state border.",
      "Marks where JKR's roadworks in Hulu Selangor begin.",
      "Marks the Hulu Selangor police district.",
      "Marks the Hulu Selangor town centre.",
    ],
  },
  "/signboard/border-sign-district-border-sign/276-petaling-police-district-border-signboard-with-royal-malaysi.png": {
    answer: "Marks the boundary of the Petaling police district.",
    decoys: [
      "Marks the boundary of the Petaling administrative district.",
      "Marks a police station in Petaling.",
      "Marks an area where police roadblocks are held.",
      "Marks the Petaling Jaya city boundary.",
    ],
  },
  "/signboard/border-sign-district-border-sign/277-malaysian-public-works-department-jkr-maintenance-border-lim.png": {
    answer: "Marks where JKR's maintenance of the road starts.",
    decoys: [
      "Marks where JKR's maintenance of the road ends.",
      "Marks the start of JKR roadworks.",
      "Marks the boundary of a district.",
      "Marks the start of a JKR federal road.",
    ],
  },
  "/signboard/border-sign-district-border-sign/278-malaysian-public-works-department-jkr-maintenance-border-lim.png": {
    answer: "Marks where JKR's maintenance of the road ends.",
    decoys: [
      "Marks where JKR's maintenance of the road starts.",
      "Marks the end of JKR roadworks.",
      "Marks the boundary of a district.",
      "Marks the end of a JKR federal road.",
    ],
  },
  "/signboard/highway-concessionaires-border-limit/345-sign.png": {
    answer: "Marks the boundary of the stretch of expressway maintained by PLUS.",
    decoys: [
      "Marks a PLUS toll plaza ahead.",
      "Marks the end of the PLUS expressway.",
      "Marks a PLUS rest and service area.",
      "Marks a state border on the PLUS expressway.",
    ],
  },
  "/signboard/highway-concessionaires-border-limit/346-sign.png": {
    answer: "Marks the boundary of the stretch of expressway E1 maintained by its operator.",
    decoys: [
      "Marks the boundary of the stretch of expressway E2 maintained by its operator.",
      "Marks exit 1 on the expressway.",
      "Marks the start of expressway E1.",
      "Marks toll zone E1.",
    ],
  },
  "/signboard/highway-concessionaires-border-limit/347-sign.png": {
    answer: "Marks the boundary of the stretch of expressway E2 maintained by its operator.",
    decoys: [
      "Marks the boundary of the stretch of expressway E1 maintained by its operator.",
      "Marks exit 2 on the expressway.",
      "Marks the start of expressway E2.",
      "Marks toll zone E2.",
    ],
  },
};

const GOVERNMENT_DECOYS = [
  "Directs you toward a university.",
  "Directs you toward a commercial centre.",
  "Directs you toward a tourist destination.",
  "Directs you toward a hospital.",
];

const TOURIST_DECOYS = [
  "Directs you toward a government institution.",
  "Directs you toward a commercial centre.",
  "Directs you toward a hotel.",
  "Directs you toward an industrial area.",
];

const TOWNSHIP_DECOYS = [
  "Directs you toward a commercial centre.",
  "Directs you toward an industrial area.",
  "Directs you toward the town centre.",
  "Directs you toward a government institution.",
];

export const INSTITUTION_SIGNS: SignQuizEntries = {
  "/signboard/institution-and-building-sign/279-entering-town-and-settlements-signs.jpg": {
    decoys: [
      "Marks that you are leaving a town or settlement.",
      "Marks the start of a residential speed limit zone.",
      "Marks the boundary of a district.",
      "Directs you toward the town council office.",
    ],
  },
  "/signboard/institution-and-building-sign/280-government-institutions-option-1.png": { decoys: GOVERNMENT_DECOYS },
  "/signboard/institution-and-building-sign/281-government-institutions-option-2.jpg": { decoys: GOVERNMENT_DECOYS },
  "/signboard/institution-and-building-sign/282-tourist-destinations-option-1.jpg": { decoys: TOURIST_DECOYS },
  "/signboard/institution-and-building-sign/283-tourist-destinations-option-2.jpg": { decoys: TOURIST_DECOYS },
  "/signboard/institution-and-building-sign/284-industrial-area-direction-sign.jpg": {
    decoys: [
      "Directs you toward a commercial centre.",
      "Directs you toward a housing estate or township.",
      "Directs you toward a government institution.",
      "Directs you toward a truck stop.",
    ],
  },
  "/signboard/institution-and-building-sign/285-hospital-direction-sign.jpg": {
    decoys: [
      "Directs you toward a pharmacy.",
      "Directs you toward a hotel.",
      "Directs you toward a university.",
      "Directs you toward a police station.",
    ],
  },
  "/signboard/institution-and-building-sign/286-hotel-direction-sign.jpg": {
    decoys: [
      "Directs you toward a hospital.",
      "Directs you toward a restaurant.",
      "Directs you toward a commercial centre.",
      "Directs you toward a tourist destination.",
    ],
  },
  "/signboard/institution-and-building-sign/287-commercial-centre-direction-sign.jpg": {
    decoys: [
      "Directs you toward an industrial area.",
      "Directs you toward a government institution.",
      "Directs you toward a housing estate or township.",
      "Directs you toward a hotel.",
    ],
  },
  "/signboard/institution-and-building-sign/288-university-direction-sign.jpg": {
    decoys: [
      "Directs you toward a secondary school.",
      "Directs you toward a government institution.",
      "Directs you toward a research institute.",
      "Directs you toward a public library.",
    ],
  },
  "/signboard/institution-and-building-sign/289-golf-course-direction-sign.jpg": {
    decoys: [
      "Directs you toward a recreation park.",
      "Directs you toward a sports stadium.",
      "Directs you toward a tourist destination.",
      "Directs you toward a country club hotel.",
    ],
  },
  "/signboard/institution-and-building-sign/290-townships-direction-sign.jpg": { decoys: TOWNSHIP_DECOYS },
  "/signboard/institution-and-building-sign/291-housing-estate-neighbourhood-sign.png": { decoys: TOWNSHIP_DECOYS },
  "/signboard/institution-and-building-sign/292-public-transportation-name-signs.png": {
    decoys: [
      "Names a nearby bus company.",
      "Names the road you are on.",
      "Names a nearby car park.",
      "Names a nearby taxi company.",
    ],
  },
};

export const TOURIST_SIGNS: SignQuizEntries = {
  "/signboard/tourist-destination-sign/293-tourist-spot-area-by-500-m.png": {
    answer: "A tourist spot is 500 metres ahead.",
    decoys: [
      "A tourist spot is 5 kilometres ahead.",
      "A tourist information centre is 500 metres ahead.",
      "A tour bus stop is 500 metres ahead.",
      "A hotel is 500 metres ahead.",
    ],
  },
  "/signboard/tourist-destination-sign/294-tourist-spot-area.jpg": {
    answer: "Marks a tourist spot here.",
    decoys: [
      "Marks a tourist information centre.",
      "Marks a museum.",
      "Marks a hotel.",
      "Marks a heritage building closed to visitors.",
    ],
  },
  "/signboard/tourist-destination-sign/295-fishing-area.jpg": {
    answer: "Marks an area where fishing is allowed.",
    decoys: [
      "Marks an area where fishing is not allowed.",
      "Marks a fish market.",
      "Marks a jetty for fishing boats.",
      "Marks a fish farm.",
    ],
  },
  "/signboard/tourist-destination-sign/296-swimming-pool.jpg": {
    answer: "Marks a public swimming pool.",
    decoys: [
      "Marks a beach that is safe for swimming.",
      "Swimming is not allowed here.",
      "Marks a water theme park.",
      "Marks a waterfall area.",
    ],
  },
  "/signboard/tourist-destination-sign/297-recreation-area.jpg": {
    answer: "Marks a recreation area where you can relax and have a picnic.",
    decoys: [
      "Marks a playground for children only.",
      "Marks a sports stadium.",
      "Marks a camping area.",
      "Marks a golf course.",
    ],
  },
  "/signboard/tourist-destination-sign/298-camping-area.png": {
    answer: "Marks a camping area where tents are allowed.",
    decoys: [
      "Marks a recreation area for picnics only.",
      "Marks a scout training centre.",
      "Camping is not allowed here.",
      "Marks a chalet resort.",
    ],
  },
  "/signboard/tourist-destination-sign/299-waterfall-area.png": {
    answer: "Marks a waterfall you can visit.",
    decoys: [
      "Marks a river crossing.",
      "Marks a flood-prone area.",
      "Marks a swimming pool.",
      "Marks a hot spring.",
    ],
  },
};

export const WEIGHING_AND_ROAD_NAME_SIGNS: SignQuizEntries = {
  "/signboard/weighing-bridge-sign/300-entry-to-weighing-bridge.jpg": {
    decoys: [
      "Marks a bridge with a weight limit — heavy vehicles must not cross.",
      "Marks a stop reserved for trucks and lorries.",
      "Marks a toll plaza for heavy vehicles.",
      "Marks a loading bay for lorries.",
    ],
  },
  "/signboard/weighing-bridge-sign/301-malaysian-road-transport-department-jpj-enforcement-station-.jpg": {
    decoys: [
      "Marks a police station.",
      "Marks a JPJ licence office.",
      "Marks a vehicle inspection centre (PUSPAKOM).",
      "Marks a customs checkpoint.",
    ],
  },
  "/signboard/weighing-bridge-sign/302-weighing-bridge-symbol.jpg": {
    decoys: [
      "Marks a bridge with a weight limit.",
      "Marks a scrap metal yard.",
      "Marks a lorry park.",
      "Marks a JPJ licence office.",
    ],
  },
  "/signboard/road-name-sign/303-blue-with-orange-letters-for-road-names-this-signs-usually-f.png": {
    answer: "A Kuala Lumpur-style road name sign, blue with orange lettering.",
    decoys: [
      "A sign marking a heritage street in Kuala Lumpur.",
      "A sign marking a road maintained by JKR.",
      "A sign marking a one-way street in Kuala Lumpur.",
      "A sign marking a road with parking charges.",
    ],
  },
  "/signboard/road-name-sign/304-blue-with-orange-letters-for-road-names-with-highway-shield.jpg": {
    answer: "A Kuala Lumpur-style road name sign that also shows the road's highway route shield.",
    decoys: [
      "A Kuala Lumpur-style sign showing the distance to the highway.",
      "A sign marking the end of a highway in Kuala Lumpur.",
      "A sign marking a toll road in Kuala Lumpur.",
      "A sign showing the road's old and new names.",
    ],
  },
  "/signboard/road-name-sign/305-a-bilingual-malay-chinese-road-sign-in-george-town-penang-wh.jpg": {
    answer: "A bilingual Malay and Chinese road name sign, as used in George Town.",
    decoys: [
      "A dual-language road name sign, as used in Kuching.",
      "A road name sign in Batu Pahat with dual script.",
      "A sign showing a road's old and new names.",
      "A tourist information sign for a heritage street.",
    ],
  },
  "/signboard/road-name-sign/306-road-name-sign-in-batu-pahat-johor-with-dual-script-malay-ja.JPG": {
    answer: "A road name sign in Batu Pahat with dual script.",
    decoys: [
      "A bilingual Malay and Chinese road name sign, as used in George Town.",
      "A dual-language road name sign, as used in Kuching.",
      "A sign showing the Jawi name of a mosque.",
      "A heritage street plaque.",
    ],
  },
  "/signboard/road-name-sign/307-a-dual-language-malay-chinese-road-sign-in-kuching-sarawak-u.jpg": {
    answer: "A dual-language Malay and Chinese road name sign, as used in Kuching.",
    decoys: [
      "A bilingual Malay and Chinese road name sign, as used in George Town.",
      "A road name sign in Batu Pahat with dual script.",
      "A sign showing a road's old and new names.",
      "A sign for a Chinese temple.",
    ],
  },
};

export const TRAFFIC_LIGHT_SIGNS: SignQuizEntries = {
  "/signboard/traffic-light-codes/348-a-normal-traffic-light-code-in-kuala-lumpur.png": {
    answer: "Shows the normal traffic light sequence used in Kuala Lumpur.",
    decoys: [
      "Shows an older traffic light sequence once used in Kuala Lumpur.",
      "Shows the light sequence at a pedestrian crossing.",
      "Shows the light sequence at a railway crossing.",
      "Shows a flashing amber light meaning proceed with caution.",
    ],
  },
  "/signboard/traffic-light-codes/349-an-old-traffic-light-code-in-kuala-lumpur.png": {
    answer: "Shows an older traffic light sequence once used in Kuala Lumpur.",
    decoys: [
      "Shows the normal traffic light sequence used in Kuala Lumpur.",
      "Shows the light sequence at a pedestrian crossing.",
      "Shows the light sequence at a railway crossing.",
      "Shows a traffic light for buses only.",
    ],
  },
  "/signboard/traffic-light-codes/350-an-old-criss-cross-section-with-traffic-lights-that-is-no-lo.png": {
    answer: "Shows an old criss-cross junction with traffic lights that is no longer used.",
    decoys: [
      "Shows a yellow box junction you must not stop inside.",
      "Shows a roundabout controlled by traffic lights.",
      "Shows a pedestrian scramble crossing.",
      "Shows a railway level crossing.",
    ],
  },
};

export const ROAD_LINE_SIGNS: SignQuizEntries = {
  "/road-line/centre-lines/308-standard-road-centre-line-on-urban-and-residential-roads.png": {
    decoys: [
      "A solid centre line. Overtaking is not allowed from either direction — treat it as a wall.",
      "A broken line on your side, solid on the other. You may overtake with care; oncoming traffic may not.",
      "The standard broken line dividing lanes travelling the same direction.",
      "The standard line marking the edge of the carriageway. Keep inside it.",
    ],
  },
  "/road-line/centre-lines/309-standard-road-centre-line-on-federal-roads.png": {
    decoys: [
      "A solid centre line. Overtaking is not allowed from either direction — treat it as a wall.",
      "A solid line on your side, broken on the other. You may not overtake; oncoming traffic may.",
      "The standard broken line dividing lanes travelling the same direction on federal roads.",
      "The standard line marking the edge of the carriageway. Keep inside it.",
    ],
  },
  "/road-line/centre-lines/310-strictly-no-overtaking-center-line.png": {
    decoys: [
      "The default centre line — a broken line. You may cross it to overtake when the road ahead is clear.",
      "A broken line on your side, solid on the other. You may overtake with care; oncoming traffic may not.",
      "A solid line on your side, broken on the other. You may not overtake; oncoming traffic may.",
      "The standard line marking the edge of the carriageway. Keep inside it.",
    ],
  },
  "/road-line/centre-lines/311-overtaking-is-allowed-with-caution-centre-line-opposite-dire.png": {
    decoys: [
      "A solid line on your side, broken on the other. You may not overtake; oncoming traffic may cross to overtake.",
      "A solid centre line. Overtaking is not allowed from either direction — treat it as a wall.",
      "A broken centre line on both sides. Traffic in both directions may overtake freely.",
      "Marks lanes where changing lanes or overtaking is discouraged, though not strictly forbidden.",
    ],
  },
  "/road-line/centre-lines/312-overtaking-not-allowed-only-opposite-direction-can-overtake-.png": {
    decoys: [
      "A broken line on your side, solid on the other. You may overtake with care; oncoming traffic may not cross to overtake you.",
      "A solid centre line. Overtaking is not allowed from either direction — treat it as a wall.",
      "A broken centre line on both sides. Traffic in both directions may overtake freely.",
      "Marks lanes where changing lanes or overtaking is discouraged, though not strictly forbidden.",
    ],
  },
  "/road-line/edge-lines/313-standard-roadside-edge-line.png": {
    decoys: [
      "Marks a stretch of roadside where parking is not allowed.",
      "Marks a stretch of roadside where you may not stop or park, even briefly.",
      "A solid centre line — do not cross it.",
      "Marks a cycle lane along the road edge.",
    ],
  },
  "/road-line/edge-lines/314-no-parking-on-roadside-edge-line.png": {
    decoys: [
      "Marks a stretch of roadside where you may not stop or park, even briefly.",
      "The standard line marking the edge of the carriageway. Keep inside it.",
      "Marks a loading zone for goods vehicles.",
      "Marks roadside parking where charges apply.",
    ],
  },
  "/road-line/edge-lines/315-opening-on-roadside-edge-line-building-entrances-etc.png": {
    decoys: [
      "Marks a stretch of roadside where parking is allowed.",
      "Marks a bus stop along the road edge.",
      "Marks the end of the road shoulder.",
      "Marks a point where pedestrians may cross.",
    ],
  },
  "/road-line/edge-lines/316-strictly-no-parking-or-stopping-on-roadside-edge-line.png": {
    decoys: [
      "Marks a stretch of roadside where parking is not allowed, though you may stop briefly.",
      "The standard line marking the edge of the carriageway. Keep inside it.",
      "Marks a taxi stand along the road edge.",
      "Marks an emergency lane for ambulances only.",
    ],
  },
  "/road-line/lane-dividers/317-standard-lane-divider-on-highways-jkr-r5-and-urban-residenti.png": {
    decoys: [
      "The standard broken line dividing lanes travelling the same direction on highways and federal roads (JKR R6).",
      "The default centre line separating traffic travelling in opposite directions.",
      "Marks lanes where changing lanes or overtaking is discouraged, though not strictly forbidden.",
      "The standard line marking the edge of the carriageway.",
    ],
  },
  "/road-line/lane-dividers/318-standard-lane-divider-on-highways-jkr-r6-and-federal-roads.png": {
    decoys: [
      "The standard broken line dividing lanes travelling the same direction on highways and urban roads (JKR R5).",
      "The default centre line separating traffic travelling in opposite directions.",
      "Marks lanes where changing lanes or overtaking is discouraged, though not strictly forbidden.",
      "Marks a lane reserved for buses.",
    ],
  },
  "/road-line/lane-dividers/319-overtaking-and-changing-lanes-not-encouraged-lane-divider.png": {
    decoys: [
      "Marks lanes where changing lanes or overtaking is strictly forbidden.",
      "The standard broken lane divider — change lanes freely when safe.",
      "Marks a lane reserved for buses.",
      "A solid centre line. Overtaking is not allowed from either direction.",
    ],
  },
  "/road-line/directional-markings/320-straight-arrow.png": {
    decoys: [
      "Painted in a lane that may go straight ahead or turn left.",
      "Painted in a lane that may go straight ahead or turn right.",
      "Painted to show the road ahead is one-way.",
      "Painted in a lane reserved for buses.",
    ],
  },
  "/road-line/directional-markings/321-straight-or-turn-left-arrow.png": {
    decoys: [
      "Painted in a lane that must go straight ahead at the junction.",
      "Painted in a lane that may go straight ahead or turn right.",
      "Painted in a lane reserved for turning left.",
      "Painted in a lane that may go straight ahead, turn left, or turn right.",
    ],
  },
  "/road-line/directional-markings/322-straight-or-turn-right-arrow.png": {
    decoys: [
      "Painted in a lane that must go straight ahead at the junction.",
      "Painted in a lane that may go straight ahead or turn left.",
      "Painted in a lane reserved for turning right.",
      "Painted in a lane that may go straight ahead, turn left, or turn right.",
    ],
  },
  "/road-line/directional-markings/323-turn-left-arrow.png": {
    decoys: [
      "Painted in a lane reserved for turning right.",
      "Painted in a lane that may go straight ahead or turn left.",
      "Painted in a lane that may turn left or right.",
      "Painted to show a detour to the left.",
    ],
  },
  "/road-line/directional-markings/324-turn-right-arrow.png": {
    decoys: [
      "Painted in a lane reserved for turning left.",
      "Painted in a lane that may go straight ahead or turn right.",
      "Painted in a lane that may turn left or right.",
      "Painted in a lane where a U-turn is allowed.",
    ],
  },
  "/road-line/directional-markings/325-turn-left-or-right-arrow.png": {
    decoys: [
      "Painted in a lane that may go straight ahead, turn left, or turn right.",
      "Painted in a lane reserved for turning left.",
      "Painted in a lane reserved for turning right.",
      "Painted in a lane that may go straight ahead or turn left.",
    ],
  },
  "/road-line/directional-markings/326-straight-or-turn-left-or-right-arrow.png": {
    decoys: [
      "Painted in a lane that may turn left or right, but not go straight.",
      "Painted in a lane that must go straight ahead at the junction.",
      "Painted in a lane that may go straight ahead or turn right.",
      "Painted to warn of a roundabout ahead.",
    ],
  },
  "/road-line/directional-markings/327-u-turn-arrow.png": {
    decoys: [
      "Painted where a U-turn is not allowed.",
      "Painted in a lane reserved for turning right.",
      "Painted where a P-turn loop begins.",
      "Painted at the entry to a roundabout.",
    ],
  },
  "/road-line/directional-markings/328-junction-direction-lettering-with-arrow-option-1.png": {
    decoys: [
      "Lettering naming the town you are entering.",
      "Lettering marking a lane reserved for buses.",
      "Lettering showing the speed limit.",
      "Lettering warning that the road ahead is closed.",
    ],
  },
  "/road-line/directional-markings/329-junction-direction-lettering-with-arrow-and-route-code-optio.png": {
    decoys: [
      "Lettering naming the town you are entering and its postcode.",
      "Lettering showing your kilometre position on the road.",
      "Lettering showing the toll code of the next plaza.",
      "Lettering showing the bus route number for the lane.",
    ],
  },
  "/road-line/other-types/330-awas-caution-lettering.png": {
    decoys: [
      'Painted lettering meaning "slow down" — reduce your speed here.',
      'Painted lettering meaning "stop" — stop at the line ahead.',
      'Painted lettering meaning "school" — children may be crossing.',
      'Painted lettering meaning "keep clear" — do not stop here.',
    ],
  },
  "/road-line/other-types/331-perlahan-slow-down-lettering.png": {
    decoys: [
      'Painted lettering meaning "caution" — a hazard is ahead, so slow down and pay attention.',
      'Painted lettering meaning "stop" — stop at the line ahead.',
      'Painted lettering meaning "give way" — let other traffic go first.',
      'Painted lettering meaning "keep clear" — do not stop here.',
    ],
  },
  "/road-line/other-types/332-bus-lane-divider.png": {
    decoys: [
      "A marked box on the road reserved for buses to stop.",
      "Marks a lane shared by buses and taxis.",
      "The standard lane divider — change lanes freely.",
      "Marks a lane reserved for heavy vehicles.",
    ],
  },
  "/road-line/other-types/333-bus-stop.png": {
    decoys: [
      "A marked box on the road reserved for taxis waiting for passengers.",
      "A yellow box junction — do not stop inside it.",
      "A marked box for lorries loading and unloading.",
      "A marked box for school buses only.",
    ],
  },
  "/road-line/other-types/334-taxi-stand.png": {
    decoys: [
      "A marked box on the road reserved for buses to stop and pick up passengers.",
      "A marked box for e-hailing pick-ups only.",
      "A marked box for disabled parking.",
      "A yellow box junction — do not stop inside it.",
    ],
  },
  "/road-line/other-types/335-give-way.png": {
    decoys: [
      "Painted lettering at a stop line, telling you to stop completely.",
      'Painted lettering meaning "slow down" — reduce your speed here.',
      'Painted lettering meaning "caution" — a hazard is ahead.',
      "Painted lettering marking a pedestrian crossing.",
    ],
  },
  "/road-line/other-types/336-transverse-rumble-strip-usually-placed-before-junctions-toll.png": {
    decoys: [
      "Raised strips along the road shoulder that alert you if you drift off the carriageway.",
      "A speed hump — slow to walking pace.",
      "A pedestrian crossing painted across the road.",
      "The stop line at a toll plaza booth.",
    ],
  },
  "/road-line/other-types/337-shoulder-rumble-strips-usually-placed-on-highways-at-very-ha.png": {
    decoys: [
      "Raised strips across the lane before a junction or toll plaza, telling you to slow down.",
      "Marks an emergency lane you may drive in when traffic is slow.",
      "Marks a cycle lane on the road shoulder.",
      "Marks a shoulder where parking is not allowed.",
    ],
  },
  "/road-line/other-types/338-touch-n-go-marker-at-toll-plazas.GIF": {
    decoys: [
      "Marks a lane at a toll plaza reserved for SmartTAG payment.",
      "Marks a lane at a toll plaza reserved for RFID (MyRFID) payment.",
      "Marks a lane at a toll plaza where you can top up a Touch 'n Go card.",
      "Marks a lane at a toll plaza for cash payment.",
    ],
  },
  "/road-line/other-types/339-smarttag-marker-at-toll-plazas.GIF": {
    decoys: [
      "Marks a lane at a toll plaza reserved for Touch 'n Go card payment.",
      "Marks a lane at a toll plaza reserved for RFID (MyRFID) payment.",
      "Marks a lane at a toll plaza where SmartTAG devices are sold.",
      "Marks a lane at a toll plaza for cash payment.",
    ],
  },
  "/road-line/other-types/340-rfidtag-also-known-as-myrfid-marker-at-toll-plazas.png": {
    decoys: [
      "Marks a lane at a toll plaza reserved for SmartTAG payment.",
      "Marks a lane at a toll plaza reserved for Touch 'n Go card payment.",
      "Marks a lane at a toll plaza for heavy vehicles only.",
      "Marks a lane at a toll plaza for cash payment.",
    ],
  },
};
