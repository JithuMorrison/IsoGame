export const TILE_W = 64;           // isometric tile width in pixels
export const TILE_H = 32;           // isometric tile height (2:1 ratio)
export const MAP_W = 60;            // map width in tiles
export const MAP_H = 60;            // map height in tiles
export const SIM_TPS = 20;          // simulation ticks per real second (at 1× speed)
export const GAME_MINS_PER_TICK = 3; // 3 game minutes elapse per simulation tick

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const DAYS_PER_SEASON = 30;
export const HOURS_PER_DAY = 24;

// Derived time constants
export const TICKS_PER_GAME_MINUTE = 1;                                            // 1 tick = GAME_MINS_PER_TICK minutes
export const TICKS_PER_GAME_HOUR   = Math.round(60 / GAME_MINS_PER_TICK);         // 20
export const TICKS_PER_GAME_DAY    = TICKS_PER_GAME_HOUR * HOURS_PER_DAY;         // 480
export const TICKS_PER_SEASON      = TICKS_PER_GAME_DAY * DAYS_PER_SEASON;        // 14400
export const TICKS_PER_YEAR        = TICKS_PER_SEASON * SEASONS.length;           // 57600

// Camera / rendering
export const MIN_ZOOM = 0.4;
export const MAX_ZOOM = 2.5;
export const PAN_SPEED = 8; // pixels per tick
