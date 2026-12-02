// The owner (C): wakes in stages from the noise, gets out of bed, searches,
// chases the cat and catches it. He doesn't look under things: a cat that has
// made it into a hiding place is safe there (tuning.owner.looksUnder turns
// Christina's hiding-spot checks, below, back on).
//
// Built around Christina's state machine and behaviour tree
// (ownerStateMachine.js, behaviorTree.js), which turn the wake level and the
// last noise into a stage (asleep, stirring, sittingUp, standing, awake) and
// an action (idle, investigate, search, checkHidingSpot, returnToBed). This
// module carries the actions out in the room:
//
//  - In bed he hears from his pillow. Sitting up he can see down the bed, and
//    seeing the cat from there wakes him fast.
//  - Standing, he gets up on the north side of the bed and walks A* paths
//    (navigation.js: a fine grid of the open floor, pulled straight, so he goes
//    round furniture close to it) as a kinematic body, so props and the cat are
//    pushed aside but nothing static is walked through.
//  - search: walk to the noise, look around, then sweep that part of the room
//    (Antara's search anchors, nearest first), then (with looksUnder) check the
//    hiding spot nearest to it. checkHidingSpot: crouch at the spot's check point and look
//    in with a low eye (A's hiding volumes); the bed skirt still hides a cat
//    under the bed, the desk does not. returnToBed: walk back and wait by the
//    bed until the wake meter has calmed down, then lie down.
//  - Sight (vision.js) while he is up: the cat in view fills a "spotted"
//    meter and he chases it; kept in view long enough (spotTime, quicker up
//    close, slower at the edge of his view), or seen within catchRadius, it is
//    caught. Out of view the meter drains, and after a
//    while he searches where he last saw it.
//
// The body is the owner's position. (The state machine used to move its own
// `position` to the noise; Antara's Nov 5 update fixed that and the stages
// stepping down, both from the code review in the README.)
//
// Headings follow the cat's: h faces (cos h, 0, -sin h). No Three.js.

import * as CANNON from 'cannon-es';
import { OWNER, PROP, DEBRIS, CAT } from '../core/groups.js';
import { HIDING_VOLUMES } from '../collision/index.js';
import { createOwnerAI } from './ownerStateMachine.js';
import { createNavigator } from './navigation.js';
import { seesCat } from './vision.js';
import { BED_HEAD, BED_LIE, BED_SIT_EYE, IN_BED_FACING, BEDSIDE } from './home.js';

const UP_STAGES = new Set(['standing', 'awake']);
const UP_MOTORS = new Set(['walking', 'scanning', 'crouching', 'waiting', 'chasing']);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const headingTo = (from, to) => Math.atan2(-(to.z - from.z), to.x - from.x);
// His head in bed: how far it turns (rad, over a shoulder), how fast (rad/s), what counts as
// behind him (rad off his facing), and how near his head a target is too near to follow (m).
const HEAD_MAX = 1.2, HEAD_RATE = 1.6, HEAD_BEHIND = 2.2, HEAD_NEAR = 0.6;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const SAME_PLACE = 1.0; // m: a noise or sighting this near where he has already looked round is no new lead
const VISION_EVERY = 4; // substeps between sight checks (30 Hz at 120 Hz)

// Antara's search anchors: places to look from in each part of the room.
// Some sit in furniture; the path then ends at the nearest free spot.
const SEARCH_ANCHORS = {
  northWest: [{ x: -2.3, z: -2.1 }, { x: -1.2, z: -1.8 }, { x: -0.8, z: -0.6 }],
  northEast: [{ x: 1.8, z: -2.2 }, { x: 2.3, z: -1.3 }, { x: 0.8, z: -1.2 }],
  southWest: [{ x: -1.8, z: 2.2 }, { x: -0.7, z: 2.0 }, { x: -1.1, z: 1.0 }],
  southEast: [{ x: 2.0, z: 2.3 }, { x: 2.4, z: 1.3 }, { x: 0.8, z: 1.8 }],
  west: [{ x: -2.6, z: -0.5 }, { x: -2.1, z: 1.0 }, { x: -1.0, z: -1.8 }],
  east: [{ x: 2.6, z: 0.8 }, { x: 2.2, z: -1.1 }, { x: 1.0, z: 2.2 }],
  center: [{ x: 0.6, z: 0.3 }, { x: -0.6, z: 1.4 }, { x: 1.8, z: -1.3 }],
};

