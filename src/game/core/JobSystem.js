/**
 * JobSystem — job assignment, eligibility checks, and job management.
 *
 * Rules:
 * - Skills are NEVER reset on reassignment.
 * - An ineligible assignment is refused with a specific reason.
 * - A villager can only have one job at a time.
 * - Pausing a job freezes the villager's task state without removing job data.
 *
 * @module core/JobSystem
 */
import { JOB_DEFS } from '../data/jobs.js';

export class JobSystem {
  constructor() {
    /** @type {Map<string, string>} villagerId → jobId */
    this._assignments = new Map();
    /** @type {Set<string>} paused villager ids */
    this._paused = new Set();
    /** @type {Map<string, number>} villagerId → job priority (1–5) */
    this._priorities = new Map();
  }

  /**
   * Check eligibility. Returns { eligible: bool, reason: string }
   * @param {object} character
   * @param {string} jobId
   */
  checkEligibility(character, jobId) {
    const def = JOB_DEFS[jobId];
    if (!def) return { eligible: false, reason: `Unknown job: ${jobId}` };
    // Min skill check
    if (def.primarySkill && def.minSkill > 0) {
      const skill = character.skills?.[def.primarySkill]?.level ?? 0;
      if (skill < def.minSkill) {
        return {
          eligible: false,
          reason: `Requires ${def.primarySkill} level ${def.minSkill} (${character.name.first} has ${skill})`,
        };
      }
    }
    // Attribute checks
    for (const [attr, minVal] of Object.entries(def.requiredAttributes ?? {})) {
      const val = character.attributes?.[attr] ?? 0;
      if (val < minVal) {
        return {
          eligible: false,
          reason: `Requires ${attr} ≥ ${minVal} (${character.name.first} has ${val})`,
        };
      }
    }
    return { eligible: true, reason: '' };
  }

  /**
   * Assign a job. Returns { success: bool, reason: string }
   * @param {object} character  mutable character object
   * @param {string} jobId
   */
  assign(character, jobId) {
    const { eligible, reason } = this.checkEligibility(character, jobId);
    if (!eligible) return { success: false, reason };
    character.job = jobId;
    character.taskState = 'idle';
    character.task = null;
    character.taskReason = null;
    character._targetNode = null;
    character._currentActivity = null;
    character._carryItem = null;
    character._carryQty = 0;
    character.activityIcon = null;
    this._assignments.set(character.id, jobId);
    this._paused.delete(character.id);
    if (!this._priorities.has(character.id)) this._priorities.set(character.id, 3);
    return { success: true, reason: '' };
  }

  /**
   * Remove job (set to idle/unassigned).
   * @param {object} character
   */
  unassign(character) {
    character.job = null;
    character.taskState = 'idle';
    character.task = null;
    character.taskReason = null;
    character.activityIcon = null;
    this._assignments.delete(character.id);
    this._paused.delete(character.id);
  }

  /** Pause job execution (task engine will not tick this character). */
  pause(villagerId) { this._paused.add(villagerId); }

  /** Resume paused job. */
  resume(villagerId) { this._paused.delete(villagerId); }

  isPaused(villagerId) { return this._paused.has(villagerId); }

  setPriority(villagerId, priority) {
    const value = Math.max(1, Math.min(5, Math.floor(Number(priority) || 3)));
    this._priorities.set(villagerId, value);
  }

  getPriority(villagerId) { return this._priorities.get(villagerId) ?? 3; }

  getJob(villagerId) { return this._assignments.get(villagerId) ?? null; }

  getAll() { return Array.from(this._assignments.entries()); }

  serialize() {
    return {
      assignments: Array.from(this._assignments.entries()),
      paused: Array.from(this._paused),
      priorities: Array.from(this._priorities.entries()),
    };
  }

  deserialize(data) {
    this._assignments = new Map(data?.assignments ?? []);
    this._paused = new Set(data?.paused ?? []);
    this._priorities = new Map(data?.priorities ?? []);
  }
}
