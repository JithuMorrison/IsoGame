/**
 * Versioned JSON save/load system using localStorage.
 * @module core/SaveLoad
 */

const SAVE_VERSION = 1;
const SLOT_PREFIX  = 'isogame_save_';
const SLOT_NAMES   = ['slot0', 'slot1', 'slot2', 'autosave'];

export class SaveLoad {
  /**
   * Save game state to a named slot.
   * @param {string} slotName
   * @param {object} gameState  plain-object snapshot from each system's serialize()
   */
  save(slotName, gameState) {
    if (!SLOT_NAMES.includes(slotName)) throw new Error(`Unknown slot: ${slotName}`);
    const payload = {
      version:    SAVE_VERSION,
      savedAt:    Date.now(),
      slotName,
      ...gameState,
    };
    try {
      localStorage.setItem(SLOT_PREFIX + slotName, JSON.stringify(payload));
      return true;
    } catch (e) {
      console.error('[SaveLoad] Failed to save:', e);
      return false;
    }
  }

  /**
   * Load a save slot. Returns null if not found.
   * @param {string} slotName
   * @returns {object|null}
   */
  load(slotName) {
    const raw = localStorage.getItem(SLOT_PREFIX + slotName);
    if (!raw) return null;
    try {
      const data = JSON.parse(raw);
      if (data.version !== SAVE_VERSION) {
        console.warn(`[SaveLoad] Version mismatch in ${slotName}: expected ${SAVE_VERSION}, got ${data.version}`);
      }
      return data;
    } catch (e) {
      console.error('[SaveLoad] Failed to parse save:', e);
      return null;
    }
  }

  /**
   * @returns {{ slotName: string, savedAt: number|null, exists: boolean }[]}
   */
  listSlots() {
    return SLOT_NAMES.map(name => {
      const raw = localStorage.getItem(SLOT_PREFIX + name);
      if (!raw) return { slotName: name, savedAt: null, exists: false };
      try {
        const d = JSON.parse(raw);
        return { slotName: name, savedAt: d.savedAt ?? null, exists: true };
      } catch {
        return { slotName: name, savedAt: null, exists: false };
      }
    });
  }

  /**
   * @param {string} slotName
   */
  deleteSlot(slotName) {
    localStorage.removeItem(SLOT_PREFIX + slotName);
  }

  get slots() { return SLOT_NAMES; }
}
