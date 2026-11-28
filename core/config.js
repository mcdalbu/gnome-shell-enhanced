// SPDX-License-Identifier: GPL-3.0-only
export const MODULES = new Map([
    ['blur-enabled', () => import('../modules/blur.js')],
    ['panel-enabled', () => import('../modules/panel.js')],
    ['opacity-enabled', () => import('../modules/opacity.js')],
    ['shadows-enabled', () => import('../modules/shadows.js')],
    ['docks-enabled', () => import('../modules/docks.js')],
]);
