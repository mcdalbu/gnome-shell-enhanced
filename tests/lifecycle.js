// SPDX-License-Identifier: GPL-3.0-only
import GLib from 'gi://GLib';
import {ModuleManager} from '../core/moduleManager.js';
import {ResourceScope} from '../core/utils.js';

const assert = (value, label) => { if (!value) throw new Error(label); };
class Emitter {
    handlers = new Map();
    connect(signal, fn) { const id = Symbol(); this.handlers.set(id, [signal, fn]); return id; }
    disconnect(id) { assert(this.handlers.delete(id), 'duplicate disconnect'); }
    emit(signal, ...args) {
        for (const [type, fn] of this.handlers.values())
            if (type === signal)
                fn(this, ...args);
    }
}
class Settings extends Emitter {
    flags = new Map();
    get_boolean(key) { return this.flags.get(key) ?? false; }
    set(key, value) { this.flags.set(key, value); this.emit('changed', key); }
}
const logger = {debug() {}, error(message) { throw new Error(message); }};
const settings = new Settings();
const session = new Emitter();
let imports = 0;
let starts = 0;
let stops = 0;
let finish;
class Feature {
    enable() { starts++; }
    disable() { stops++; }
}
const exports = {default: Feature};
const modules = new Map([
    ['blur-enabled', () => { imports++; return new Promise(resolve => { finish = resolve; }); }],
    ['panel-enabled', async () => exports],
]);
const queue = async () => { await Promise.resolve(); await Promise.resolve(); };
const manager = new ModuleManager(settings, session, logger, modules);
manager.enable();
assert(settings.handlers.size === 1 && session.handlers.size === 1, 'manager signal count');
assert(imports === 0, 'all off does not import');
settings.set('blur-enabled', true);
settings.set('blur-enabled', false);
await queue();
assert(imports === 0, 'same-turn disable skipped import');
settings.set('blur-enabled', true);
await queue();
assert(imports === 1, 'blur import started');
const finishOld = finish;
settings.set('blur-enabled', false);
settings.set('blur-enabled', true);
await queue();
finishOld(exports);
await queue();
assert(starts === 0, 'invalidated import never instantiated');
finish(exports);
await queue();
assert(starts === 1, 'fresh import activated');
settings.set('panel-enabled', true);
await queue();
assert(starts === 2, 'panel activated');
settings.set('blur-lock-screen', true);
session.isLocked = true;
session.emit('updated');
assert(stops === 1 && manager.slots.size === 1, 'only lock blur remains');
settings.set('blur-lock-screen', false);
assert(stops === 2 && manager.slots.size === 0, 'lock blur can disable live');
manager.disable();
assert(settings.handlers.size === 0 && session.handlers.size === 0, 'manager clean');
const scope = new ResourceScope();
const calls = [];
scope.own(() => calls.push(1));
scope.own(() => calls.push(2));
scope.debounce(0, () => calls.push('idle'))();
scope.debounce(20, () => calls.push('timeout'))();
scope.dispose();
scope.dispose();
const loop = new GLib.MainLoop(null, false);
GLib.timeout_add(GLib.PRIORITY_DEFAULT, 25, () => { loop.quit(); return GLib.SOURCE_REMOVE; });
loop.run();
assert(calls.join() === '2,1', 'cleanup order and source cancellation');
print('PASS: stale imports, same-turn batching, lock policy, cleanup and source cancellation');
