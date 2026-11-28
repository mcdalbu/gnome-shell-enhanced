// SPDX-License-Identifier: GPL-3.0-only
import {MODULES} from './config.js';
import {ResourceScope} from './utils.js';

const LOCK_BLUR = 'blur-lock-screen';

export class ModuleManager {
    constructor(settings, session, logger, modules = MODULES) {
        Object.assign(this, {settings, session, logger, modules});
        this.slots = new Map();
        this.scope = new ResourceScope(error => logger.error('Manager cleanup', error));
        this.active = false;
    }

    enable() {
        if (this.active)
            return;
        this.active = true;
        this.scope.connect(this.settings, 'changed', (_settings, key) => {
            if (this.modules.has(key))
                this._sync(key);
            else if (key === LOCK_BLUR && this.session.isLocked)
                this._sync('blur-enabled');
        });
        this.settings.get_boolean(LOCK_BLUR);
        this.scope.connect(this.session, 'updated', () => this._syncAll());
        this._syncAll();
    }

    _syncAll() {
        for (const key of this.modules.keys())
            this._sync(key);
    }

    _wanted(key) {
        return this.active && this.settings.get_boolean(key) &&
            (!this.session.isLocked ||
                (key === 'blur-enabled' && this.settings.get_boolean(LOCK_BLUR)));
    }

    _sync(key) {
        const slot = this.slots.get(key);
        if (!this._wanted(key)) {
            if (slot)
                this._stop(key, slot);
        } else if (!slot) {
            const next = {instance: null};
            this.slots.set(key, next);
            void this._start(key, next);
        }
    }

    async _start(key, slot) {
        try {
            // Skip even the import if this setting changes in the same turn.
            await Promise.resolve();
            if (this.slots.get(key) !== slot)
                return;
            const {default: Feature} = await this.modules.get(key)();
            if (this.slots.get(key) !== slot || !this._wanted(key))
                return;
            slot.instance = new Feature({settings: this.settings, logger: this.logger});
            slot.instance.enable();
            this.logger.debug(`Enabled ${key}`);
        } catch (error) {
            if (this.slots.get(key) === slot) {
                this._stop(key, slot);
                this.logger.error(`Module ${key}`, error);
            }
        }
    }

    _stop(key, slot) {
        this.slots.delete(key);
        try {
            const cleanup = slot.instance?.disable();
            cleanup?.catch(error => this.logger.error(`Cleanup ${key}`, error));
        } catch (error) {
            this.logger.error(`Cleanup ${key}`, error);
        }
    }

    disable() {
        this.active = false;
        this.scope.dispose();
        for (const [key, slot] of [...this.slots].reverse())
            this._stop(key, slot);
    }
}
