// The staged scenes behind ?shot=start|play|action|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (aim at the nearest shadow, chase embers
// when they are close, otherwise hold a ring around the lantern and keep
// clear of shadows), so every frame is what a short game really looks
// like and the same seed always gives the same frame.

import { LANTERN, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 16;
const ACTION_MAX_SECONDS = 120;
const END_LIMIT_SECONDS = 600;
const END_GOOD_SECONDS = 18;

function nearestShadow(state, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const shadow of state.shadows) {
    const dist = Math.hypot(shadow.x - x, shadow.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = shadow;
    }
  }
  return best;
}

function nearestEmber(state, x, y, maxDist) {
  let best = null;
  let bestDist = maxDist;
  for (const ember of state.embers) {
    const dist = Math.hypot(ember.x - x, ember.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = ember;
    }
  }
  return best;
}

/**
 * The autopilot's input for one step. `skilled` plays to survive;
 * unskilled drifts and stops firing after END_GOOD_SECONDS, so the end
 * scene is a real loss with a real score behind it.
 */
function autopilotInput(state, skilled) {
  const keeper = state.keeper;
  const threat = nearestShadow(state, keeper.x, keeper.y);
  const aim = threat ?? nearestShadow(state, LANTERN.x, LANTERN.y);
  const aimX = aim === null ? LANTERN.x : aim.x;
  const aimY = aim === null ? LANTERN.y : aim.y;

  let targetX = LANTERN.x + 210;
  let targetY = LANTERN.y + 60;
  if (skilled) {
    const ember = nearestEmber(state, keeper.x, keeper.y, 320);
    if (ember !== null) {
      targetX = ember.x;
      targetY = ember.y;
    } else {
      // Hold a ring around the lantern, on the far side of the threat.
      const away = threat === null
        ? Math.atan2(keeper.y - LANTERN.y, keeper.x - LANTERN.x)
        : Math.atan2(keeper.y - threat.y, keeper.x - threat.x);
      targetX = LANTERN.x + Math.cos(away) * 230;
      targetY = LANTERN.y + Math.sin(away) * 230;
    }
  } else {
    // Drift slowly toward the lantern and stop defending.
    targetX = LANTERN.x + (keeper.x - LANTERN.x) * 0.9;
    targetY = LANTERN.y + (keeper.y - LANTERN.y) * 0.9;
  }
  const dx = targetX - keeper.x;
  const dy = targetY - keeper.y;
  const length = Math.hypot(dx, dy) || 1;
  return {
    moveX: dx / length,
    moveY: dy / length,
    firing: skilled || state.time < END_GOOD_SECONDS,
    aimX,
    aimY,
    touchX: null,
    touchY: null,
  };
}

/** Run the world forward with the autopilot until `stop` says enough. */
function playForward(world, stop, skilled) {
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    const events = world.step(STEP, autopilotInput(world.state, skilled), false);
    if (events & EVENT_OVER) break;
    if (stop(world.state)) break;
  }
}

/**
 * Set `world` to the named scene (start, play, action or end; any other
 * name is start) and return the screen to draw over it and the best
 * score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'action' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { moveX: 0, moveY: 0, firing: false, aimX: 640, aimY: 200, touchX: null, touchY: null }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'action') {
    // Stop the instant wave 3 is busy; do not play on, or the frame
    // catches the wave already cleared and empty.
    playForward(world, (state) => state.wave >= 3 && state.shadows.length >= 6, true);
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    playForward(world, (state) => state.time > END_LIMIT_SECONDS, false);
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // Stop at 26 s, or earlier when a wave is at its busiest, so the frame
  // always shows a fight, never the lull between waves.
  playForward(world, (state) => state.time >= PLAY_SECONDS || state.shadows.length >= 8, true);
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
