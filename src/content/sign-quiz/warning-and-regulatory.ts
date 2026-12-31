import type { SignQuizEntries } from "./types";

export const SHAPE_AND_COLOUR: SignQuizEntries = {
  "/signboard/warning-diamond-sign.svg": {
    answer: "Warns of a hazard ahead. Slow down and stay alert until you are past it.",
    decoys: [
      "Gives an instruction you must follow, such as a required direction.",
      "Tells you that an action is forbidden on the road ahead.",
      "Tells you to give way to traffic already on the road ahead.",
      "Shows the route and distance to places ahead so you can plan your lane.",
    ],
  },
  "/signboard/white-circle-red-border-sign.png": {
    decoys: [
      "The road ahead is closed to all traffic in both directions.",
      "You must stop here and wait until the road ahead is clear.",
      "Stopping and parking are not allowed along this road.",
      "Marks the end of a one-way street — two-way traffic resumes.",
    ],
  },
  "/signboard/blue-circle.png": {
    answer: "You must keep to the right of the divider or obstruction ahead.",
    decoys: [
      "You may pass the divider ahead on either side.",
      "Turning right is not allowed at the divider ahead.",
      "The road ahead bends sharply to the right.",
      "Traffic from the right has priority at the junction ahead.",
    ],
  },
  "/signboard/rectangle-sign.png": {
    answer: "Shows the route and distance to places ahead so you can plan your lane.",
    decoys: [
      "Tells you which lane you must use until the next junction.",
      "Marks the boundary where a new state or district begins.",
      "Lists the speed limit for each lane on the road ahead.",
      "Tells you the road ahead is a tolled expressway.",
    ],
  },
};

