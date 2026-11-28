// SPDX-License-Identifier: GPL-3.0-only
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Signals} from '../core/render/signals.js';
import {ResourceScope} from '../core/utils.js';
import {SurfaceBinding, childSignal} from '../core/actors.js';
import {EFFECT_KEYS} from '../core/appearanceKeys.js';

const DISCOVERY_KEYS = [
    'blur-menus', 'blur-notifications', 'blur-dialogs', 'blur-folders',
    'blur-alt-tab', 'blur-osd', 'blur-screenshot',
];

export default class BlurModule {
    constructor({settings, logger}) {
        Object.assign(this, {settings, logger});
        this.signals = new Signals();
        this.scope = new ResourceScope(error => logger.error('Blur cleanup', error));
        this.discovery = new Signals();
        this.bindings = new Map();
        this.roots = new Map();
    }

    enable() {
        this.active = true;
        for (const key of ['blur-calendar', 'blur-quick-settings', 'blur-overview', 'blur-lock-screen', ...DISCOVERY_KEYS])
            this.settings.get_boolean(key);
        const sync = this.scope.debounce(0, () => this.sync());
        this.signals.connect(this.settings, 'changed', (_settings, key) => {
            if (key.startsWith('blur-') || EFFECT_KEYS.has(key) || key === 'surface-opacity')
                sync();
        });
        this.signals.connect(Main.layoutManager, 'startup-complete', sync);
        this.signals.connect(Main.sessionMode, 'updated', () => this.sync());
        this.sync();
    }

    _bind(identity, box, anchor, key, menu = null, options = {}) {
        if (!box || !anchor?.get_parent() || this.bindings.has(identity))
            return;
        const binding = new SurfaceBinding({
            box, anchor, menu, options, settings: this.settings, logger: this.logger,
            enabled: () => this.active && !Main.sessionMode.isLocked && this.settings.get_boolean(key),
            onDestroy: () => this.bindings.delete(identity),
        });
        binding.key = key;
        this.bindings.set(identity, binding);
    }

    _discover(actor, keys, knownMenus) {
        if (this.roots.has(actor) || knownMenus.has(actor) || actor.name?.startsWith('gse-'))
            return;
        const name = actor.constructor.name;
        const delegate = actor._delegate;
        let key;
        if (actor.get_parent() === Main.messageTray?._bannerBin)
            key = 'blur-notifications';
        else if (name.includes('AppFolderDialog'))
            key = 'blur-folders';
        else if (name.includes('SwitcherPopup'))
            key = 'blur-alt-tab';
        else if (name.includes('OsdWindow'))
            key = 'blur-osd';
        else if (name.includes('ScreenshotUI'))
            key = 'blur-screenshot';
        else if (actor.dialogLayout || actor.get_parent() === Main.layoutManager.modalDialogGroup)
            key = 'blur-dialogs';
        else if (delegate?.isOpen !== undefined || actor.has_style_class_name?.('popup-menu'))
            key = 'blur-menus';

        if (!keys.has(key))
            return;
        const inspect = () => {
            if (key === 'blur-menus') {
                const menu = actor._delegate;
                if (menu?.isOpen !== undefined)
                    this._bind(actor, menu.box, menu.actor, key, menu);
            } else if (key === 'blur-dialogs') {
                this._bind(actor, actor.dialogLayout?._dialog ?? actor.dialogLayout, actor, key);
            } else if (key === 'blur-folders') {
                this._bind(actor, actor._viewBox, actor, key);
            } else if (key === 'blur-alt-tab') {
                this._bind(actor, actor._switcherList, actor, key);
                if (actor._thumbnails)
                    this._bind(actor._thumbnails, actor._thumbnails, actor, key, null, {allowSiblingGaps: true});
            } else if (key === 'blur-osd') {
                this._bind(actor, actor._hbox, actor, key);
            } else if (key === 'blur-screenshot') {
                // Controls sit above the screenshot texture inside this actor.
                this._bind(actor, actor._panel, actor._panel, key);
            } else {
                this._bind(actor, actor, Main.messageTray._bannerBin, key);
            }
        };
        const signals = new Signals();
        this.roots.set(actor, signals);
        signals.connect(actor, 'destroy', () => {
            signals.clear();
            this.roots.delete(actor);
        });
        // Actor insertion can precede construction of the control subtree.
        signals.connect(actor, 'notify::mapped', inspect);
        if (key === 'blur-alt-tab')
            signals.connect(actor, childSignal(actor), inspect);
        inspect();
    }

