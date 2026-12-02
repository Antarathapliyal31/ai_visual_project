// The owner, drawn: Quaternius's CC0 "Animated Human" (Christina's asset in
// demo/public/models/) posed and animated from the owner simulation's state.
//
// The clips come with the model: Idle, Walk, Run, Working (kneels and looks
// at the floor), Punch, Jump and Death. Asleep he is the Idle pose (breathing)
// laid flat on his back along the bed, head on the pillow, under a duvet in
// the bed's own blanket that folds back towards the foot of the bed as he
// sits up and stays thrown back while he is out of bed; sitting up he turns
// up into the first frame of Working, on his knees in bed; getting up blends
// from there to Idle at the bedside. Up and about he walks (a slow chase
// too) or runs, his legs at the pace he really moves at, and kneels
// (Working) to look under the bed or the desk. His head follows where he is
// looking. On the floor, his view is drawn as a fan that turns red as he
// becomes sure he has seen the cat; above his head a z, ? or ! says what he
// is up to. When he is in the way of play.html's chase camera (it is over
// his pillow, with the cat under the bed) he and the sign fade, dithered
// (alphaHash), so he never fills the view.
//
// It only reads the simulation (src/ai/owner.js `state`); nothing here writes to it.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { blanket, wrinkles } from './textures.js';
import { BED_LIE, BEDSIDE } from '../../src/ai/home.js';

const MODEL_URL = '../demo/public/models/demo-avatar.glb';
const HEIGHT = 1.72;          // m, to match the collider
// How fast the floor goes by under a planted foot when the clips play at speed 1, at HEIGHT
// (measured from the model): they are sped up or slowed down to his real pace, so his feet
// don't slide. Slower than RUN_FROM, a chase uses the walk.
const WALK_CLIP_SPEED = 1.65; // m/s
const RUN_CLIP_SPEED = 5.0;   // m/s
const RUN_FROM = 2.2;         // m/s
const MATTRESS = 0.72;        // m, top of A's mattress
const BED_YAW = Math.PI;      // kneeling in bed he faces +x, down the bed (the model faces -x)
const UP = new THREE.Vector3(0, 1, 0);
// Lying down: the model's up (+y) points to the headboard (-x) and its +z to the ceiling, so he
// sleeps on his side (his front, -x, faces +z); the duvet below is shaped to that.
const Q_LIE = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)));
const Q_KNEEL = new THREE.Quaternion().setFromAxisAngle(UP, BED_YAW);
const LIE_AT = new THREE.Vector3(-3.22 + HEIGHT, MATTRESS + 0.08, BED_LIE.z); // his feet; head on the pillow
// The duvet over him, measured on the model as it lies: on his side (the
// standing Idle pose laid down), feet at 0.88 m, head on the pillow past
// -2.85. Idle leaves his upper arm raised, so in bed it is laid along his
// side (ARM_DOWN) and stays under the covers. So the duvet is pulled
// up to his shoulders, full height over his torso and arm, easing down along
// his legs, and draped down to the bed at its sides and its foot. Its
// underside sits just inside the bed's blanket (top at 0.734 m).
const DUVET = { head: -2.77, foot: -1.38, bottom: 0.70, top: 1.13, shoulder: 0.93, knees: 1.0, z: -0.09, half: 0.58 };
// Asleep, his upper arm and forearm point this way: along his side, towards his feet.
const ARM_DOWN = new THREE.Vector3(1, -0.22, 0.04).normalize();
const smoothstep = (a, b, t) => smooth(clamp01((t - a) / (b - a)));