export const WARNING_SIGNS: SignQuizEntries = {
  "/signboard/warning-sign/005-crossroad-intersection.svg": {
    answer: "A crossroad is ahead — traffic may join from both the left and the right.",
    decoys: [
      "A hospital or first-aid post is ahead — watch for ambulances.",
      "A T-junction is ahead — the road you are on ends.",
      "Two roads cross ahead and you have priority over the side traffic.",
      "A railway crossing without gates is ahead.",
    ],
  },
  "/signboard/warning-sign/006-left-curve.svg": {
    answer: "The road bends to the left ahead. Ease off and take the bend at a steady speed.",
    decoys: [
      "The road bends to the right ahead. Ease off and take the bend at a steady speed.",
      "A series of bends starts ahead, the first one to the left.",
      "A side road joins from the left ahead.",
      "The left lane ends ahead — merge into the right lane.",
    ],
  },
  "/signboard/warning-sign/007-right-curve.svg": {
    answer: "The road bends to the right ahead. Ease off and take the bend at a steady speed.",
    decoys: [
      "The road bends to the left ahead. Ease off and take the bend at a steady speed.",
      "A series of bends starts ahead, the first one to the right.",
      "A side road joins from the right ahead.",
      "The right lane ends ahead — merge into the left lane.",
    ],
  },
  "/signboard/warning-sign/008-winding-road.svg": {
    answer: "A series of bends is ahead. Slow down and stay in your lane through them.",
    decoys: [
      "A single sharp bend is ahead. Slow down before you reach it.",
      "The road ahead is slippery when wet — avoid braking hard.",
      "A steep, winding climb is ahead — change to a lower gear.",
      "The road ahead zigzags between lanes — follow the diversion.",
    ],
  },
  "/signboard/warning-sign/009-children.svg": {
    answer: "Children may be nearby, often near a school. Slow down and watch for them crossing.",
    decoys: [
      "A pedestrian crossing is ahead — give way to anyone on it.",
      "A school bus stop is ahead — stop whenever the bus stops.",
      "A playground is next to the road — sounding your horn is not allowed.",
      "Pedestrians must walk facing traffic on this stretch.",
    ],
  },
  "/signboard/warning-sign/010-other-danger.svg": {
    answer: "A hazard not covered by other signs is ahead. Slow down and take extra care.",
    decoys: [
      "An accident has happened ahead — be ready to stop.",
      "A police checkpoint is ahead — slow down and be ready to stop.",
      "Emergency vehicles use this road — keep the lane clear.",
      "The road surface ahead is being repaired — expect delays.",
    ],
  },
  "/signboard/warning-sign/011-caution-option-1.svg": {
    answer: "Take extra care — a general hazard is ahead. Slow down until you are past it.",
    decoys: [
      "A roadblock is ahead — stop and wait for instructions.",
      "A traffic officer is directing traffic ahead.",
      "An accident-prone stretch has ended — you may resume normal speed.",
      "Emergency vehicles use this road — keep the lane clear.",
    ],
  },
  "/signboard/warning-sign/012-caution-option-2.png": {
    answer: "Take extra care — a general hazard is ahead. Slow down until you are past it.",
    decoys: [
      "A roadblock is ahead — stop and wait for instructions.",
      "The road ahead is closed; follow the signed diversion.",
      "An accident-prone stretch has ended — you may resume normal speed.",
      "A police checkpoint is ahead — slow down and be ready to stop.",
    ],
  },
  "/signboard/warning-sign/013-stop-sign-ahead.svg": {
    decoys: [
      "A Give Way sign is coming up. Begin slowing down so you can give way when you reach it.",
      "You must stop here and wait until the road ahead is clear.",
      "Traffic lights are coming up. Be ready to stop if they turn red.",
      "A police checkpoint is ahead — prepare to stop.",
    ],
  },
  "/signboard/warning-sign/014-yield-sign-ahead.svg": {
    decoys: [
      "A Stop sign is coming up. Begin slowing down so you can stop fully when you reach it.",
      "A roundabout is coming up. Give way to traffic already on it.",
      "Slow down and let other traffic go first. Stop if you need to.",
      "Traffic merges from the side ahead — you have priority over it.",
    ],
  },
  "/signboard/warning-sign/015-road-narrows.svg": {
    answer: "The road narrows on both sides ahead. Slow down and watch for oncoming traffic.",
    decoys: [
      "The road narrows on the left ahead. Slow down and keep clear of oncoming traffic.",
      "A narrow bridge is ahead — give way to oncoming traffic.",
      "Two lanes merge into one ahead — the right lane ends.",
      "The road ahead becomes a dual carriageway.",
    ],
  },
  "/signboard/warning-sign/016-road-narrows-on-the-left.svg": {
    answer: "The road narrows on the left ahead. Slow down and keep clear of oncoming traffic.",
    decoys: [
      "The road narrows on the right ahead. Slow down and keep clear of oncoming traffic.",
      "The road narrows on both sides ahead. Slow down and watch for oncoming traffic.",
      "The left lane is closed for roadworks ahead.",
      "A lane joins from the left ahead — watch for merging traffic.",
    ],
  },
  "/signboard/warning-sign/017-road-narrows-on-the-right.svg": {
    answer: "The road narrows on the right ahead. Slow down and keep clear of oncoming traffic.",
    decoys: [
      "The road narrows on the left ahead. Slow down and keep clear of oncoming traffic.",
      "The road narrows on both sides ahead. Slow down and watch for oncoming traffic.",
      "The right lane is closed for roadworks ahead.",
      "A lane joins from the right ahead — watch for merging traffic.",
    ],
  },
  "/signboard/warning-sign/018-traffic-signals-ahead.svg": {
    decoys: [
      "A railway crossing with warning lights is ahead.",
      "The traffic lights ahead are out of order — treat the junction as Give Way.",
      "A Stop sign is ahead — you must stop even if the road is clear.",
      "A police checkpoint is ahead. Be ready to stop when signalled.",
    ],
  },
  "/signboard/warning-sign/019-stacked-crossroad-junctions.svg": {
    answer: "Two crossroads are close together ahead. Watch for side traffic at both.",
    decoys: [
      "A staggered junction is ahead with side roads offset left and right.",
      "A dual carriageway crosses the road ahead.",
      "Two T-junctions are close together ahead on the same side.",
      "A crossroad ahead has a one-way side road.",
    ],
  },
  "/signboard/warning-sign/020-stacked-crossroad-junctions-no-entry-on-first-junction-on-th.svg": {
    decoys: [
      "The road ahead has two close junctions. Do not enter the first junction on the left — it is closed to traffic.",
      "The road ahead has two close junctions. Do not enter the second (far) junction on the right — it is closed to traffic.",
      "The road ahead has two close junctions. The first junction on the right is one-way out only.",
      "The road ahead has two close junctions. The first junction on the right has priority over you.",
    ],
  },
  "/signboard/warning-sign/021-stacked-crossroad-junctions-no-entry-on-first-junction-on-th.svg": {
    decoys: [
      "The road ahead has two close junctions. Do not enter the first junction on the right — it is closed to traffic.",
      "The road ahead has two close junctions. Do not enter the second (far) junction on the left — it is closed to traffic.",
      "The road ahead has two close junctions. The first junction on the left is one-way out only.",
      "The road ahead has two close junctions. The first junction on the left has priority over you.",
    ],
  },
  "/signboard/warning-sign/022-stacked-crossroad-junctions-no-entry-on-preceding-junction-o.svg": {
    decoys: [
      "The road ahead has two close junctions. Do not enter the second (far) junction on the left — it is closed to traffic.",
      "The road ahead has two close junctions. Do not enter the first junction on the right — it is closed to traffic.",
      "The road ahead has two close junctions. The far junction on the right is one-way out only.",
      "The road ahead has two close junctions. The far junction on the right has priority over you.",
    ],
  },
  "/signboard/warning-sign/023-stacked-crossroad-junctions-no-entry-on-preceding-junction-o.svg": {
    decoys: [
      "The road ahead has two close junctions. Do not enter the second (far) junction on the right — it is closed to traffic.",
      "The road ahead has two close junctions. Do not enter the first junction on the left — it is closed to traffic.",
      "The road ahead has two close junctions. The far junction on the left is one-way out only.",
      "The road ahead has two close junctions. The far junction on the left has priority over you.",
    ],
  },
  "/signboard/warning-sign/024-t-junction.svg": {
    answer: "The road ends at a T-junction ahead. Be ready to turn left or right.",
    decoys: [
      "A side road joins from the right ahead. Watch for traffic entering from it.",
      "A crossroad is ahead — traffic may join from both the left and the right.",
      "The road ahead is a dead end with no exit.",
      "A Y-junction is ahead — keep left to stay on the main road.",
    ],
  },
  "/signboard/warning-sign/025-crossroad-on-the-right.svg": {
    answer: "A side road joins from the right ahead. Watch for traffic entering from it.",
    decoys: [
      "A side road joins from the left ahead. Watch for traffic entering from it.",
      "A crossroad is ahead — traffic may join from both the left and the right.",
      "Traffic merges into your road from the right ahead. Be ready to let it in.",
      "The road ahead bends sharply to the right.",
    ],
  },
  "/signboard/warning-sign/026-crossroad-on-the-left.svg": {
    answer: "A side road joins from the left ahead. Watch for traffic entering from it.",
    decoys: [
      "A side road joins from the right ahead. Watch for traffic entering from it.",
      "A crossroad is ahead — traffic may join from both the left and the right.",
      "Traffic merges into your road from the left ahead. Be ready to let it in.",
      "The road ahead bends sharply to the left.",
    ],
  },
  "/signboard/warning-sign/027-traffic-merging-from-the-right.svg": {
    answer: "Traffic merges into your road from the right ahead. Be ready to let it in.",
    decoys: [
      "Traffic merges into your road from the left ahead. Be ready to let it in.",
      "A side road joins from the right ahead — you must stop at it.",
      "Two lanes merge into one ahead — the left lane ends.",
      "A slip road leaves your road to the right ahead.",
    ],
  },
  "/signboard/warning-sign/028-traffic-merging-from-the-left.svg": {
    answer: "Traffic merges into your road from the left ahead. Be ready to let it in.",
    decoys: [
      "Traffic merges into your road from the right ahead. Be ready to let it in.",
      "A side road joins from the left ahead — you must stop at it.",
      "Two lanes merge into one ahead — the right lane ends.",
      "A slip road leaves your road to the left ahead.",
    ],
  },
  "/signboard/warning-sign/029-roundabout.svg": {
    decoys: [
      "A roundabout is ahead. You have priority over traffic already on it.",
      "A U-turn point is ahead — use it to turn back.",
      "A mini roundabout is ahead — you may drive over the centre island.",
      "Traffic ahead is two-way — keep left and watch for oncoming vehicles.",
    ],
  },
  "/signboard/warning-sign/030-handicap-crossing.svg": {
    decoys: [
      "Parking ahead is reserved for disabled drivers (OKU).",
      "A hospital or rehabilitation centre is nearby.",
      "A wheelchair ramp is ahead — do not park across it.",
      "Elderly pedestrians may be crossing. Slow down and be ready to stop.",
    ],
  },
  "/signboard/warning-sign/031-narrow-bridge.svg": {
    answer: "A narrow bridge is ahead. Slow down and give way to oncoming traffic if needed.",
    decoys: [
      "The road narrows on both sides ahead. Slow down and watch for oncoming traffic.",
      "A low bridge is ahead — check your vehicle's height.",
      "A weight-restricted bridge is ahead — heavy vehicles must not cross.",
      "An opening drawbridge is ahead — stop when the lights flash.",
    ],
  },
  "/signboard/warning-sign/032-obstacle-on-road-ahead.svg": {
    decoys: [
      "Falling rocks may be lying on the road ahead.",
      "A road hump is ahead — slow down before you reach it.",
      "Roadworks are ahead — follow the signed diversion.",
      "A broken-down vehicle is ahead — move into the emergency lane.",
    ],
  },
  "/signboard/warning-sign/033-pass-either-side-options-1.svg": {
    decoys: [
      "You must keep to the left of the obstruction ahead.",
      "The road splits ahead — the two lanes lead to different places.",
      "A dual carriageway ends ahead — two-way traffic follows.",
      "Traffic merges from both sides ahead.",
    ],
  },
  "/signboard/warning-sign/034-two-way-traffic.svg": {
    decoys: [
      "The road ahead is one-way only — all traffic travels in your direction.",
      "A dual carriageway starts ahead.",
      "Overtaking is allowed on this stretch in both directions.",
      "Traffic ahead is diverted onto the opposite side of the road.",
    ],
  },
  "/signboard/warning-sign/035-landslide-area.png": {
    decoys: [
      "The road surface ahead is uneven — slow down.",
      "A steep downhill slope is ahead — use a lower gear.",
      "The road edge is soft — keep away from the shoulder.",
      "A quarry is ahead — watch for trucks entering the road.",
    ],
  },
  "/signboard/warning-sign/036-gated-railroad-crossing-ahead.svg": {
    answer: "A railway crossing with gates is ahead. Slow down and be ready to stop for a train.",
    decoys: [
      "A railway crossing without gates is ahead — look both ways before crossing.",
      "A toll barrier is ahead — slow down for the boom gate.",
      "A railway runs alongside the road ahead.",
      "A factory gate is ahead — watch for vehicles leaving it.",
    ],
  },
  "/signboard/warning-sign/037-downhill-slope-ahead-with-gradient-of-10.svg": {
    decoys: [
      "The road climbs steeply at a 10% gradient. Change to a lower gear so you keep enough power to climb safely.",
      "The road drops at 10% — heavy vehicles must stop and check their brakes first.",
      "The road descends for the next 10 kilometres.",
      "The road ahead ends at a river bank — reduce speed by 10%.",
    ],
  },
  "/signboard/warning-sign/038-uphill-slope-ahead-with-gradient-of-10.svg": {
    decoys: [
      "The road drops steeply at a 10% gradient. Change to a lower gear and control your speed with the engine, not just the brakes.",
      "The road climbs for the next 10 kilometres.",
      "The road climbs at 10% — heavy vehicles must use the right lane.",
      "The road ahead rises over a hump bridge — reduce speed by 10%.",
    ],
  },
  "/signboard/warning-sign/041-reduce-speed.png": {
    decoys: [
      "A lower speed limit starts here. Slow down to the limit shown before you reach it.",
      "The speed limit zone ends here — normal speed resumes.",
      "Keep a safe distance from the vehicle in front.",
      "Slow-moving vehicles must use the left lane.",
    ],
  },
  "/signboard/warning-sign/042-reduce-speed-with-speed-limit.png": {
    decoys: [
      "Slow down now — conditions ahead require a lower speed.",
      "The speed shown is the minimum speed allowed on this road.",
      "The speed limit shown ends here.",
      "The speed limit shown applies only to heavy vehicles.",
    ],
  },
  "/signboard/warning-sign/043-heavy-vehicles-keep-left.png": {
    decoys: [
      "Heavy vehicles are not allowed on this road.",
      "Heavy vehicles are not allowed to overtake here.",
      "Heavy vehicles must use the right lane to climb.",
      "Keep to the left lane, moving right only when overtaking.",
    ],
  },
  "/signboard/warning-sign/044-keep-left-except-overtaking.png": {
    decoys: [
      "Heavy vehicles must keep to the left lane here.",
      "You must keep to the left of the divider or obstruction ahead.",
      "Overtaking other vehicles is not allowed on this stretch of road.",
      "The left lane is reserved for slow-moving vehicles only.",
    ],
  },
  "/signboard/warning-sign/045-tunnel-height-limit.png": {
    decoys: [
      "A tunnel is ahead — switch on your headlights.",
      "A narrow tunnel is ahead — vehicles wider than shown must not enter.",
      "A tunnel is ahead — overtaking inside it is not allowed.",
      "A low bridge is ahead — heavy vehicles must use the service road.",
    ],
  },
  "/signboard/warning-sign/046-foggy-area.svg": {
    decoys: [
      "The road ahead is exposed to strong crosswinds.",
      "Smoke from open burning may reduce visibility ahead.",
      "The road ahead is slippery after rain — avoid braking hard.",
      "Heavy rain area — switch on your hazard lights while driving.",
    ],
  },
  "/signboard/warning-sign/047-high-voltage-area.png": {
    decoys: [
      "A power station is nearby — no entry for unauthorised vehicles.",
      "Lightning-prone area — do not stop in the open during storms.",
      "An electric vehicle charging point is ahead.",
      "Overhead cables ahead — vehicles taller than the limit must not pass.",
    ],
  },
};

