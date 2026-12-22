import {
  CheckpointDef,
  CIRCUIT_CHECKPOINTS,
  computeTrackMinDistSq,
  OFF_TRACK_THRESHOLD_SQ,
  START_LINE,
} from './trackCircuit';

export interface TestDriveInput {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  analogSteer?: number;
}

export interface TestDriveState {
  x: number;
  z: number;
  heading: number;
  speed: number;
  steerAngle: number;
  visualSteer: number;
  driftSlip: number;
  bodyRoll: number;
  bodyPitch: number;
  elapsedTime: number;
  countdownRemaining: number;
  nextCheckpointIndex: number;
  isBraking: boolean;
  isDrifting: boolean;
  isOffTrack: boolean;
  offTrackCount: number;
}

const MAX_SPEED = 26;
const OFF_TRACK_MAX_SPEED = MAX_SPEED * 0.38;
const REVERSE_MAX_SPEED = -9;
const ACCELERATION = 18.5;
const BRAKE_FORCE = 30;
const DRAG = 3.1;
const OFF_TRACK_DRAG = 10.5;
const MAX_WHEEL_STEER = 0.52;
const COUNTDOWN_DURATION = 2.2;
const CHECKPOINT_RADIUS_SQ = 7.4 * 7.4;
const ARENA_BOUND = 145;

export function createInitialTestDriveState(): TestDriveState {
  return {
    x: START_LINE.spawnX,
    z: START_LINE.spawnZ,
    heading: START_LINE.heading,
    speed: 0,
    steerAngle: 0,
    visualSteer: 0,
    driftSlip: 0,
    bodyRoll: 0,
    bodyPitch: 0,
    elapsedTime: 0,
    countdownRemaining: COUNTDOWN_DURATION,
    nextCheckpointIndex: 0,
    isBraking: false,
    isDrifting: false,
    isOffTrack: false,
    offTrackCount: 0,
  };
}

export function resetTestDriveState(state: TestDriveState): void {
  state.x = START_LINE.spawnX;
  state.z = START_LINE.spawnZ;
  state.heading = START_LINE.heading;
  state.speed = 0;
  state.steerAngle = 0;
  state.visualSteer = 0;
  state.driftSlip = 0;
  state.bodyRoll = 0;
  state.bodyPitch = 0;
  state.elapsedTime = 0;
  state.countdownRemaining = COUNTDOWN_DURATION;
  state.nextCheckpointIndex = 0;
  state.isBraking = false;
  state.isDrifting = false;
  state.isOffTrack = false;
  state.offTrackCount = 0;
}

export interface PhysicsStepResult {
  checkpointPassed: CheckpointDef | null;
  justFinished: boolean;
  enteredOffTrack: boolean;
}

/**
 * Pure zero-allocation arcade kinematics step with off-track penalty & sequential checkpoints.
 * Car forward direction at heading=0 is +Z: (sin(heading), 0, cos(heading)).
 */