/** The duvet's shape, with x from -length (his shoulders) to 0 (the foot of the bed). */
function duvetGeometry() {
  const length = DUVET.foot - DUVET.head;
  const geo = new THREE.BoxGeometry(length, 1, DUVET.half * 2, 40, 1, 24);
  geo.translate(-length / 2, 0.5, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < 0.5) { p.setY(i, 0); continue; }
    const u = 1 + p.getX(i) / length;        // 0 at his shoulders, 1 at the foot
    const w = Math.abs(p.getZ(i)) / DUVET.half; // 0 down the middle, 1 at its sides
    // Along him: a fold at the shoulders, full over the torso, easing down the legs, down at the foot.
    const along = DUVET.top - (DUVET.top - DUVET.shoulder) * (1 - smoothstep(0, 0.07, u))
      - (DUVET.top - DUVET.knees) * smoothstep(0.42, 0.9, u)
      - (DUVET.knees - DUVET.bottom) * smoothstep(0.9, 1, u);
    // Across: rounded over his body, draping down to the bed at the sides.
    const across = 1 - smoothstep(0.3, 1, w);
    // A few soft folds, so it reads as cloth.
    const folds = 0.012 * Math.sin(u * 23 + w * 3) * across;
    p.setY(i, Math.max(0, (along - DUVET.bottom) * across + folds));
  }
  geo.computeVertexNormals();
  return geo;
}
const KNEEL_AT = new THREE.Vector3(-2.75, MATTRESS, BED_LIE.z);
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));
// The model faces -x (measured: a planted foot slides towards +x, his left arm is on the +z
// side); the simulation's heading h faces (cos h, 0, -sin h). Until Nov 23 this took him to
// face +z, which turned his body a quarter turn from where he looked and walked.
const yawFor = (heading) => heading + Math.PI;

