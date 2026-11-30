/**
 * Job shift definitions and schedule checks.
 * @module core/ScheduleSystem
 */
const DEFAULT_SHIFT = { startHour: 7, endHour: 18 };

export const JOB_SHIFTS = {
  builder: { startHour: 7, endHour: 18 },
  farmer: { startHour: 6, endHour: 18 },
  fisherman: { startHour: 6, endHour: 18 },
  hunter: { startHour: 7, endHour: 18 },
  woodcutter: { startHour: 7, endHour: 18 },
  miner: { startHour: 6, endHour: 18 },
  gatherer: { startHour: 7, endHour: 17 },
  hauler: { startHour: 8, endHour: 18 },
  animal_handler: { startHour: 6, endHour: 18 },
  soldier: { startHour: 6, endHour: 18 },
  healer: { startHour: 8, endHour: 18 },
  guard: { startHour: 20, endHour: 6 },
};

export class ScheduleSystem {
  getShift(jobId) {
    return JOB_SHIFTS[jobId] ?? DEFAULT_SHIFT;
  }

  isOnShift(jobId, clock) {
    const { startHour, endHour } = this.getShift(jobId);
    const hour = clock.hour + clock.minute / 60;
    return startHour < endHour
      ? hour >= startHour && hour < endHour
      : hour >= startHour || hour < endHour;
  }
}