// The original room's bed (home.js): where he lies, sits up and gets out.
const ORIGINAL_HOME = {
  head: BED_HEAD, lie: BED_LIE, sitEye: BED_SIT_EYE, facing: IN_BED_FACING,
  bedside: BEDSIDE, bedsideHeading: 0, waitLookAt: { x: 0, z: -1.0 },
};

/**
 * @param {ReturnType<import('../physics/world.js').createPhysicsWorld>} physics
 * @param {object} opts
 * @param {ReturnType<import('../player/cat.js').createCat>} [opts.cat]
 * @param {{level: number, raise: (to: number) => void}} opts.wake  the noise model's meter
 * @param {() => void} [opts.onCaught]
 * @param {(stage: string, previous: string) => void} [opts.onStage]
 * @param {ReturnType<import('../levels/index.js').loadLevel>} [opts.level]  the level
 *   (src/levels); left out, or the original level, he plays the original room
 */
export function createOwner(physics, opts) {
  const cfg = physics.tuning.owner;
  const { cat, wake } = opts;
  const level = opts.level?.legacy ? null : opts.level;
  const home = level?.home ?? ORIGINAL_HOME;
  const volumes = level?.hidingVolumes ?? HIDING_VOLUMES;
  const anchorsFor = level?.searchAnchors ?? SEARCH_ANCHORS;
  const brain = createOwnerAI({ thresholds: cfg.thresholds, bedPosition: [home.lie.x, 0, home.lie.z] });
  const nav = createNavigator({ radius: cfg.radius, height: cfg.height, ...(level && { boxes: level.boxes, waypoints: level.waypoints }) });

  // Never asleep: a sleeping body ignores the velocities set to walk it.
  const body = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, allowSleep: false, collisionFilterGroup: OWNER, collisionFilterMask: 0 });
  body.addShape(new CANNON.Cylinder(cfg.radius, cfg.radius, cfg.height, 12));
  body.userData = { kind: 'owner' };
  physics.world.addBody(body);

  const state = {
    motor: 'inBed',     // inBed, gettingUp, walking, scanning, crouching, waiting, chasing, lyingDown, caught
    stage: 'asleep',
    action: 'idle',
    x: home.lie.x, z: home.lie.z, heading: home.facing,
    look: 0,            // extra yaw of his gaze: scanning, or turning his head in bed
    timer: 0,           // time left in a timed motor state
    progress: 0,        // 0..1 through getting up or lying down, for the renderer
    path: [],
    purpose: null,      // why he is walking: 'noise', 'hide', 'bed', 'cat'
    spot: null,         // the hiding volume he is checking
    checked: new Set(), // hiding spots checked since he last got up
    noise: null,        // where the noise he is following came from
    route: [],          // the rest of the search route for routeFor
    routeFor: null,     // the sound or sighting the route is for
    seesCat: false,
    sawCat: false,      // he has seen the cat since he last got into bed: then he searches properly
    catDistance: Infinity,
    spotted: 0,         // 0..1; full means caught
    caught: false,
    lastSeen: null,
    lostFor: 0,
    eyeHeight: null,    // null while his eyes are closed
    viewRange: 0,
    viewAngle: cfg.visionAngle,
    clock: 0,
  };
  let substeps = 0, repath = 0;

  function place(x, z, heading = state.heading) {
    body.position.set(x, cfg.height / 2, z);
    body.velocity.set(0, 0, 0);
    body.aabbNeedsUpdate = true;
    state.x = x;
    state.z = z;
    state.heading = heading;
  }
  const solid = (on) => { body.collisionFilterMask = on ? (PROP | DEBRIS | CAT) : 0; };
  place(home.lie.x, home.lie.z, home.facing);

  const isUp = () => UP_MOTORS.has(state.motor);
  const here = () => ({ x: state.x, z: state.z });

  function roomAreaOf(p) {
    if (!p) return 'center';
    const x = p.x ?? p[0] ?? 0;
    const z = p.z ?? p[2] ?? 0;
    if (z < -1.25) return x < -1 ? 'northWest' : 'northEast';
    if (z > 1.25) return x < 0 ? 'southWest' : 'southEast';
    if (x < -1.25) return 'west';
    if (x > 1.25) return 'east';
    return 'center';
  }

  /**
   * Where to look for a sound or a lost cat at p: p itself first, then (once
   * he has seen the cat) the search anchors of that part of the room, nearest
   * first. A noise alone gets a look where it was, no more. Each search target
   * gets its route once, so a fading suspicion can't send him round in circles.
   */
  function searchRoute(p) {
    if (!state.sawCat) return [{ x: p.x, z: p.z }];
    const anchors = (anchorsFor[roomAreaOf(p)] ?? anchorsFor.center)
      .filter((a) => flat(a, p) > 0.8)
      .sort((a, b) => flat(a, p) - flat(b, p))
      .slice(0, cfg.sweepPoints ?? 2);
    return [{ x: p.x, z: p.z }, ...anchors];
  }

  function nextSearchGoal(p) {
    if (!state.routeFor || flat(state.routeFor, p) > SAME_PLACE) {
      state.routeFor = { x: p.x, z: p.z };
      state.route = searchRoute(p);
    }
    return state.route.shift() ?? null;
  }

  /**
   * The hiding spot whose check point is nearest p, skipping the ones checked
   * already. With only a noise to go on he looks only right by it. None at all
   * unless he looks under things (tuning.owner.looksUnder, off by default).
   */
  function nearestSpot(p, within = Infinity) {
    if (!cfg.looksUnder) return null;
    let best = null, bestD = state.sawCat ? within : Math.min(within, cfg.checkNearNoise ?? within);
    for (const v of volumes) {
      if (state.checked.has(v.id)) continue;
      const center = { x: (v.min[0] + v.max[0]) / 2, z: (v.min[2] + v.max[2]) / 2 };
      // A noise on the bed's side of the room: under the bed first.
      const targetBias = v.id === 'underBed' && roomAreaOf(p) === roomAreaOf(center) ? -0.5 : 0;
      const d = flat(center, p) + targetBias;
      if (d < bestD) { bestD = d; best = v; }
    }
    return best;
  }

  /** The way to p: round furniture close to it (navigation.js route), the waypoints if boxed in. */
  const wayTo = (p) => nav.route(here(), p) ?? nav.path(here(), p) ?? [nav.inside(p)];

  function walkTo(goal, purpose) {
    state.path = wayTo(goal);
    state.purpose = purpose;
    state.motor = purpose === 'cat' ? 'chasing' : 'walking';
    state.look = 0;
  }

  function checkSpot(v) {
    state.spot = v;
    walkTo({ x: v.checkFrom[0], z: v.checkFrom[2] }, 'hide');
  }

  /** Between tasks while up: the behaviour tree's action says what next. */
  function decide() {
    const target = brain.getTarget() ?? brain.getLastSeenCat();
    const at = target ? { x: target[0], z: target[2] } : null;
    if ((state.action === 'search' || state.action === 'investigate' || state.action === 'checkHidingSpot') && at) {
      const goal = nextSearchGoal(at);
      if (goal) {
        state.noise = goal;
        return walkTo(goal, 'noise');
      }
      const v = nearestSpot(at, 3.5);
      if (v) return checkSpot(v);
      brain.clearNoise();
    }
    return walkTo(home.bedside, 'bed');
  }

  /**
   * Has the tree something new for him to look into: a noise or a sighting he hasn't
   * already looked round? While it still says "search" about one he has finished with,
   * he carries on back to bed (deciding again every step kept him standing on the spot).
   */
  function newLead() {
    if (state.action !== 'search' && state.action !== 'checkHidingSpot') return false;
    const t = brain.getTarget() ?? brain.getLastSeenCat();
    if (!t) return false;
    return !state.routeFor || flat(state.routeFor, { x: t[0], z: t[2] }) > SAME_PLACE || state.route.length > 0;
  }

  /** The noise he was following has been dealt with. */
  function done() {
    brain.clearNoise();
    state.noise = null;
    state.action = brain.update(0, wake.level).action;
    decide();
  }

  /** Walk along the path; true once there. */
  function follow(dt, speed) {
    while (state.path.length && flat(state.path[0], here()) < 0.1) state.path.shift();
    if (!state.path.length) { body.velocity.set(0, 0, 0); return true; }
    const next = state.path[0];
    const err = wrap(headingTo(here(), next) - state.heading);
    const turn = cfg.turnRate * dt;
    state.heading = wrap(state.heading + Math.max(-turn, Math.min(turn, err)));
    // Turn on the spot first, then walk; never overshoot the point.
    const v = Math.min(Math.abs(err) < 0.9 ? speed * Math.cos(err) : 0, flat(next, here()) / dt);
    body.velocity.set(Math.cos(state.heading) * v, 0, -Math.sin(state.heading) * v);
    return false;
  }

  function faceTowards(p, dt) {
    const err = wrap(headingTo(here(), p) - state.heading);
    const turn = cfg.turnRate * dt;
    state.heading = wrap(state.heading + Math.max(-turn, Math.min(turn, err)));
  }

  function catchCat() {
    state.caught = true;
    state.motor = 'caught';
    state.spotted = 1;
    body.velocity.set(0, 0, 0);
    opts.onCaught?.();
  }

  // ------------------------------------------------------------- sight
  function look(dt) {
    state.eyeHeight = state.motor === 'inBed'
      ? (state.stage === 'sittingUp' ? cfg.sitEyeHeight : null)
      : state.motor === 'gettingUp' ? cfg.sitEyeHeight + (cfg.eyeHeight - cfg.sitEyeHeight) * state.progress
        : state.motor === 'lyingDown' || state.motor === 'caught' ? null
          : state.motor === 'crouching' ? cfg.crouchEyeHeight : cfg.eyeHeight;
    const inBed = state.motor === 'inBed' || state.motor === 'gettingUp';
    state.viewRange = inBed ? cfg.sitVisionRange : cfg.visionRange;
    if (!cat) return;
    if (substeps % VISION_EVERY === 0) {
      if (state.eyeHeight === null) {
        state.seesCat = false;
      } else {
        const base = inBed ? home.sitEye : { x: state.x + Math.cos(state.heading) * 0.12, z: state.z - Math.sin(state.heading) * 0.12 };
        const eye = { x: base.x, y: state.eyeHeight, z: base.z };
        const r = seesCat(physics.raycast, eye, state.heading + state.look, cat, { range: state.viewRange, angle: cfg.visionAngle, skip: [body] });
        state.seesCat = r.seen;
        state.catDistance = r.distance;
      }
    }
    const c = cat.body.position;
    if (state.seesCat) {
      state.sawCat = true;
      state.lastSeen = { x: c.x, z: c.z };
      brain.trackLastSeenCat([c.x, 0, c.z]);
      state.lostFor = 0;
      if (isUp()) {
        wake.raise(1);
        // Up close he is sure at once; at the edge of his view it takes longer.
        const sure = Math.min(1.5, Math.max(0.5, 1.5 - state.catDistance / cfg.visionRange));
        state.spotted = Math.min(1, state.spotted + (dt / cfg.spotTime) * sure);
        // Crouched at a hiding spot he keeps looking in; anywhere else he goes for it.
        if (state.motor === 'crouching') state.timer = Math.max(state.timer, 0.3);
        else if (state.motor !== 'chasing') walkTo(state.lastSeen, 'cat');
        if (state.spotted >= 1 || flat(c, here()) <= cfg.catchRadius) catchCat();
      } else {
        // From bed, what he sees wakes him fast.
        wake.raise(wake.level + cfg.sightWake * dt);
      }
    } else {
      state.spotted = Math.max(0, state.spotted - dt / (cfg.spotTime * 1.5));
      state.lostFor += dt;
    }
  }

  // ------------------------------------------------------------- update
  function update(dt) {
    substeps++;
    state.clock += dt;
    state.x = body.position.x;
    state.z = body.position.z;
    if (state.caught) { body.velocity.set(0, 0, 0); return; }

    const before = state.stage;
    const out = brain.update(dt, wake.level);
    state.stage = out.state;
    state.action = out.action;
    if (state.stage !== before) opts.onStage?.(state.stage, before);

    look(dt);
    if (state.caught) return;

    switch (state.motor) {
      case 'inBed': {
        body.velocity.set(0, 0, 0);
        // Stirring or sitting up, he turns his head towards the noise, at most over a shoulder
        // and at a person's pace. Something behind him, or right by his head (the cat on his
        // pillow), used to swing his head from one shoulder to the other as it moved a little,
        // so his head spun (a playtester saw it, Nov 24): behind him he keeps to the shoulder he
        // is already turned to, and within arm's reach he keeps looking where he was.
        const t = brain.getTarget();
        let want = 0;
        if (t && state.stage !== 'asleep') {
          const near = Math.hypot(t[0] - home.sitEye.x, t[2] - home.sitEye.z) < HEAD_NEAR;
          const off = wrap(headingTo(home.sitEye, { x: t[0], z: t[2] }) - home.facing);
          want = near ? state.look
            : Math.abs(off) > HEAD_BEHIND && Math.abs(state.look) > 0.3 ? Math.sign(state.look) * HEAD_MAX
              : Math.max(-HEAD_MAX, Math.min(HEAD_MAX, off));
        }
        const ease = (want - state.look) * Math.min(1, dt * 3);
        state.look += Math.max(-HEAD_RATE * dt, Math.min(HEAD_RATE * dt, ease));
        if (UP_STAGES.has(state.stage)) {
          state.motor = 'gettingUp';
          state.timer = cfg.getUpTime;
          state.progress = 0;
          state.checked.clear();
          state.routeFor = null;
          state.route = [];
        }
        break;
      }
      case 'gettingUp':
        state.timer -= dt;
        state.progress = Math.min(1, 1 - state.timer / cfg.getUpTime);
        if (state.timer <= 0) {
          place(home.bedside.x, home.bedside.z, home.bedsideHeading); // facing the room
          solid(true);
          state.look = 0;
          if (state.seesCat && state.lastSeen) walkTo(state.lastSeen, 'cat');
          else decide();
        }
        break;
      case 'walking':
        // A new job from the tree (a noise while going back to bed) replaces the walk home.
        if (state.purpose === 'bed' && newLead()) { decide(); break; }
        if (follow(dt, cfg.walkSpeed)) {
          if (state.purpose === 'noise') { state.motor = 'scanning'; state.timer = cfg.scanTime; }
          else if (state.purpose === 'hide') { state.motor = 'crouching'; state.timer = cfg.crouchTime; }
          else { state.motor = 'waiting'; state.timer = 0; }
        }
        break;
      case 'scanning': {
        body.velocity.set(0, 0, 0);
        state.timer -= dt;
        state.look = 1.1 * Math.sin((1 - state.timer / cfg.scanTime) * Math.PI * 2);
        if (state.timer <= 0) {
          state.look = 0;
          // More of the route to sweep: carry on. Otherwise check the hiding
          // spot closest to the noise, if it is close.
          if (state.route.length) { decide(); break; }
          const v = nearestSpot(state.routeFor ?? state.noise ?? here(), 3.0);
          if (v) checkSpot(v);
          else done();
        }
        break;
      }
      case 'crouching': {
        body.velocity.set(0, 0, 0);
        const v = state.spot;
        const centre = { x: (v.min[0] + v.max[0]) / 2, z: (v.min[2] + v.max[2]) / 2 };
        faceTowards(centre, dt);
        state.timer -= dt;
        if (state.timer <= 0) {
          state.checked.add(v.id);
          state.spot = null;
          done();
        }
        break;
      }
      case 'waiting':
        // By the bed, looking round once more (bedsideLook); a new lead sends him off again.
        // Then, if he hasn't seen the cat for a moment, he gives up and lies down, however awake
        // he still is: lying down calms him to drowsy (settleWake), and a new noise gets him up.
        body.velocity.set(0, 0, 0);
        faceTowards(home.waitLookAt, dt);
        state.timer += dt;
        state.look = 0.6 * Math.sin(state.timer * 0.9);
        if (newLead()) decide();
        else if (state.timer >= (cfg.bedsideLook ?? 0) && state.lostFor >= (cfg.settleAfter ?? 0)) {
          state.motor = 'lyingDown';
          state.timer = cfg.lieDownTime;
          state.progress = 0;
          state.look = 0;
          solid(false);
          wake.calm?.(cfg.settleWake ?? 0); // back under the covers: drowsy, drifting off
        }
        break;
      case 'chasing': {
        repath -= dt;
        if (state.seesCat && repath <= 0) {
          state.path = wayTo(state.lastSeen);
          repath = cfg.repathTime;
        }
        const arrived = follow(dt, cfg.chaseSpeed);
        if (!state.seesCat && (arrived || state.lostFor > 2.5)) {
          // Lost it: search where it was last seen.
          state.noise = state.lastSeen;
          if (arrived) { state.motor = 'scanning'; state.timer = cfg.scanTime; }
          else walkTo(state.lastSeen, 'noise');
        }
        break;
      }
      case 'lyingDown':
        state.timer -= dt;
        state.progress = Math.min(1, 1 - state.timer / cfg.lieDownTime);
        if (state.timer <= 0) {
          place(home.lie.x, home.lie.z, home.facing);
          state.motor = 'inBed';
          state.progress = 0;
          state.sawCat = false; // a fresh start: next time he gets up, a noise is only a noise
        }
        break;
      default:
        break;
    }
    body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), state.heading);
  }

  /**
   * A sound reached him (a NoiseEvent from the noise model). Sounds he makes
   * himself, or right at his feet, don't send him anywhere new.
   */
  function hear(n) {
    if (state.caught) return;
    const impact = n.impact;
    if (impact && (impact.bodyA === body || impact.bodyB === body)) return;
    brain.onNoise({ loudness: Math.min(1, n.heardLoudness), position: [n.position.x, n.position.y, n.position.z] });
    const far = flat(n.position, here()) > 1.5;
    if (isUp() && state.motor !== 'chasing' && state.motor !== 'crouching' && far && n.heardLoudness >= cfg.hearRedirect) {
      state.noise = { x: n.position.x, z: n.position.z };
      walkTo(state.noise, 'noise');
    }
  }

  /** Where he hears from: his pillow in bed, his head when he is up. */
  function head() {
    if (state.motor === 'inBed' || state.motor === 'gettingUp' || state.motor === 'lyingDown') return home.head;
    return { x: state.x, y: cfg.height - 0.1, z: state.z };
  }

  const unhook = physics.onBeforeStep(update);
  function dispose() {
    unhook();
    if (physics.world.bodies.includes(body)) physics.world.removeBody(body);
  }

  return { body, state, brain, nav, hear, head, update, dispose, get isUp() { return isUp(); } };
}