    _clearDiscovery() {
        this.discovery.clear();
        for (const signals of this.roots.values())
            signals.clear();
        this.roots.clear();
    }

    _syncDiscovery(keys, menus) {
        const signature = [...keys].join(',');
        const knownMenus = new Set(menus.map(([, menu]) => menu?.actor).filter(Boolean));
        if (signature === this.discoverySignature &&
            knownMenus.size === this.knownMenus.size &&
            [...knownMenus].every(actor => this.knownMenus.has(actor)))
            return;
        this.discoverySignature = signature;
        this.knownMenus = knownMenus;
        this._clearDiscovery();
        const groups = new Set();
        if (['blur-menus', 'blur-folders', 'blur-alt-tab', 'blur-osd', 'blur-screenshot', 'blur-dialogs']
            .some(key => keys.has(key)))
            groups.add(Main.uiGroup);
        if (keys.has('blur-folders'))
            groups.add(Main.layoutManager.overviewGroup);
        if (keys.has('blur-screenshot'))
            groups.add(Main.layoutManager.screenshotUIGroup);
        if (keys.has('blur-dialogs'))
            groups.add(Main.layoutManager.modalDialogGroup);
        if (keys.has('blur-notifications'))
            groups.add(Main.messageTray?._bannerBin);
        for (const group of groups) {
            if (!group)
                continue;
            const discover = actor => this._discover(actor, keys, knownMenus);
            this.discovery.connect(group, childSignal(group), (_group, actor) => discover(actor));
            for (const actor of group.get_children())
                discover(actor);
        }
    }

    _syncBackgrounds() {
        const locked = Main.sessionMode.isLocked;
        const overview = !locked && this.settings.get_boolean('blur-overview');
        const lock = this.settings.get_boolean('blur-lock-screen');
        const signature = `${overview}:${lock}`;
        if (signature === this.backgroundSignature) {
            this.backgrounds?.sync();
            return;
        }
        this.backgroundSignature = signature;
        const token = this.backgroundToken = {};
        this.backgrounds?.disable();
        this.backgrounds = null;
        if (!overview && !lock)
            return;
        import('../core/backgrounds.js').then(({Backgrounds}) => {
            if (token !== this.backgroundToken)
                return;
            this.backgrounds = new Backgrounds(this.settings, {overview, lock});
            this.backgrounds.enable();
        }).catch(error => {
            if (token !== this.backgroundToken)
                return;
            this.backgrounds?.disable();
            this.backgrounds = null;
            this.backgroundSignature = null;
            this.logger.error('Wallpaper blur', error);
        });
    }

    sync() {
        if (!this.active)
            return;
        const locked = Main.sessionMode.isLocked;
        const menus = [
            ['blur-calendar', Main.panel.statusArea.dateMenu?.menu],
            ['blur-quick-settings', Main.panel.statusArea.quickSettings?.menu],
        ];
        const menuKeys = new Map(menus.map(([key, menu]) => [menu?.actor, key]));
        for (const [identity, binding] of this.bindings) {
            if (locked || !this.settings.get_boolean(binding.key) ||
                (menuKeys.has(identity) && menuKeys.get(identity) !== binding.key))
                binding.destroy();
        }
        const keys = new Set(locked ? [] : DISCOVERY_KEYS.filter(key => this.settings.get_boolean(key)));
        this._syncDiscovery(keys, menus);
        if (!locked) {
            for (const [key, menu] of menus) {
                if (this.settings.get_boolean(key) && menu?.box && menu.actor)
                    this._bind(menu.actor, menu.box, menu.actor, key, menu);
            }
        }
        for (const binding of this.bindings.values())
            binding.sync();
        this._syncBackgrounds();
    }

    disable() {
        this.active = false;
        this.backgroundToken = null;
        this.signals.clear();
        this.scope.dispose();
        this._clearDiscovery();
        this.backgrounds?.disable();
        this.backgrounds = null;
        for (const binding of this.bindings.values())
            binding.destroy();
    }
}