export function stepTestDrivePhysics(
  state: TestDriveState,
  input: TestDriveInput,
  rawDelta: number,
  finished: boolean
): PhysicsStepResult {
  const dt = Math.min(rawDelta, 0.05);
  let checkpointPassed: CheckpointDef | null = null;
  let justFinished = false;
  let enteredOffTrack = false;

  if (state.countdownRemaining > 0 && !finished) {
    state.countdownRemaining = Math.max(0, state.countdownRemaining - dt);
    return { checkpointPassed, justFinished, enteredOffTrack };
  }

  if (!finished) {
    state.elapsedTime += dt;
  }

  // Off-track check (zero raycast, zero allocation)
  const minDistSq = computeTrackMinDistSq(state.x, state.z);
  const nowOffTrack = minDistSq > OFF_TRACK_THRESHOLD_SQ;
  if (nowOffTrack && !state.isOffTrack && !finished) {
    state.offTrackCount += 1;
    enteredOffTrack = true;
  }
  state.isOffTrack = nowOffTrack;

  const wantThrottle = !finished && input.throttle;
  const wantBrake = !finished && input.brake;
  const wantDrift = !finished && input.drift && Math.abs(state.speed) > 4;

  state.isDrifting = wantDrift;
  state.isBraking = (wantBrake && state.speed > 0.5) || wantDrift;

  const currentMaxSpeed = nowOffTrack ? OFF_TRACK_MAX_SPEED : MAX_SPEED;
  const currentDrag = nowOffTrack ? OFF_TRACK_DRAG : DRAG;

  if (wantThrottle) {
    state.speed += (nowOffTrack ? ACCELERATION * 0.55 : ACCELERATION) * dt;
  } else if (wantBrake) {
    if (state.speed > 0.5) {
      state.speed -= BRAKE_FORCE * dt;
    } else {
      state.speed -= ACCELERATION * 0.65 * dt;
    }
  } else {
    const dragStep = currentDrag * (finished ? 2.4 : 1) * dt;
    if (state.speed > 0) {
      state.speed = Math.max(0, state.speed - dragStep);
    } else if (state.speed < 0) {
      state.speed = Math.min(0, state.speed + dragStep);
    }
  }

  // Smoothly cap speed when entering grass/gravel
  if (nowOffTrack && state.speed > currentMaxSpeed) {
    state.speed = Math.max(currentMaxSpeed, state.speed - OFF_TRACK_DRAG * 1.4 * dt);
  }

  if (wantDrift) {
    state.speed *= Math.max(0, 1 - 0.65 * dt);
  }

  state.speed = Math.max(REVERSE_MAX_SPEED, Math.min(MAX_SPEED, state.speed));

  const digitalSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const steerInput = !finished
    ? digitalSteer !== 0
      ? digitalSteer
      : Math.max(-1, Math.min(1, input.analogSteer ?? 0))
    : 0;
  const targetVisualSteer = steerInput * MAX_WHEEL_STEER;
  state.visualSteer += (targetVisualSteer - state.visualSteer) * Math.min(1, dt * 11);

  if (Math.abs(state.speed) > 0.1) {
    const speedRatio = Math.min(1, Math.abs(state.speed) / 6.5);
    const reverseSign = state.speed >= 0 ? 1 : -1;
    const driftTurnBoost = wantDrift ? 1.38 : 1.0;
    const turnRate =
      (state.visualSteer / MAX_WHEEL_STEER) * 2.45 * speedRatio * reverseSign * driftTurnBoost;
    state.steerAngle = turnRate;
    state.heading += turnRate * dt;
  } else {
    state.steerAngle = 0;
  }

  const targetSlip = wantDrift ? -steerInput * 0.24 : 0;
  state.driftSlip += (targetSlip - state.driftSlip) * Math.min(1, dt * 6.5);

  const travelHeading = state.heading + state.driftSlip;
  const forwardX = Math.sin(travelHeading);
  const forwardZ = Math.cos(travelHeading);

  state.x += forwardX * state.speed * dt;
  state.z += forwardZ * state.speed * dt;

  // Soft outer arena safety boundary
  if (state.x > ARENA_BOUND) {
    state.x = ARENA_BOUND;
    state.speed *= 0.6;
  } else if (state.x < -ARENA_BOUND) {
    state.x = -ARENA_BOUND;
    state.speed *= 0.6;
  }
  if (state.z > ARENA_BOUND) {
    state.z = ARENA_BOUND;
    state.speed *= 0.6;
  } else if (state.z < -ARENA_BOUND) {
    state.z = -ARENA_BOUND;
    state.speed *= 0.6;
  }

  // Body roll (rotation.z) and pitch (rotation.x)
  const targetRoll = state.steerAngle * (Math.abs(state.speed) / MAX_SPEED) * 0.045;
  const targetPitch = wantThrottle ? -0.016 : state.isBraking ? 0.022 : 0;
  state.bodyRoll += (targetRoll - state.bodyRoll) * Math.min(1, dt * 8);
  state.bodyPitch += (targetPitch - state.bodyPitch) * Math.min(1, dt * 9);

  // Sequential 4 Checkpoints -> Finish Line
  if (!finished) {
    if (state.nextCheckpointIndex < CIRCUIT_CHECKPOINTS.length) {
      const cp = CIRCUIT_CHECKPOINTS[state.nextCheckpointIndex];
      const dx = state.x - cp.x;
      const dz = state.z - cp.z;
      if (dx * dx + dz * dz < CHECKPOINT_RADIUS_SQ) {
        checkpointPassed = cp;
        state.nextCheckpointIndex += 1;
      }
    } else {
      const dx = state.x - START_LINE.x;
      const dz = state.z - START_LINE.z;
      if (dx * dx + dz * dz < CHECKPOINT_RADIUS_SQ) {
        justFinished = true;
      }
    }
  }

  return { checkpointPassed, justFinished, enteredOffTrack };
}