function iconTexture(text, color) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.font = '900 86px "Trebuchet MS", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 12;
  g.strokeStyle = 'rgba(40, 18, 4, 0.9)';
  g.strokeText(text, 64, 70);
  g.fillStyle = color;
  g.fillText(text, 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** @param {{onLoad?: (model: THREE.Object3D) => void}} [opts] */
export function createOwnerMesh(opts = {}) {
  const group = new THREE.Group();
  group.name = 'Owner';

  // --- his view, on the floor
  const fanMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const fan = new THREE.Mesh(new THREE.CircleGeometry(1, 40, 0, 1), fanMat);
  fan.rotation.x = -Math.PI / 2;
  fan.renderOrder = 3;
  fan.userData.noAO = true;
  fan.visible = false;
  const fanPivot = new THREE.Group();
  fanPivot.add(fan);
  group.add(fanPivot);

  // --- what he is up to, above his head
  const icons = {
    sleep: iconTexture('z', '#cfe3ff'),
    wonder: iconTexture('?', '#ffd27a'),
    alarm: iconTexture('!', '#ff6a4a'),
  };
  const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: icons.sleep, transparent: true, depthTest: false, toneMapped: false }));
  icon.scale.setScalar(0.32);
  icon.renderOrder = 10;
  icon.userData.noAO = true;
  group.add(icon);

  const body = new THREE.Group(); // the model's placement
  group.add(body);

  // --- where his bed is. Everything about lying, sitting up and climbing out
  // is measured on the original room's bed (the constants above); a level
  // that moves the bed moves all of it with the bed's transform.
  let bed = { from: { x: 0, z: 0 }, to: { x: 0, z: 0 }, yaw: 0 };
  let bedside = BEDSIDE, bedsideHeading = 0, sitEye = { x: BED_LIE.x - 0.55, z: BED_LIE.z };
  const qBed = new THREE.Quaternion(), armDown = ARM_DOWN.clone();
  const bedOuter = new THREE.Group(), bedInner = new THREE.Group();
  bedOuter.add(bedInner);
  group.add(bedOuter);
  /** A point measured on the original bed, where this level's bed has it (in place). */
  function onBed(v) {
    const c = Math.cos(bed.yaw), sn = Math.sin(bed.yaw);
    const dx = v.x - bed.from.x, dz = v.z - bed.from.z;
    v.x = bed.to.x + dx * c + dz * sn;
    v.z = bed.to.z - dx * sn + dz * c;
    return v;
  }
  /** @param {object} [home]  a level's home (src/levels); left out, the original bed */
  function setHome(home) {
    const moved = home?.bed;
    bed = moved ? { from: moved.from, to: moved.to, yaw: moved.yaw } : { from: { x: 0, z: 0 }, to: { x: 0, z: 0 }, yaw: 0 };
    bedside = moved ? home.bedside : BEDSIDE;
    bedsideHeading = moved ? home.bedsideHeading : 0;
    sitEye = moved ? home.sitEye : { x: BED_LIE.x - 0.55, z: BED_LIE.z };
    qBed.setFromAxisAngle(UP, bed.yaw);
    armDown.copy(ARM_DOWN).applyQuaternion(qBed);
    bedOuter.position.set(bed.to.x, 0, bed.to.z);
    bedOuter.rotation.y = bed.yaw;
    bedInner.position.set(-bed.from.x, 0, -bed.from.z);
    onBed(pos.copy(LIE_AT));
    turn.copy(qBed).multiply(Q_LIE);
  }

  // --- the duvet, in the bed's own striped blanket
  const duvetMat = new THREE.MeshStandardMaterial({ map: blanket(), bumpMap: wrinkles(), bumpScale: 5, roughness: 0.95 });
  duvetMat.userData.env = 0.2;
  const duvet = new THREE.Mesh(duvetGeometry(), duvetMat);
  duvet.castShadow = true;
  duvet.receiveShadow = true;
  duvet.position.set(DUVET.foot, DUVET.bottom, DUVET.z);
  bedInner.add(duvet);
  /** Pulled up to his shoulders (1), or thrown back in a heap at the foot of the bed (0). */
  function placeDuvet(cover) {
    duvet.scale.set(0.4 + 0.6 * cover, 0.55 + 0.45 * cover, 1);
  }
  placeDuvet(1);
  let model = null, mixer = null, neck = null, headTop = null, arm = null, hips = null;
  const skin = []; // the model's materials, for fading him
  const spine = new THREE.Line3(), onSpine = new THREE.Vector3();
  let seen = 1; // 1 drawn, 0 faded out of the chase camera's way
  const actions = {};
  const weights = { kneel: 0, idle: 1, walk: 0, run: 0, work: 0, punch: 0 };
  let rise = 0, time = 0, lastMotor = 'inBed', punchT = 0;
  let pace = 0; // m/s he is really moving at, smoothed: the walk and run clips play at it
  const pos = LIE_AT.clone();
  const turn = new THREE.Quaternion().copy(Q_LIE);

  new GLTFLoader().load(MODEL_URL, (gltf) => {
    model = gltf.scene;
    model.updateMatrixWorld(true);
    const top = new THREE.Vector3();
    model.getObjectByName('HeadTop_End').getWorldPosition(top);
    model.scale.setScalar(HEIGHT / top.y);
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      // Dithered see-through below full opacity (the texture itself is opaque everywhere).
      for (const m of [o.material].flat()) { m.alphaHash = true; skin.push(m); }
    });
    hips = model.getObjectByName('Hips');
    neck = model.getObjectByName('Neck');
    arm = ['LeftArm', 'LeftForeArm', 'LeftHand'].map((n) => model.getObjectByName(n));
    headTop = model.getObjectByName('HeadTop_End');
    mixer = new THREE.AnimationMixer(model);
    const clip = (name) => gltf.animations.find((a) => a.name === name);
    const frozen = (name, at) => {
      const a = mixer.clipAction(clip(name).clone());
      a.play();
      a.paused = true;
      a.time = at === 'end' ? a.getClip().duration - 1e-3 : at;
      return a;
    };
    actions.kneel = frozen('Working', 0.05);
    for (const [key, name] of [['idle', 'Idle'], ['walk', 'Walk'], ['run', 'Run'], ['work', 'Working'], ['punch', 'Punch']]) {
      const a = mixer.clipAction(clip(name));
      a.play();
      actions[key] = a;
    }
    actions.punch.setLoop(THREE.LoopOnce, 1);
    actions.punch.clampWhenFinished = true;
    body.add(model);
    opts.onLoad?.(model);
    applyWeights();
  }, undefined, (error) => console.error(`Couldn't load the owner model ${MODEL_URL}:`, error));

  function applyWeights() {
    if (!mixer) return;
    for (const k of Object.keys(actions)) actions[k].setEffectiveWeight(weights[k]);
  }

  /** Blend all weights towards one pose (or a mix). */
  function blendTo(target, dt, rate = 6) {
    const k = Math.min(1, dt * rate);
    for (const key of Object.keys(weights)) weights[key] += ((target[key] ?? 0) - weights[key]) * k;
  }

  const qNeck = new THREE.Quaternion(), qParent = new THREE.Quaternion(), qTurn = new THREE.Quaternion();
  const vFrom = new THREE.Vector3(), vTo = new THREE.Vector3(), qAim = new THREE.Quaternion(), qWorld = new THREE.Quaternion();
  const NO_TURN = new THREE.Quaternion();
  /** Turn a bone so its child lies along `dir` (world), by share `amount`, on top of the animation. */
  function aimBone(bone, child, dir, amount) {
    if (!bone || !child || amount <= 0) return;
    bone.getWorldPosition(vFrom);
    child.getWorldPosition(vTo);
    qAim.setFromUnitVectors(vTo.sub(vFrom).normalize(), dir);
    if (amount < 1) qAim.slerp(NO_TURN, 1 - amount);
    bone.getWorldQuaternion(qWorld);
    bone.parent.getWorldQuaternion(qParent);
    bone.quaternion.copy(qParent.invert().multiply(qAim.multiply(qWorld)));
    bone.updateMatrixWorld(true);
  }
  /** Turn a bone about the world's up axis, on top of what the animation set. */
  function turnBone(bone, angle) {
    if (!bone || !angle) return;
    bone.parent.getWorldQuaternion(qParent);
    qTurn.setFromAxisAngle(UP, angle);
    qNeck.copy(qParent).invert().multiply(qTurn).multiply(qParent);
    bone.quaternion.premultiply(qNeck);
  }

  return {
    group,
    setHome,
    /**
     * @param {number} dt
     * @param {object} s  the owner's `state` from src/ai/owner.js
     * @param {{near?: THREE.Vector3 | null, cat?: {x: number, y: number, z: number}}} [opts]
     *   near: the chase camera, cat: where the cat is; he fades when he is in the way between them
     */
    update(dt, s, { near = null, cat = null } = {}) {
      time += dt;
      const m = s.motor;
      const inBed = m === 'inBed';
      const getting = m === 'gettingUp';
      const lyingDown = m === 'lyingDown';

      // In bed he rises from lying to kneeling as he sits up; getting up and lying down pass through kneeling.
      const riseTo = inBed ? (s.stage === 'sittingUp' ? 1 : 0) : getting ? 1 : lyingDown ? (s.progress < 0.5 ? 1 : 0) : 1;
      rise += (riseTo - rise) * Math.min(1, dt * 3);

      if (model) {
        if (inBed || (lyingDown && s.progress >= 0.5)) {
          // In bed: lying flat on his back, turning up onto his knees as he sits up.
          const r = smooth(rise);
          pos.lerpVectors(LIE_AT, KNEEL_AT, r);
          // Stirring: he shifts under the covers.
          if (s.stage === 'stirring') pos.z += Math.sin(time * 2.2) * 0.03;
          onBed(pos);
          turn.slerpQuaternions(Q_LIE, Q_KNEEL, r).premultiply(qBed);
          blendTo({ idle: 1 - rise, kneel: rise }, dt);
          placeDuvet(1 - r);
        } else if (getting || lyingDown) {
          // Off the bed (or back onto it): kneeling at the head of the bed <-> standing at the bedside.
          const p = getting ? smooth(clamp01(s.progress)) : smooth(clamp01(1 - s.progress * 2));
          const kneel = onBed(KNEEL_AT.clone());
          pos.lerpVectors(kneel, new THREE.Vector3(bedside.x, 0, bedside.z), p);
          pos.y = MATTRESS * (1 - p) + Math.sin(p * Math.PI) * 0.12;
          // From facing down the bed to facing the way he stands at the bedside, the short way round.
          const from = BED_YAW + bed.yaw, to = yawFor(bedsideHeading);
          turn.setFromAxisAngle(UP, from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * p);
          if (actions.walk) actions.walk.timeScale = 1;
          blendTo({ kneel: 1 - p, walk: Math.sin(p * Math.PI), idle: p }, dt, 12);
          placeDuvet(0);
          pace = 0;
        } else {
          placeDuvet(0);
          // How fast he is really going, smoothed, so his legs keep pace with the floor.
          if (dt > 0) pace += (Math.min(6, Math.hypot(s.x - pos.x, s.z - pos.z) / dt) - pace) * Math.min(1, dt * 6);
          pos.set(s.x, 0, s.z);
          turn.setFromAxisAngle(UP, yawFor(s.heading));
          if (m !== lastMotor && m === 'caught') { actions.punch?.reset().play(); punchT = 0; }
          punchT += dt;
          // A chase slower than running pace is a brisk walk: the Run clip only looks right fast.
          const running = m === 'chasing' && pace > RUN_FROM;
          const pose = m === 'walking' || (m === 'chasing' && !running) ? { walk: 1 }
            : running ? { run: 1 }
              : m === 'crouching' ? { work: 1 }
                : m === 'caught' ? (punchT < 0.9 ? { punch: 1 } : { idle: 1 })
                  : { idle: 1 };
          if (actions.walk) actions.walk.timeScale = Math.min(1.6, Math.max(0.3, pace / WALK_CLIP_SPEED));
          if (actions.run) actions.run.timeScale = Math.min(1.6, Math.max(0.3, pace / RUN_CLIP_SPEED));
          blendTo(pose, dt);
        }
        lastMotor = m;
        body.position.copy(pos);
        body.quaternion.copy(turn);
        applyWeights();
        mixer.update(dt);
        model.updateMatrixWorld(true);
        // His head turns to where he is looking (scanning, or towards a noise from bed). In bed
        // only as far as he has sat up: lying down, a turn about the room's up axis would roll his
        // head across the pillow.
        const upright = inBed || (lyingDown && s.progress >= 0.5) ? smooth(rise) : 1;
        turnBone(neck, Math.max(-1.1, Math.min(1.1, s.look * (inBed ? 1 : 0.8))) * upright);
        // Lying down, his arm along his side, under the covers.
        if (arm && (inBed || (lyingDown && s.progress >= 0.5))) {
          const down = 1 - smooth(rise);
          aimBone(arm[0], arm[1], armDown, down);
          aimBone(arm[1], arm[2], armDown, down);
        }
      }

      // The fan: where he can see, while his eyes are open.
      const open = s.eyeHeight !== null && m !== 'caught';
      fan.visible = open;
      if (open) {
        const inBedView = inBed || getting;
        // Rebuilt only when his view changes size (sitting up in bed sees less far).
        const key = `${s.viewRange}:${s.viewAngle}`;
        if (fan.userData.key !== key) {
          fan.geometry.dispose();
          fan.geometry = new THREE.CircleGeometry(s.viewRange, 40, -s.viewAngle, 2 * s.viewAngle);
          fan.userData.key = key;
        }
        const eye = inBedView ? sitEye : { x: s.x, z: s.z };
        fanPivot.position.set(eye.x, 0.02, eye.z);
        fanPivot.rotation.y = s.heading + s.look;
        fanMat.color.setRGB(1, 0.82 - 0.5 * s.spotted, 0.48 - 0.3 * s.spotted);
        fanMat.opacity = (inBedView ? 0.1 : 0.16) + 0.22 * s.spotted;
      }

      // The icon over his head.
      const sleeping = inBed && (s.stage === 'asleep' || s.stage === 'stirring');
      const alarmed = s.seesCat || m === 'chasing' || m === 'caught';
      icon.material.map = alarmed ? icons.alarm : sleeping ? icons.sleep : icons.wonder;
      const headPos = new THREE.Vector3();
      if (headTop) headTop.getWorldPosition(headPos);
      else headPos.set(pos.x, pos.y + 0.3, pos.z);
      const bob = sleeping ? Math.sin(time * 1.6) * 0.05 : alarmed ? Math.abs(Math.sin(time * 9)) * 0.04 : 0;
      icon.position.set(headPos.x, headPos.y + 0.32 + bob, headPos.z);
      icon.scale.setScalar(alarmed ? 0.4 : 0.3);

      // In the way of the chase camera: within a metre of it (of the line from his hips to the
      // top of his head) and nearer to it than the cat is. Then he fades out quickly; a fade
      // that followed the distance would leave him half dithered, which the brush smears into
      // noise. Beyond the cat (looming over it) he is always drawn. Faded, he stays out of the
      // AO pass too, whose override material knows nothing of the dithering.
      let inTheWay = false;
      if (near && hips && headTop) {
        hips.getWorldPosition(spine.start);
        spine.end.copy(headPos);
        const d = near.distanceTo(spine.closestPointToPoint(near, true, onSpine));
        inTheWay = d < 1 && (!cat || d < near.distanceTo(cat));
      }
      seen = near ? seen + ((inTheWay ? 0 : 1) - seen) * Math.min(1, dt * 10) : 1;
      for (const mat of skin) mat.opacity = seen;
      if (model) model.userData.noAO = seen < 0.75;
      icon.material.opacity = (sleeping ? 0.75 : 1) * seen;
      icon.visible = seen > 0.05;
    },
  };
}
