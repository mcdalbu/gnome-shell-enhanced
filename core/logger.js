// SPDX-License-Identifier: GPL-3.0-only
export class Logger {
    constructor(debug = false) {
        this.debugEnabled = debug;
    }

    debug(message) {
        if (this.debugEnabled)
            console.debug(`[GNOME Shell Enhanced] ${message}`);
    }

    error(message, error) {
        console.error(`[GNOME Shell Enhanced] ${message}: ${error?.stack ?? error}`);
    }
}
