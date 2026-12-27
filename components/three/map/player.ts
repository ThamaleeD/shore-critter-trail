// Where "you" are on the map, shared by the player dot, the camera (follow mode) and the critters
// (they react when you come close). For now you walk by tapping the ground; later this comes from GPS.

import { Vector3 } from "three";
import { SAMPLE_PLAYER_POSITION } from "@/lib/trail-data";

export const player = {
  position: new Vector3(SAMPLE_PLAYER_POSITION[0], 0, SAMPLE_PLAYER_POSITION[1]),
  target: null as Vector3 | null, // where you're walking to
  following: false, // camera follows you
};

export const WALK_SPEED = 5; // map units per second (fast, so it's fun to try)
export const NOTICE_DISTANCE = 7; // critters notice you within this distance
