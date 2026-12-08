/**
 * @name Seamless Dark Theme
 * @author Someone
 * @version 1.3.0
 * @description Companion to the Seamless Dark Theme. Keeps right-click menu and tooltip backgrounds lined up with your wallpaper, shows link addresses in a matching tooltip instead of the system one, and lets you choose the text colours (click the cog).
 * @source https://github.com/kmkm2op/absolute-seamlessness
 * @website https://github.com/kmkm2op/absolute-seamlessness
 */

/*
 * Copyright (C) 2026 Someone. Licensed under the GNU General Public License v2.0; see LICENSE in the repository.
 */

const PLUGIN = "SeamlessDarkTheme";
// Before the rename to Seamless Dark Theme: the old plugin/theme name and the plugin's data file
const OLD_NAME = "Absolute Seamlessness";
const OLD_DATA = "AbsoluteSeamlessness";
const COLOR_STYLE = `${PLUGIN}-text-colors`;
// Right-click menus, plus neutral tooltips (older ones by their tooltip_ + position classes, newer ones
// by data-mana-component; red/green/brand tooltips keep their colour, so aren't tracked).
const MENU_SELECTOR = [
    '[class^="menu_"][role="menu"]',
    '[class^="submenu_"]',
    '[class^="tooltip_"]:is([class*=" tooltipTop_"], [class*=" tooltipBottom_"], [class*=" tooltipLeft_"], [class*=" tooltipRight_"], [class*=" tooltipCenter_"]):not([class*=" tooltipRed_"], [class*=" tooltipGreen_"], [class*=" tooltipBrand_"])',
    '[data-mana-component="tooltip"]'
].join(", ");
const MENU_VARS = ["--bd-menu-x", "--bd-menu-y", "--bd-menu-sx", "--bd-menu-sy"];
// Discord renders pop-ups into its layer containers, and right-click menus and the newer tooltips
// into floating layers ([data-popover-layer], inside #popover-portal or a modal's own portal target).
const LAYER_SELECTOR = '[class^="layerContainer_"], [class*=" layerContainer_"], #popover-portal, [data-popover-layer]';

// The theme's six text colours, brightest first. "fallback" is BasicBackground's own default,
// used when the theme isn't enabled.
const TEXT_COLORS = [
    {
        id: "textbrightest",
        name: "Headings & selected items",
        note: "Usernames, channel and server titles, the channel you're in, and anything you hover over. Hover and selection highlights use a faint version of this colour.",
        fallback: "255, 255, 255"
    },
    {
        id: "textbrighter",
        name: "Message text",
        note: "The text of messages and most other body text, plus most icons.",
        fallback: "222, 222, 222"
    },
    {
        id: "textbright",
        name: "Buttons & secondary text",
        note: "Button and tab labels, and secondary text such as descriptions.",
        fallback: "200, 200, 200"
    },
    {
        id: "textdark",
        name: "Channel names",
        note: "Channels in the channel list other than the one you're in, and their icons.",
        fallback: "160, 160, 160"
    },
    {
        id: "textdarker",
        name: "Faded text",
        note: "Timestamps, hints, placeholders and muted channels.",
        fallback: "125, 125, 125"
    },
    {
        id: "textdarkest",
        name: "Darkest details",
        note: "Rarely used, very low-emphasis text and underlines.",
        fallback: "90, 90, 90"
    }
];

// Quick picks shown under each colour: whites/greys plus soft tints that stay readable on wallpaper.
// How long to hover a link before its address shows, like the system tooltip it replaces
const LINK_TOOLTIP_DELAY = 500;

const SWATCHES = [0xffffff, 0xe6e6e6, 0xc8c8c8, 0xa0a0a0, 0xffe0d6, 0xffc9b8, 0xfff2c4, 0xd9f5d0, 0xd2e6ff, 0xe8d9ff, 0xffd6ec];

