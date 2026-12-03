// -----------------------------------------------------------------------------
// What survives a restart, in /data (the only writable volume):
//   - the last forecast of every town, so a restart of Gladys or of the
//     container does not spend API units again;
//   - whether rain was already announced per town, so "Rain expected" fires
//     once per rainy spell, not once per restart.
// No secret is written here: the API key stays in the Gladys configuration.
// -----------------------------------------------------------------------------

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const FILE = 'metservice-state.json';

export class Store {
  /** @param {string} [dir] */
  constructor(dir = process.env.DATA_DIR ?? '/data') {
    this.dir = dir;
    this.data = { readings: {}, rain: {} };
    this.writing = Promise.resolve();
  }

  async load() {
    try {
      const parsed = JSON.parse(await readFile(join(this.dir, FILE), 'utf8'));
      this.data = {
        readings: parsed?.readings && typeof parsed.readings === 'object' ? parsed.readings : {},
        rain: parsed?.rain && typeof parsed.rain === 'object' ? parsed.rain : {},
      };
    } catch {
      // First start, or an unreadable file: start empty.
      this.data = { readings: {}, rain: {} };
    }
  }

  reading(townId) {
    return this.data.readings[townId] ?? null;
  }

  setReading(townId, model) {
    this.data.readings[townId] = model;
    return this.save();
  }

  rainSeen(townId) {
    return this.data.rain[townId] ?? null;
  }

  setRainSeen(townId, seen) {
    this.data.rain[townId] = seen;
    return this.save();
  }

  /** Forget the towns no longer configured. */
  keepOnly(townIds) {
    const keep = new Set(townIds);
    for (const section of ['readings', 'rain']) {
      for (const id of Object.keys(this.data[section])) {
        if (!keep.has(id)) {
          delete this.data[section][id];
        }
      }
    }
    return this.save();
  }

  /**
   * Atomic write (temporary file then rename), one at a time. Never rejects:
   * a failed write is reported to `onError` (the memory copy stays right).
   */
  save() {
    const snapshot = JSON.stringify(this.data);
    this.writing = this.writing.then(async () => {
      try {
        await mkdir(this.dir, { recursive: true });
        const temporary = join(this.dir, `${FILE}.tmp`);
        await writeFile(temporary, snapshot);
        await rename(temporary, join(this.dir, FILE));
        this.onSaved?.();
      } catch (err) {
        this.onError?.(err);
      }
    });
    return this.writing;
  }

  flush() {
    return this.writing;
  }
}
