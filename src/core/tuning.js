// STUB (owner: D) — created by A so collision tests run; replace freely.
// Every tuning number lives here and shows in the overlay. A added the
// `collision` block and B the `physics` solver numbers plus `materials`,
// `materialPairs`, `props`, `cat` and `swat`; keep those blocks when the real
// scaffold replaces this file.
export const tuning = {
  physics: {
    fixedStep: 1 / 120,      // s, one substep (D's loop owns time)
    gravity: -9.82,          // m/s^2

    // --- B: solver and contact tuning (stack tuning, live in the overlay) ---
    solverIterations: 30,    // Gauss-Seidel passes per step
    solverTolerance: 1e-7,   // early-out threshold; keep tiny so stacks get every pass
    warmStart: 1.0,          // share of last step's contact impulse each contact starts from (0 = cannon-es behaviour)
    coulombFriction: true,   // friction limit = mu * normal impulse (false = cannon-es's mu * g * mass per step)
    restitutionThreshold: 0.5, // m/s; contacts closing slower than this don't bounce
    maxContactsPerPair: 6,   // outermost contact points kept per body pair (0 = all)
    contactStiffness: 1e7,   // N/m per contact point, for anything without a material row
    contactRelaxation: 3,    // steps a contact takes to relax; higher = softer
    frictionStiffness: 1e7,
    frictionRelaxation: 3,
    defaultFriction: 0.5,    // bodies without a material
    defaultRestitution: 0.05,
    allowSleep: true,
    sleepSpeedLimit: 0.05,   // m/s; props slower than this for sleepTimeLimit fall asleep
    sleepTimeLimit: 0.8,     // s
  },

  collision: {
    grid: {
      cellSize: 0.5,         // m, uniform grid cell edge
      maxCellsPerBody: 64,   // bodies covering more cells go to the oversize list
    },
    guard: {
      enabled: true,
      minDisplacement: 0.01, // m per substep (~1.2 m/s at 120 Hz), half the thinnest shelf
      skin: 0.002,           // m, gap left between the clamped sphere and the surface
    },
    fracture: {
      shrink: 0.97,          // pre-cut pieces are scaled down so they never spawn overlapping
      defaultBreakImpulse: { mug: 0.9, plate: 0.7 }, // N·s, until B's material table has a column
      breakOnCat: false,     // cat contacts never break props (it is 3 kg; true makes it a feature)
    },
  },

  // --- B: material table -------------------------------------------------
  // friction and restitution feed the solver; loudness is D's noise scale
  // (1 = reference crash); breakImpulse is A's fracture threshold in N·s for
  // a prop with breakScale 1 (null = never breaks).
  // stiffness is the contact spring in N/m per contact point. A resting
  // contact sinks load / stiffness, and the light stackable materials are
  // deliberately soft (tens of microns of sink) so their many contact points
  // stay in contact every step instead of flickering on and off at the
  // surface. Heavy bodies need stiff contacts or they squash into things.
  // A pair uses sqrt(fA * fB) for friction and loudness, and the lower of the
  // two for restitution and stiffness, unless `materialPairs` overrides it.
  materials: {
    ceramic: { friction: 0.50, restitution: 0.10, loudness: 1.6, breakImpulse: 0.8, stiffness: 3e4 },
    wood:    { friction: 0.60, restitution: 0.05, loudness: 0.9, breakImpulse: null, stiffness: 1e7 },
    paper:   { friction: 0.70, restitution: 0.02, loudness: 0.3, breakImpulse: null, stiffness: 3e4 },
    plastic: { friction: 0.40, restitution: 0.25, loudness: 0.8, breakImpulse: null, stiffness: 1e6 },
    fabric:  { friction: 0.90, restitution: 0.00, loudness: 0.1, breakImpulse: null, stiffness: 1e5 },
    plaster: { friction: 0.60, restitution: 0.05, loudness: 0.7, breakImpulse: null, stiffness: 1e7 },
    // The controller owns the cat's horizontal motion, so its surface is
    // frictionless: it never sticks to walls or fights the solver.
    cat:     { friction: 0.00, restitution: 0.00, loudness: 0.15, breakImpulse: null, stiffness: 5e6 },
  },
  // Per-pair overrides, keys sorted alphabetically ("a|b"). Any of friction,
  // restitution, loudness, stiffness.
  materialPairs: {
    'ceramic|ceramic': { friction: 0.50, restitution: 0.05, loudness: 1.6 },
    'ceramic|wood':    { friction: 0.55, restitution: 0.08, loudness: 1.4 },
    'paper|paper':     { friction: 0.70, restitution: 0.02, loudness: 0.3 },
    'paper|wood':      { friction: 0.70, restitution: 0.02, loudness: 0.4 },
  },

  // --- B: prop colliders (the visual mesh is built from the same numbers) ---
  props: {
    // segments = collider side count; keep it coarse (8-12), the mesh is round.
    plate: { radius: 0.18, height: 0.025, mass: 0.25, segments: 12, material: 'ceramic', breakScale: 0.875, linearDamping: 0.02, angularDamping: 0.05 },
    mug:   { radiusTop: 0.08, radiusBottom: 0.07, height: 0.14, mass: 0.3, segments: 12, material: 'ceramic', breakScale: 1.125, linearDamping: 0.01, angularDamping: 0.05 },
    book:  { half: [0.11, 0.025, 0.08], mass: 0.4, material: 'paper', breakScale: 1, linearDamping: 0.05, angularDamping: 0.1 },
    // Room clusters. The mesh adds the detail (shade, leaves, digits); the
    // collider stays one convex shape.
    lamp:   { radiusTop: 0.10, radiusBottom: 0.07, height: 0.32, mass: 0.8, segments: 10, material: 'plastic', linearDamping: 0.05, angularDamping: 0.1 },
    pot:    { radiusTop: 0.065, radiusBottom: 0.05, height: 0.11, mass: 0.5, segments: 10, material: 'ceramic', linearDamping: 0.03, angularDamping: 0.08 },
    pillow: { half: [0.20, 0.06, 0.28], mass: 0.4, material: 'fabric', linearDamping: 0.3, angularDamping: 0.4 },
    clock:  { half: [0.07, 0.04, 0.04], mass: 0.25, material: 'plastic', linearDamping: 0.05, angularDamping: 0.1 },
    // On the desk: a flat-screen standing on its edge (easy to tip, loud when it goes) and a keyboard.
    monitor:  { half: [0.25, 0.17, 0.03], mass: 2.2, material: 'plastic', linearDamping: 0.05, angularDamping: 0.1 },
    keyboard: { half: [0.19, 0.011, 0.065], mass: 0.5, material: 'plastic', linearDamping: 0.05, angularDamping: 0.1 },
    // A ball of yarn. cannon-es has no rolling friction, so the angular damping is what stops it.
    ball:   { sphere: 0.055, mass: 0.06, material: 'fabric', linearDamping: 0.15, angularDamping: 0.6 },
  },

  // --- B: cat controller -------------------------------------------------
  cat: {
    mass: 3.0,               // kg
    radius: 0.12,            // m; collider is 2r = 24 cm tall, under the 26 cm desk gap
    bodyHalfLength: 0.10,    // m; two spheres at +-this along the heading (0 = one sphere)
    speed: 1.6,              // m/s forward (still outruns his chase, 1.3)
    runSpeed: 3.0,           // m/s with Shift held (backing up, times reverseFactor: 1.8)
    reverseFactor: 0.6,      // backing up is slower
    turnRate: 1.5,           // rad/s (86 degrees a second), car-style turning; the chase camera swings round with it
    turnAccel: 6,            // rad/s^2: a turn builds up (full rate in 0.25 s), so a tap turns a few degrees, not a lurch...
    turnStop: 15,            // rad/s^2: ...and stops within 0.1 s of letting go, without drifting on
    moveTurnRate: 8,         // rad/s when steering by a world direction (camera-relative input)
    groundAccel: 6.4,        // m/s^2 towards the target velocity on the ground (full speed in 0.25 s)
    brakeAccel: 13,          // m/s^2 with no input on the ground: stops in an eighth of a second
    airAccel: 8,             // m/s^2 of air control
    jumpHeight: 1.1,         // m apex; the desk top is at 0.94
    coyoteTime: 0.08,        // s after leaving a ledge when a jump still counts
    jumpBuffer: 0.10,        // s a jump press is remembered before landing
    groundProbe: 0.04,       // m the ground rays reach below the feet
    bounds: {                // backstop that keeps the cat inside A's ROOM, walls and wall tops
      enabled: true,
      slack: 0.03,           // m a sphere may pass a wall's plane before it is put back (the wall stops it first)
      respawnBelow: -1.0,    // m; below this it has fallen out of the world: back to where it last stood
    },
  },

  // --- B: swat -----------------------------------------------------------
  swat: {
    maxSpeed: 12,            // m/s, contract cap on the target's exit speed
    speed: 4.0,              // m/s, the paw's gameplay swat
    lift: 0.25,              // upward part of the paw's direction (0 = flat)
    reach: 0.20,             // m, paw centre ahead of the cat's nose
    radius: 0.16,            // m, paw volume radius
    cooldown: 0.35,          // s between swats
    maxTargets: 3,           // nearest bodies hit by one swat
    spin: 0.2,               // 0..1, how far off-centre the paw strikes (0 = no spin)
    maxSpin: 20,             // rad/s cap on a swatted body's spin
    hookGap: 0.1,            // m; a wall or a shelf's back (or a packed row up to one) this close behind a target:
                             // it is jammed, and the paw sends it the most open way instead (cat.js swat)
    hookSpeed: 2.0,          // m/s it is sent that way
    hookHigh: 0.6,           // 0..1, how far up from its centre to its top the paw catches it then (it tips over)
  },

  // --- D: noise and the wake meter -------------------------------------------
  noise: {
    impulseFloor: 0.05,      // N·s; a new contact below this makes no sound
    settleSteps: 60,         // steps at the start while everything is set down: silent
    impulseScale: 0.3,       // N·s; loudness grows with ln(1 + impulse / impulseScale)
    catFactor: 0.15,         // the cat's padded paws: its own bumps and landings are quieter (0.35 until Dec 2: one jump
                             // beside the bed took him to 0.42, three got him out of bed)
    catWakeCap: 0.2,         // the cat's own sounds wake him no further than this (stirring): only what it knocks
                             // over or breaks gets him up
    falloff: 2.5,            // m; heard loudness is halved this far from the owner's head
    minHeard: 0.01,          // quieter than this, he doesn't hear it at all
    wakeGain: 0.55,          // wake added per unit of heard loudness
    wakeDecay: 0.035,        // wake lost per second once it has been quiet for decayDelay
    decayDelay: 2.0,         // s of quiet before the meter starts to drain
  },

  // --- Sound (src/audio): the noise model's events, played. Made in code: no sound files ---------
  sound: {
    master: 1.8,             // overall level, into a limiter (a plate smashing peaks near -3 dBFS; measured Dec 10)
    buses: { sfx: 1.0, owner: 0.6, ui: 0.6 }, // impacts, breaks and swats; the owner (snoring, sheets, steps); jingles
    full: 2.0,               // loudness (src/noise) played at full level: about a plate hitting the floor
    nearOwner: 0.65,         // share of an impact's level that follows his hearing (src/noise falloff): a crash
                             // by the bed plays about twice as loud as the same crash across the room
    quietest: 0.015,         // level under which an impact isn't played
    catBoost: 4.0,           // the cat's own landings and bumps, padded in the noise model (catFactor) so he barely
                             // hears them, play this much louder: the player hears their own jumps
    maxVoices: 16,           // sounds playing at once, at most
    perFrame: 5,             // new impact sounds a frame, at most: the loudest
    pan: 0.7,                // a sound at the edge of the view plays this far to that side (1: one speaker only)
    detune: 0.05,            // random pitch spread, so a run of the same knock doesn't sound mechanical
    staticPitch: 0.8,        // pitch of the floor, walls and furniture (props: from their size, bigger is lower)
    // Each material: its ringing modes ([Hz, level], at pitch 1) and how long they ring (s, to silence);
    // the click of the hit ([filter, Hz, Q, s, level] of a burst of noise); its share of the sound when two
    // things meet (weight); and how much it deadens what it hits (soft: a mug on the bed doesn't ring).
    materials: {
      ceramic: { modes: [[1900, 1], [3150, 0.55], [4700, 0.32], [6500, 0.16]], ring: 0.42, click: ['highpass', 2600, 0.7, 0.012, 0.35], weight: 1.0, soft: 0 },
      wood:    { modes: [[210, 0.7], [520, 0.6], [1180, 0.35]], ring: 0.14, click: ['bandpass', 1500, 0.9, 0.022, 0.8], weight: 0.7, soft: 0.1 },
      plastic: { modes: [[880, 1], [1690, 0.45], [2870, 0.2]], ring: 0.09, click: ['bandpass', 2600, 1.1, 0.014, 0.8], weight: 0.8, soft: 0.1 },
      paper:   { modes: [[150, 0.4], [380, 0.35]], ring: 0.07, click: ['bandpass', 1100, 0.6, 0.06, 1.5], weight: 0.9, soft: 0.5 },
      fabric:  { modes: [[105, 0.4], [260, 0.25]], ring: 0.08, click: ['lowpass', 650, 0.7, 0.07, 2.0], weight: 0.5, soft: 0.9 },
      plaster: { modes: [[125, 0.8], [300, 0.45]], ring: 0.1, click: ['bandpass', 700, 0.7, 0.035, 0.9], weight: 0.6, soft: 0.2 },
      cat:     { modes: [[170, 0.3], [420, 0.45]], ring: 0.05, click: ['bandpass', 900, 0.6, 0.035, 2.2], weight: 0.6, soft: 0.75 },
    },
    shatter: { level: 0.75, pings: 11, spread: 0.22 }, // a plate or mug breaking: a crack, then shards over `spread` s
    swat: 0.25,              // the whoosh of a swat
    snore: { level: 0.12, period: 4.2 }, // asleep: a snore in, a breath out, every `period` s; quieter as he nears stirring.
                             // In the background: about 12 dB under a crash
    steps: { level: 0.25, stride: 0.65 }, // his footsteps out of bed, one each `stride` m walked: clear, under a crash
    stings: 0.4,             // the jingles: caught, dawn, a quiet night, the chaos goal, a mission done
  },

  // --- C: the owner -----------------------------------------------------------
  owner: {
    thresholds: { stirring: 0.2, sittingUp: 0.45, standing: 0.7, awake: 0.85 }, // wake level per stage
    radius: 0.22,            // m, body collider
    height: 1.72,            // m
    eyeHeight: 1.6,          // m standing
    sitEyeHeight: 1.4,       // m sitting up in bed (the mattress is 72 cm up)
    crouchEyeHeight: 0.2,    // m when he crouches to look into a hiding spot
    walkSpeed: 0.9,          // m/s: a sleepy stroll
    chaseSpeed: 1.3,         // m/s once he has seen the cat, a brisk walk (the cat runs at 1.6)
    turnRate: 4.0,           // rad/s
    getUpTime: 1.4,          // s from sitting in bed to standing beside it
    lieDownTime: 1.6,        // s
    scanTime: 2.0,           // s he looks around where the noise was
    sweepPoints: 2,          // search anchors he also checks round a noise or a lost cat (Antara's)
    looksUnder: false,       // crouch to look into hiding places (Christina's checkHidingSpot)? Off since Nov 23, at Rushi's
                             // call: a cat that has made it under the bed, the desk or a table is safe there
    crouchTime: 1.6,         // s he looks into a hiding spot (with looksUnder)
    checkNearNoise: 1.5,     // m; with looksUnder and only a noise to go on, he looks into a hiding spot only this close to it
    settleAfter: 2.0,        // s without seeing the cat before he gives up at the bedside and lies down
    bedsideLook: 1.5,        // s he looks round by the bed before he lies down
    settleWake: 0.4,         // wake he settles to as he lies back down: drowsy, drifting off
    visionRange: 5.5,        // m
    visionAngle: 0.85,       // rad, half-angle of his view
    sitVisionRange: 3.5,     // m, sitting up in bed
    spotTime: 1.2,           // s of continuous sight to catch the cat at mid range (0.8 s close, 1.8 s far)
    catchRadius: 0.75,       // m; seen and this close, he scoops it up at once
    sightWake: 0.9,          // wake per second while he sees the cat from bed
    hearRedirect: 0.12,      // heard loudness that sends him to a new noise while he is up
    repathTime: 0.4,         // s between path updates while chasing
  },

  // --- D: the round -----------------------------------------------------------
  game: {
    roundSeconds: 180,       // the night: last until dawn
    points: { knocked: 10, broken: 40 },
    goalShare: 0.25,         // a night's chaos goal: this share of all the chaos its room could make
    unlock: { medium: 6, hard: 15 }, // stars it takes to open the harder rooms
  },
};