const toHex = rgb => {
    const parts = (rgb.match(/\d+/g) || []).slice(0, 3).map(n => Math.min(255, +n));
    if (parts.length < 3) return null;
    return "#" + parts.map(n => n.toString(16).padStart(2, "0")).join("");
};
const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(", ");
const normalizeHex = value => {
    if (typeof value === "number") return "#" + value.toString(16).padStart(6, "0");
    if (typeof value !== "string") return null;
    let hex = value.trim().toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(hex)) hex = "#" + [...hex.slice(1)].map(c => c + c).join("");
    if (/^#[0-9a-f]{5}$/.test(hex)) hex = "#0" + hex.slice(1);
    return /^#[0-9a-f]{6}$/.test(hex) ? hex : null;
};

module.exports = class SeamlessDarkTheme {
    start() {
        this.migrateFromOldName();
        this.applyTextColors();
        this.startMenuAlign();
        this.startLinkTooltips();
    }

    stop() {
        BdApi.DOM.removeStyle(COLOR_STYLE);
        this.stopMenuAlign();
        this.stopLinkTooltips();
    }

    // ---- Rename from Absolute Seamlessness ----------------------------------------------------
    // Carry over saved text colours, and turn off the old plugin (both running would show every link
    // tooltip twice) and the old theme if this one is on.

    migrateFromOldName() {
        if (BdApi.Data.load(PLUGIN, "textColors") == null) {
            const old = BdApi.Data.load(OLD_DATA, "textColors");
            if (old && typeof old === "object") BdApi.Data.save(PLUGIN, "textColors", old);
        }
        const turnedOff = [];
        if (BdApi.Plugins.isEnabled(OLD_NAME)) {
            BdApi.Plugins.disable(OLD_NAME);
            turnedOff.push("plugin");
        }
        if (BdApi.Themes.isEnabled(OLD_NAME) && BdApi.Themes.isEnabled("Seamless Dark Theme")) {
            BdApi.Themes.disable(OLD_NAME);
            turnedOff.push("theme");
        }
        if (turnedOff.length) {
            BdApi.UI.showToast(`Turned off the old Absolute Seamlessness ${turnedOff.join(" and ")}. You can delete the old file${turnedOff.length > 1 ? "s" : ""}.`, {type: "info", timeout: 8000});
        }
    }

    // ---- Text colours ------------------------------------------------------------------------

    loadTextColors() {
        const saved = BdApi.Data.load(PLUGIN, "textColors");
        return saved && typeof saved === "object" ? saved : {};
    }

    // The theme's own colours, read from its :root settings (not the user's overrides).
    themeTextColors() {
        const style = getComputedStyle(document.documentElement);
        const out = {};
        for (const color of TEXT_COLORS) {
            out[color.id] = toHex(style.getPropertyValue(`--${color.id}`)) || toHex(color.fallback);
        }
        return out;
    }

    // BasicBackground reads each colour as var(--<name>_s, var(--<name>)), so setting the _s
    // variable overrides the theme's value without editing the theme file.
    applyTextColors() {
        const saved = this.loadTextColors();
        const lines = TEXT_COLORS
            .filter(color => normalizeHex(saved[color.id]))
            .map(color => `\t--${color.id}_s: ${toRgb(normalizeHex(saved[color.id]))};`);
        if (lines.length) BdApi.DOM.addStyle(COLOR_STYLE, `:root {\n${lines.join("\n")}\n}`);
        else BdApi.DOM.removeStyle(COLOR_STYLE);
    }

    setTextColor(id, value) {
        const hex = normalizeHex(value);
        if (!hex || !TEXT_COLORS.some(color => color.id === id)) return;
        const saved = this.loadTextColors();
        // Picking the theme's own colour clears the override, so later theme changes still apply.
        if (hex === this.themeTextColors()[id]) delete saved[id];
        else saved[id] = hex;
        BdApi.Data.save(PLUGIN, "textColors", saved);
        this.applyTextColors();
    }

    getSettingsPanel() {
        const saved = this.loadTextColors();
        const theme = this.themeTextColors();
        return BdApi.UI.buildSettingsPanel({
            settings: [
                {
                    type: "category",
                    id: "text",
                    name: "Text colours",
                    collapsible: false,
                    shown: true,
                    settings: TEXT_COLORS.map(color => ({
                        type: "color",
                        id: color.id,
                        name: color.name,
                        note: color.note,
                        value: normalizeHex(saved[color.id]) || theme[color.id],
                        defaultColor: theme[color.id],
                        colors: SWATCHES
                    }))
                },
                {
                    type: "button",
                    id: "resetText",
                    name: "Reset text colours",
                    note: "Go back to the theme's colours. Close and reopen this window to see them.",
                    children: "Reset",
                    onClick: () => {
                        BdApi.Data.save(PLUGIN, "textColors", {});
                        this.applyTextColors();
                        BdApi.UI.showToast("Text colours reset to the theme's colours", {type: "success"});
                    }
                }
            ],
            onChange: (category, id, value) => {
                if (category === "text") this.setTextColor(id, value);
            }
        });
    }

    // ---- Link tooltips -------------------------------------------------------------------------
    // Discord shows a link's address with the system tooltip (the title attribute), which themes
    // can't style. While a link is hovered, take its title off so that doesn't appear, and show the
    // address in a tooltip of our own that the theme draws like the others; put the title back after.

    startLinkTooltips() {
        this.onLinkOver = event => {
            const link = event.target.closest?.("a[href][title]");
            if (!link || link === this.link || !link.closest("#app-mount")) return;
            this.releaseLink();
            const title = link.getAttribute("title");
            if (!title?.trim()) return;
            link.removeAttribute("title");
            link.addEventListener("mousemove", this.onLinkMove, {passive: true});
            this.link = link;
            this.linkTitle = title;
            this.mouse = {x: event.clientX, y: event.clientY};
            this.linkTimer = setTimeout(() => this.showLinkTooltip(), LINK_TOOLTIP_DELAY);
        };
        this.onLinkMove = event => {
            if (!this.linkLayer) this.mouse = {x: event.clientX, y: event.clientY};
        };
        this.onLinkOut = event => {
            if (this.link && !this.link.contains(event.relatedTarget)) this.releaseLink();
        };
        // Like the system tooltip: gone on click, scroll or key press, and not back until the next hover
        this.onLinkDismiss = () => this.hideLinkTooltip();
        document.addEventListener("mouseover", this.onLinkOver, true);
        document.addEventListener("mouseout", this.onLinkOut, true);
        for (const type of ["mousedown", "wheel", "keydown", "scroll"]) document.addEventListener(type, this.onLinkDismiss, {capture: true, passive: true});
        window.addEventListener("blur", this.onLinkDismiss);
    }

    stopLinkTooltips() {
        this.releaseLink();
        document.removeEventListener("mouseover", this.onLinkOver, true);
        document.removeEventListener("mouseout", this.onLinkOut, true);
        for (const type of ["mousedown", "wheel", "keydown", "scroll"]) document.removeEventListener(type, this.onLinkDismiss, {capture: true});
        window.removeEventListener("blur", this.onLinkDismiss);
    }

    showLinkTooltip() {
        const mount = document.getElementById("app-mount");
        if (!this.link?.isConnected || !mount) return;
        const layer = document.createElement("div");
        layer.className = "as-link-tooltip-layer";
        const tooltip = document.createElement("div");
        tooltip.className = "as-link-tooltip";
        tooltip.setAttribute("role", "tooltip");
        tooltip.textContent = this.linkTitle;
        layer.appendChild(tooltip);
        layer.style.visibility = "hidden";
        mount.appendChild(layer);
        // Below the cursor like the system tooltip, flipped above / moved left to stay on screen
        const {width, height} = tooltip.getBoundingClientRect();
        let x = this.mouse.x;
        let y = this.mouse.y + 20;
        if (x + width > innerWidth - 8) x = Math.max(8, innerWidth - 8 - width);
        if (y + height > innerHeight - 8) y = Math.max(8, this.mouse.y - 8 - height);
        layer.style.left = `${Math.round(x)}px`;
        layer.style.top = `${Math.round(y)}px`;
        // Where the theme lines up the wallpaper copy (see the menu alignment below)
        const rect = tooltip.getBoundingClientRect();
        tooltip.style.setProperty("--bd-menu-x", `${rect.left}px`);
        tooltip.style.setProperty("--bd-menu-y", `${rect.top}px`);
        layer.style.visibility = "";
        this.linkLayer = layer;
    }

    hideLinkTooltip() {
        clearTimeout(this.linkTimer);
        this.linkLayer?.remove();
        this.linkLayer = null;
    }

    releaseLink() {
        this.hideLinkTooltip();
        if (!this.link) return;
        if (!this.link.hasAttribute("title")) this.link.setAttribute("title", this.linkTitle);
        this.link.removeEventListener("mousemove", this.onLinkMove);
        this.link = null;
    }

    // ---- Right-click menu and tooltip alignment ------------------------------------------------
    // The theme draws each menu's or tooltip's wallpaper as a screen-sized copy shifted back by its
    // position (--bd-menu-x/y) and scale (--bd-menu-sx/sy, e.g. during open animations). Discord
    // places and animates them with transforms, which plain CSS can't line up with, so measure them here.

    startMenuAlign() {
        this.frame = 0;
        this.layers = new Set(document.querySelectorAll(LAYER_SELECTOR));
        // Measure straight away (before the browser paints a newly opened menu), then keep tracking.
        // Menus and tooltips only appear inside those layers, so changes anywhere else in the app
        // (chat, member list, ...) are ignored instead of searching the page on every update.
        this.observer = new MutationObserver(records => {
            let relevant = false;
            for (const record of records) {
                const layer = record.target.closest?.(LAYER_SELECTOR);
                if (layer) {
                    this.layers.add(layer);
                    relevant = true;
                }
                // A new floating layer can be added to a portal target that isn't itself a layer
                for (const node of record.addedNodes) {
                    if (node.matches?.(LAYER_SELECTOR)) {
                        this.layers.add(node);
                        relevant = true;
                    }
                }
            }
            if (!relevant) return;
            this.updateMenus();
            this.scheduleMenus();
        });
        this.observer.observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ["style"]});
        this.scheduleMenus();
    }

    stopMenuAlign() {
        cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.observer?.disconnect();
        for (const menu of document.querySelectorAll(MENU_SELECTOR)) {
            for (const name of MENU_VARS) menu.style.removeProperty(name);
        }
    }

    // Menus and tooltips can keep moving after they appear without any DOM change to trigger an
    // update, so measure every frame while one is open.
    scheduleMenus() {
        if (this.frame) return;
        const tick = () => {
            this.frame = 0;
            if (this.updateMenus()) this.frame = requestAnimationFrame(tick);
        };
        this.frame = requestAnimationFrame(tick);
    }

    updateMenus() {
        // A Set, since a floating layer and the portal it's in can both be tracked
        const menus = new Set();
        for (const layer of this.layers) {
            if (!layer.isConnected) {
                this.layers.delete(layer);
                continue;
            }
            for (const menu of layer.querySelectorAll(MENU_SELECTOR)) menus.add(menu);
        }
        for (const menu of menus) {
            const rect = menu.getBoundingClientRect();
            // Rendered size vs layout size = current scale from any transform
            const sx = rect.width > 0 && menu.offsetWidth > 0 ? rect.width / menu.offsetWidth : 1;
            const sy = rect.height > 0 && menu.offsetHeight > 0 ? rect.height / menu.offsetHeight : 1;
            const values = {
                "--bd-menu-x": `${rect.left}px`,
                "--bd-menu-y": `${rect.top}px`,
                "--bd-menu-sx": `${+sx.toFixed(5)}`,
                "--bd-menu-sy": `${+sy.toFixed(5)}`
            };
            // Only write on change, otherwise our own style mutation would retrigger the observer forever.
            for (const [name, value] of Object.entries(values)) {
                if (menu.style.getPropertyValue(name) !== value) menu.style.setProperty(name, value);
            }
        }
        return menus.size > 0;
    }
};
