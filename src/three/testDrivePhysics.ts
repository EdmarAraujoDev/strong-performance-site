export interface GateDef {
  id: string;
  indexLabel: string;
  systemName: string;
  x: number;
  z: number;
  /** Facing angle in radians (Y rotation) */
  rotY: number;
}

export const GATE_RADIUS = 3.2;
export const GATE_RADIUS_SQ = GATE_RADIUS * GATE_RADIUS;
export const ARENA_LIMIT = 42;

/**
 * Sequential slalom/circuit along +Z (front = +Z, left = +X, right = -X).
 */
export const CALIBRATION_GATES: GateDef[] = [
  { id: 'motor', indexLabel: '01', systemName: 'MOTOR', x: 0, z: 11, rotY: 0 },
  { id: 'suspensao', indexLabel: '02', systemName: 'SUSPENSÃO', x: 9, z: 23, rotY: 0.45 },
  { id: 'freios', indexLabel: '03', systemName: 'FREIOS', x: -3, z: 33, rotY: -0.9 },
  { id: 'eletrica', indexLabel: '04', systemName: 'ELÉTRICA', x: -16, z: 24, rotY: -2.2 },
  { id: 'alinhamento', indexLabel: '05', systemName: 'ALINHAMENTO', x: -12, z: 10, rotY: -2.8 },
];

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
  nextGateIndex: number;
  isBraking: boolean;
  isDrifting: boolean;
}

const MAX_SPEED = 26;
const REVERSE_MAX_SPEED = -9;
const ACCELERATION = 18.5;
const BRAKE_FORCE = 30;
const DRAG = 3.1;
const MAX_WHEEL_STEER = 0.52; // ~30 deg

export function createInitialTestDriveState(): TestDriveState {
  return {
    x: 0,
    z: 0,
    heading: 0,
    speed: 0,
    steerAngle: 0,
    visualSteer: 0,
    driftSlip: 0,
    bodyRoll: 0,
    bodyPitch: 0,
    elapsedTime: 0,
    nextGateIndex: 0,
    isBraking: false,
    isDrifting: false,
  };
}

export function resetTestDriveState(state: TestDriveState): void {
  state.x = 0;
  state.z = 0;
  state.heading = 0;
  state.speed = 0;
  state.steerAngle = 0;
  state.visualSteer = 0;
  state.driftSlip = 0;
  state.bodyRoll = 0;
  state.bodyPitch = 0;
  state.elapsedTime = 0;
  state.nextGateIndex = 0;
  state.isBraking = false;
  state.isDrifting = false;
}

/**
 * Pure zero-allocation arcade kinematics step.
 * Car forward direction at heading=0 is +Z: (sin(heading), 0, cos(heading)).
 * Pressing Left (+1) increases heading -> turns toward +X (left from chase cam at -Z).
 */
export function stepTestDrivePhysics(
  state: TestDriveState,
  input: TestDriveInput,
  rawDelta: number,
  finished: boolean
): { gatePassed: GateDef | null; justFinished: boolean } {
  const dt = Math.min(rawDelta, 0.05);
  let gatePassed: GateDef | null = null;
  let justFinished = false;

  if (!finished) {
    state.elapsedTime += dt;
  }

  const wantThrottle = !finished && input.throttle;
  const wantBrake = !finished && input.brake;
  const wantDrift = !finished && input.drift && Math.abs(state.speed) > 4;

  state.isDrifting = wantDrift;
  state.isBraking = (wantBrake && state.speed > 0.5) || wantDrift;

  if (wantThrottle) {
    state.speed += ACCELERATION * dt;
  } else if (wantBrake) {
    if (state.speed > 0.5) {
      state.speed -= BRAKE_FORCE * dt;
    } else {
      state.speed -= ACCELERATION * 0.65 * dt;
    }
  } else {
    const dragStep = DRAG * (finished ? 2.4 : 1) * dt;
    if (state.speed > 0) {
      state.speed = Math.max(0, state.speed - dragStep);
    } else if (state.speed < 0) {
      state.speed = Math.min(0, state.speed + dragStep);
    }
  }

  if (wantDrift) {
    state.speed *= Math.max(0, 1 - 0.65 * dt);
  }

  state.speed = Math.max(REVERSE_MAX_SPEED, Math.min(MAX_SPEED, state.speed));

  // Visual wheel steer (+1 = left -> +0.52 rad, -1 = right -> -0.52 rad)
  const digitalSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const steerInput = !finished
    ? digitalSteer !== 0
      ? digitalSteer
      : Math.max(-1, Math.min(1, input.analogSteer ?? 0))
    : 0;
  const targetVisualSteer = steerInput * MAX_WHEEL_STEER;
  state.visualSteer += (targetVisualSteer - state.visualSteer) * Math.min(1, dt * 11);

  // Heading only turns when moving (|speed| > 0.1), reversing direction in reverse gear
  if (Math.abs(state.speed) > 0.1) {
    const speedRatio = Math.min(1, Math.abs(state.speed) / 6.5);
    const reverseSign = state.speed >= 0 ? 1 : -1;
    const driftTurnBoost = wantDrift ? 1.38 : 1.0;
    const turnRate = (state.visualSteer / MAX_WHEEL_STEER) * 2.4 * speedRatio * reverseSign * driftTurnBoost;
    state.steerAngle = turnRate;
    state.heading += turnRate * dt;
  } else {
    state.steerAngle = 0;
  }

  // Drift slip
  const targetSlip = wantDrift ? -steerInput * 0.24 : 0;
  state.driftSlip += (targetSlip - state.driftSlip) * Math.min(1, dt * 6.5);

  const travelHeading = state.heading + state.driftSlip;
  const forwardX = Math.sin(travelHeading);
  const forwardZ = Math.cos(travelHeading);

  state.x += forwardX * state.speed * dt;
  state.z += forwardZ * state.speed * dt;

  // Soft arena limits (±42)
  if (state.x > ARENA_LIMIT) {
    state.x = ARENA_LIMIT;
    state.speed *= 0.6;
  } else if (state.x < -ARENA_LIMIT) {
    state.x = -ARENA_LIMIT;
    state.speed *= 0.6;
  }
  if (state.z > ARENA_LIMIT) {
    state.z = ARENA_LIMIT;
    state.speed *= 0.6;
  } else if (state.z < -ARENA_LIMIT) {
    state.z = -ARENA_LIMIT;
    state.speed *= 0.6;
  }

  // Body roll (rotation.z) and pitch (rotation.x) when front = +Z
  const targetRoll = state.steerAngle * (Math.abs(state.speed) / MAX_SPEED) * 0.045;
  const targetPitch = wantThrottle
    ? -0.016
    : state.isBraking
    ? 0.022
    : 0;
  state.bodyRoll += (targetRoll - state.bodyRoll) * Math.min(1, dt * 8);
  state.bodyPitch += (targetPitch - state.bodyPitch) * Math.min(1, dt * 9);

  // Sequential Gate 2D Collision (zero raycast)
  if (!finished && state.nextGateIndex < CALIBRATION_GATES.length) {
    const gate = CALIBRATION_GATES[state.nextGateIndex];
    const dx = state.x - gate.x;
    const dz = state.z - gate.z;
    if (dx * dx + dz * dz < GATE_RADIUS_SQ) {
      gatePassed = gate;
      state.nextGateIndex += 1;
      if (state.nextGateIndex >= CALIBRATION_GATES.length) {
        justFinished = true;
      }
    }
  }

  return { gatePassed, justFinished };
}
