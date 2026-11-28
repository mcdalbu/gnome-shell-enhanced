// SPDX-License-Identifier: GPL-3.0-only
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {migrateAppearance} from './core/appearance.js';
import {Logger} from './core/logger.js';
import {ModuleManager} from './core/moduleManager.js';

export default class GnomeShellEnhanced extends Extension {
    enable() {
        if (this._manager)
            return;

        const settings = this.getSettings();
        migrateAppearance(settings);
        const logger = new Logger(settings.get_boolean('debug-logging'));
        const manager = new ModuleManager(settings, Main.sessionMode, logger);
        this._manager = manager;
        try {
            manager.enable();
        } catch (error) {
            this.disable();
            logger.error('Extension activation', error);
        }
    }

    disable() {
        const manager = this._manager;
        this._manager = null;
        manager?.disable();
    }
}