export const PROHIBITION_AND_MANDATORY_SIGNS: SignQuizEntries = {
  "/signboard/prohibition-sign/048-stop-sign.svg": {
    decoys: [
      "Slow down and let other traffic go first. Stop only if you need to.",
      "A Stop sign is coming up ahead — prepare to stop.",
      "Police checkpoint — stop and show your documents.",
      "Vehicles are not allowed to enter this road from this direction.",
    ],
  },
  "/signboard/prohibition-sign/049-no-left-turn.svg": {
    decoys: [
      "You must turn left here.",
      "Turning right here is not allowed.",
      "Making a U-turn to the left here is not allowed.",
      "The left lane is closed ahead.",
    ],
  },
  "/signboard/prohibition-sign/050-no-right-turn.svg": {
    decoys: [
      "You must turn right here.",
      "Turning left here is not allowed.",
      "Making a U-turn here is not allowed.",
      "The right lane is closed ahead.",
    ],
  },
  "/signboard/prohibition-sign/051-no-u-turn.svg": {
    decoys: [
      "Making a P-turn here is not allowed.",
      "Turning right here is not allowed.",
      "A U-turn point is ahead.",
      "U-turns here are allowed only for buses.",
    ],
  },
  "/signboard/prohibition-sign/052-no-entry.svg": {
    decoys: [
      "The road ahead is closed to all traffic in both directions.",
      "Stopping and parking are not allowed along this road.",
      "Stop here and wait until the road ahead is clear.",
      "Traffic on this street may only travel in the direction shown.",
    ],
  },
  "/signboard/prohibition-sign/053-vehicles-above-8-tonnes-not-allowed-to-enter-road.svg": {
    decoys: [
      "Vehicles longer than 8 metres are not allowed to enter this road.",
      "Vehicles taller than 8 metres are not allowed to enter this road.",
      "Vehicles must keep at least 8 metres apart on this road.",
      "Vehicles over 8 tonnes must keep to the left lane.",
    ],
  },
  "/signboard/prohibition-sign/054-height-limit-usually-found-below-bridges-and-overpasses.svg": {
    answer: "Vehicles taller than the height shown are not allowed to pass.",
    decoys: [
      "Vehicles wider than the width shown are not allowed to pass.",
      "Vehicles heavier than the weight shown are not allowed to pass.",
      "Vehicles longer than the length shown are not allowed to pass.",
      "Keep at least the distance shown from the vehicle ahead.",
    ],
  },
  "/signboard/prohibition-sign/055-road-width-limit.svg": {
    decoys: [
      "Vehicles taller than the height shown are not allowed to pass.",
      "Vehicles heavier than the weight shown are not allowed to pass.",
      "Vehicles longer than the length shown are not allowed to pass.",
      "The road ahead narrows to the width shown — take turns with oncoming traffic.",
    ],
  },
  "/signboard/prohibition-sign/056-motorcycle-not-allowed-on-this-road.svg": {
    decoys: [
      "This lane is reserved for motorcycles.",
      "Motorcycles are not allowed to overtake on this road.",
      "Motorcycles must stop at the rain shelter ahead.",
      "Only motorcycles may use this road.",
    ],
  },
  "/signboard/prohibition-sign/057-heavy-vehicles-not-allowed-on-this-road.svg": {
    decoys: [
      "Heavy vehicles are not allowed to overtake here.",
      "Heavy vehicles must keep to the left lane here.",
      "Vehicles weighing more than 8 tonnes are not allowed to enter this road.",
      "Lorries and buses are not allowed to use the right-hand lane.",
    ],
  },
  "/signboard/prohibition-sign/058-bicycle-and-tricycle-not-allowed-on-this-road.svg": {
    decoys: [
      "Bicycles are not allowed on this road.",
      "This lane is reserved for bicycles and tricycles.",
      "Trishaws are not allowed on this road.",
      "Bicycles and tricycles must keep to the left lane.",
    ],
  },
  "/signboard/prohibition-sign/059-slow-moving-vehicles-not-allowed-on-this-road.png": {
    decoys: [
      "Slow-moving vehicles must keep to the left lane.",
      "The speed shown is the minimum speed allowed on this road.",
      "Farm tractors must give way to all other traffic.",
      "Heavy vehicles are not allowed on this road.",
    ],
  },
  "/signboard/prohibition-sign/060-bicycle-not-allowed-on-this-road.svg": {
    decoys: [
      "Bicycles and tricycles are not allowed on this road.",
      "This lane is reserved for bicycles.",
      "Bicycles must be pushed, not ridden, on this stretch.",
      "Motorcycles are not allowed on this road.",
    ],
  },
  "/signboard/prohibition-sign/061-no-parking.svg": {
    decoys: [
      "Stopping your vehicle here, even briefly, is not allowed.",
      "Parking here is allowed only for loading and unloading.",
      "Parking ahead is for permit holders only.",
      "No entry to the car park from this side.",
    ],
  },
  "/signboard/prohibition-sign/062-no-stopping.svg": {
    decoys: [
      "Stopping and leaving your vehicle here is not allowed.",
      "Stopping here is allowed only to pick up passengers.",
      "You must not stop inside the yellow box at the junction.",
      "Parking on this side is not allowed on odd-numbered days.",
    ],
  },
  "/signboard/prohibition-sign/063-no-honking-area.svg": {
    decoys: [
      "Loud music from vehicles is not allowed in this area.",
      "Sound your horn before entering the bend ahead.",
      "Engines must be switched off while waiting here.",
      "Hospital area — sound your horn only in an emergency.",
    ],
  },
  "/signboard/prohibition-sign/064-yield.svg": {
    decoys: [
      "Stop completely. Wait until the road is clear before you move again.",
      "A Give Way sign is coming up ahead — begin slowing down.",
      "Traffic from the other direction must give way to you.",
      "Merge into the lane on your right.",
    ],
  },
  "/signboard/prohibition-sign/065-stop-children-crossing.svg": {
    decoys: [
      "A school is nearby — reduce your speed to 30 km/h.",
      "Children may be nearby. Slow down and watch for them crossing.",
      "Stop here — a school bus is dropping off pupils.",
      "Pedestrians must stop and wait for a gap in traffic.",
    ],
  },
  "/signboard/prohibition-sign/066-no-overtaking.svg": {
    decoys: [
      "Heavy vehicles are not allowed to overtake here.",
      "Keep to the left lane, moving right only when overtaking.",
      "Overtaking on this stretch is allowed only on the left.",
      "You are entering a two-way stretch of road. Keep left.",
    ],
  },
  "/signboard/prohibition-sign/067-overtaking-for-heavy-vehicles-not-allowed.png": {
    decoys: [
      "Overtaking other vehicles is not allowed on this stretch of road.",
      "Heavy vehicles are not allowed on this road.",
      "Heavy vehicles must keep to the left lane here.",
      "Other vehicles are not allowed to overtake heavy vehicles here.",
    ],
  },
  "/signboard/prohibition-sign/068-lorry-and-bus-are-not-allowed-on-the-right-lane.png": {
    decoys: [
      "Lorries and buses must use the right lane to overtake.",
      "Lorries and buses are not allowed on this road.",
      "The right lane is reserved for buses only.",
      "Heavy vehicles are not allowed to overtake here.",
    ],
  },
  "/signboard/mandatory-sign/070-turn-left.svg": {
    decoys: [
      "Turning left here is not allowed.",
      "You must keep to the left of the divider or obstruction ahead.",
      "The road ahead bends to the left.",
      "A detour to the left is ahead.",
    ],
  },
  "/signboard/mandatory-sign/071-turn-right.svg": {
    decoys: [
      "Turning right here is not allowed.",
      "You must keep to the right of the divider or obstruction ahead.",
      "The road ahead bends to the right.",
      "A detour to the right is ahead.",
    ],
  },
  "/signboard/mandatory-sign/072-bicycle-lane.svg": {
    decoys: [
      "Bicycles are not allowed on this road.",
      "A bicycle crossing is ahead — watch for cyclists.",
      "Bicycles must give way to pedestrians here.",
      "This lane is reserved for cargo bicycles.",
    ],
  },
  "/signboard/mandatory-sign/073-only-vehicles-shown-allowed.svg": {
    decoys: [
      "The vehicle types pictured on the sign are not allowed on this road.",
      "The vehicle types pictured must keep to the left lane.",
      "Parking here is only for the vehicle types pictured.",
      "The vehicle types pictured may use this lane only at peak hours.",
    ],
  },
  "/signboard/mandatory-sign/074-keep-left.svg": {
    decoys: [
      "An obstruction sits ahead. You may pass on either side of it.",
      "You must turn left here.",
      "Keep to the left lane, moving right only when overtaking.",
      "The road ahead bends to the left.",
    ],
  },
  "/signboard/mandatory-sign/075-go-straight.svg": {
    decoys: [
      "Traffic on this street may only travel in the direction shown.",
      "Stay in your lane — changing lanes ahead is not allowed.",
      "The road ahead is straight for the next kilometre.",
      "Straight ahead is closed — you must turn.",
    ],
  },
  "/signboard/mandatory-sign/076-sign.svg": {
    decoys: [
      "This lane is reserved for bicycles.",
      "This lane is reserved for trishaws.",
      "Cargo bicycles are not allowed on this road.",
      "A loading bay for delivery bicycles is ahead.",
    ],
  },
  "/signboard/mandatory-sign/077-sign.svg": {
    decoys: [
      "Motorcycles are not allowed on this road.",
      "This lane is reserved for bicycles.",
      "Motorcycles must stop at the rain shelter ahead.",
      "This lane is reserved for motorcycles only at peak hours.",
    ],
  },
  "/signboard/mandatory-sign/078-sign.svg": {
    decoys: [
      "This lane is reserved for cargo bicycles.",
      "Trishaws are not allowed on this road.",
      "This lane is reserved for bicycles and tricycles.",
      "A trishaw parking area is ahead.",
    ],
  },
  "/signboard/mandatory-sign/079-pass-either-side-options-2.svg": {
    decoys: [
      "You must keep to the left of the divider or obstruction ahead.",
      "The road splits ahead into two separate routes.",
      "Traffic merges from both sides ahead.",
      "You are entering a two-way stretch of road. Keep left.",
    ],
  },
  "/signboard/mandatory-sign/080-bicycle-lane-with-description-rectangular-4.png": {
    decoys: [
      "Bicycles are not allowed at the times shown on the panel.",
      "This lane is shared by buses and bicycles.",
      "A bicycle crossing is ahead — check the panel for its distance.",
      "Bicycle parking is available as described on the panel.",
    ],
  },
  "/signboard/mandatory-sign/081-one-way-street.png": {
    decoys: [
      "Vehicles are not allowed to enter this road from this direction.",
      "You must turn in the direction shown at the junction.",
      "You are entering a two-way stretch of road.",
      "Traffic must keep to the lane the arrow points to.",
    ],
  },
};
