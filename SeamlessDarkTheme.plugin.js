/**
 * @name Seamless Dark Theme
 * @author Someone
 * @version 1.4.1
 * @description Companion to the Seamless Dark Theme. Keeps right-click menu and tooltip backgrounds lined up with your wallpaper and with whatever they cover (hover highlights and other tints), shows link addresses in a matching tooltip instead of the system one, and lets you choose the text colours (click the cog).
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
// Pop-ups whose wallpaper the theme fixes to the screen, so they only need what's under them: the
// reaction pop-up (hovering a reaction), colour pickers, and the wrapper around dropdown lists.
const LAYERED_SELECTOR = [
    '[class^="reactionTooltip_"]',
    '[class^="customColorPicker_"]',
    '[class^="layer_"]:has(> [class^="popout_"][role="listbox"])'
].join(", ");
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
// Background under pop-ups (see scanUnder)
const UNDER_VAR = "--as-under";
const UNDER_MARGIN = 32;        // px scanned around a pop-up, enough for the edge of a blurred copy
const UNDER_INTERVAL = 100;     // ms between rescans while things under a pop-up keep changing
const UNDER_MAX_SHAPES = 300;
const UNDER_SKIP = new Set(["SCRIPT", "STYLE", "LINK", "META", "svg", "IMG", "VIDEO", "CANVAS", "IFRAME", "INPUT", "TEXTAREA", "SELECT", "BR", "HR", "PICTURE", "OBJECT", "EMBED"]);
const COLOR_RE = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)/;

const parseColor = value => {
    const m = COLOR_RE.exec(value);
    if (!m) return null;
    const a = m[4] === undefined ? 1 : m[5] ? +m[4] / 100 : +m[4];
    return {r: +m[1], g: +m[2], b: +m[3], a};
};
// Splits a computed list such as background-image at its top-level commas
const splitList = value => {
    const out = [];
    let depth = 0, start = 0;
    for (let i = 0; i < value.length; i++) {
        const c = value[i];
        if (c === "(") depth++;
        else if (c === ")") depth--;
        else if (c === "," && !depth) {
            out.push(value.slice(start, i).trim());
            start = i + 1;
        }
    }
    out.push(value.slice(start).trim());
    return out;
};
// A gradient that's one colour throughout (how tints are often drawn), as that colour
const uniformGradient = layer => {
    if (!/^(repeating-)?(linear|radial|conic)-gradient\(/.test(layer) || /(lab|lch|hsl|hwb|color|color-mix)\(/.test(layer)) return null;
    const colors = layer.match(/rgba?\([^)]*\)/g);
    return colors && colors.every(c => c === colors[0]) ? parseColor(colors[0]) : null;
};
// Corner radii in px, [x, y] per corner from top left clockwise, shrunk like CSS does when they don't fit
const cornerRadii = (style, w, h) => {
    const corners = ["TopLeft", "TopRight", "BottomRight", "BottomLeft"].map(name => {
        const parts = style[`border${name}Radius`].split(" ");
        const size = (part, length) => part.endsWith("%") ? parseFloat(part) / 100 * length : parseFloat(part) || 0;
        return [size(parts[0], w), size(parts[1] ?? parts[0], h)];
    });
    const fit = (length, sum) => sum > 0 ? length / sum : Infinity;
    const f = Math.min(1, fit(w, corners[0][0] + corners[1][0]), fit(w, corners[3][0] + corners[2][0]), fit(h, corners[0][1] + corners[3][1]), fit(h, corners[1][1] + corners[2][1]));
    return corners.map(([x, y]) => [x * f, y * f]);
};
const num = v => Math.round(v * 100) / 100;
const svgShape = (q, radii, attrs) => {
    if (!radii || radii.every(([x, y]) => x < 0.5 || y < 0.5)) {
        return `<rect x="${num(q.l)}" y="${num(q.t)}" width="${num(q.r - q.l)}" height="${num(q.b - q.t)}" ${attrs}/>`;
    }
    const [tl, tr, br, bl] = radii;
    const d = `M${num(q.l + tl[0])} ${num(q.t)}H${num(q.r - tr[0])}A${num(tr[0])} ${num(tr[1])} 0 0 1 ${num(q.r)} ${num(q.t + tr[1])}`
        + `V${num(q.b - br[1])}A${num(br[0])} ${num(br[1])} 0 0 1 ${num(q.r - br[0])} ${num(q.b)}`
        + `H${num(q.l + bl[0])}A${num(bl[0])} ${num(bl[1])} 0 0 1 ${num(q.l)} ${num(q.b - bl[1])}`
        + `V${num(q.t + tl[1])}A${num(tl[0])} ${num(tl[1])} 0 0 1 ${num(q.l + tl[0])} ${num(q.t)}Z`;
    return `<path d="${d}" ${attrs}/>`;
};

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
        this.applyUnder(tooltip, rect, new Set());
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
        this.under = new WeakMap();
        this.underDirty = false;
        this.underTime = 0;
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
        this.watchUnder(false);
        for (const menu of document.querySelectorAll(MENU_SELECTOR)) {
            for (const name of [...MENU_VARS, UNDER_VAR]) menu.style.removeProperty(name);
        }
        for (const popup of document.querySelectorAll(LAYERED_SELECTOR)) popup.style.removeProperty(UNDER_VAR);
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
        // Sets, since a floating layer and the portal it's in can both be tracked
        const menus = new Set();
        const layered = new Set();
        for (const layer of this.layers) {
            if (!layer.isConnected) {
                this.layers.delete(layer);
                continue;
            }
            for (const menu of layer.querySelectorAll(MENU_SELECTOR)) menus.add(menu);
            for (const popup of layer.querySelectorAll(LAYERED_SELECTOR)) layered.add(popup);
        }
        const popups = new Set([...menus, ...layered]);
        const now = performance.now();
        const rescan = this.underDirty && now - this.underTime >= UNDER_INTERVAL;
        if (rescan) {
            this.underDirty = false;
            this.underTime = now;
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
            // Rescan what's under it when it opens, moves past the scanned area, or something changed
            const scanned = this.under.get(menu);
            const moved = !scanned || rect.left < scanned.l || rect.top < scanned.t || rect.right > scanned.r || rect.bottom > scanned.b;
            if ((moved || rescan) && rect.width > 0 && rect.height > 0) this.applyUnder(menu, rect, popups);
        }
        for (const popup of layered) {
            const rect = popup.getBoundingClientRect();
            const scanned = this.under.get(popup);
            const moved = !scanned || rect.left < scanned.l || rect.top < scanned.t || rect.right > scanned.r || rect.bottom > scanned.b;
            if ((moved || rescan) && rect.width > 0 && rect.height > 0) this.applyUnder(popup, rect, popups);
        }
        this.watchUnder(popups.size > 0);
        return popups.size > 0;
    }

    // ---- Background under pop-ups --------------------------------------------------------------
    // A pop-up's wallpaper copy otherwise gets one even tint, so it doesn't match where it covers a
    // hover highlight, the chat bar, an embed and so on. Find the translucent backgrounds under it and
    // the wallpaper copies that hide what's beneath them (e.g. Server Settings), and paint the same tints,
    // in the same shapes and order, into an SVG the theme draws over the pop-up's wallpaper (--as-under).

    applyUnder(target, rect, popups) {
        let value = null;
        try {
            value = this.scanUnder(target, rect, popups);
        }
        catch (error) {
            console.error(`[${PLUGIN}] Couldn't read the background under a pop-up`, error);
        }
        if (value === null) target.style.removeProperty(UNDER_VAR);
        else if (target.style.getPropertyValue(UNDER_VAR) !== value) target.style.setProperty(UNDER_VAR, value);
        // Small moves (e.g. an open animation) stay inside the scanned margin and need no rescan
        const slack = UNDER_MARGIN / 2;
        this.under?.set(target, {l: rect.left - slack, t: rect.top - slack, r: rect.right + slack, b: rect.bottom + slack});
    }

    // While a pop-up is open, note changes that can alter what's under it: hover (which the theme
    // tints), class changes such as a message being selected, and scrolling.
    watchUnder(on) {
        if (on === Boolean(this.underObserver)) return;
        if (on) {
            const inPopup = node => {
                const el = node?.nodeType === 1 ? node : node?.parentElement;
                return Boolean(el?.closest(`${MENU_SELECTOR}, ${LAYERED_SELECTOR}, .as-link-tooltip`));
            };
            this.underObserver = new MutationObserver(records => {
                if (records.some(record => !inPopup(record.target))) this.underDirty = true;
            });
            this.underObserver.observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ["class"]});
            this.onUnderChange = event => {
                if (!inPopup(event.target)) this.underDirty = true;
            };
            for (const type of ["mouseover", "mouseout", "scroll"]) document.addEventListener(type, this.onUnderChange, {capture: true, passive: true});
            window.addEventListener("resize", this.onUnderChange);
        }
        else {
            this.underObserver.disconnect();
            this.underObserver = null;
            for (const type of ["mouseover", "mouseout", "scroll"]) document.removeEventListener(type, this.onUnderChange, {capture: true});
            window.removeEventListener("resize", this.onUnderChange);
        }
    }

    // Walks the page in paint order (roughly: document order, with ::before/::after where they paint),
    // looking only at what overlaps the pop-up, and stops at the pop-up itself. Returns the SVG as a CSS
    // url(), or "none" when nothing under it is tinted.
    scanUnder(target, rect, popups) {
        const W = innerWidth, H = innerHeight;
        const viewport = {l: 0, t: 0, r: W, b: H};
        const region = {l: rect.left - UNDER_MARGIN, t: rect.top - UNDER_MARGIN, r: rect.right + UNDER_MARGIN, b: rect.bottom + UNDER_MARGIN};
        const clipTo = (a, b) => ({l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b)});
        const overlaps = q => q.l < region.r && q.r > region.l && q.t < region.b && q.b > region.t;
        let body = "", defs = "", masks = 0, shapes = 0, stopped = false;

        // One element's (or pseudo-element's) backgrounds: its colour, then its image layers bottom up
        const paint = (style, boxes, clip, opacity) => {
            const parts = [];
            const color = parseColor(style.backgroundColor);
            // Translucent colours are tints; solid ones are buttons, badges and the like, left out
            if (color && color.a > 0 && color.a < 0.9) parts.push(color);
            if (style.backgroundImage !== "none") {
                const layers = splitList(style.backgroundImage);
                const attachments = splitList(style.backgroundAttachment);
                for (let i = layers.length - 1; i >= 0; i--) {
                    if (layers[i].startsWith("url(")) {
                        // Wallpaper copies are all fixed to the screen; one hides everything under it
                        if ((attachments[i % attachments.length] === "fixed" || style.position === "fixed") && opacity > 0.99) parts.push("reset");
                    }
                    else {
                        const tint = uniformGradient(layers[i]);
                        if (tint && tint.a > 0 && tint.a < 0.9) parts.push(tint);
                    }
                }
            }
            if (!parts.length) return;
            for (const box of boxes) {
                const q = clipTo(box, clip);
                if (q.r - q.l < 2 || q.b - q.t < 2 || !overlaps(q)) continue;
                // Rounded corners, unless an edge was cut off by a scroller
                const whole = box.round && q.l === box.l && q.t === box.t && q.r === box.r && q.b === box.b;
                const radii = whole ? cornerRadii(style, q.r - q.l, q.b - q.t) : null;
                for (const part of parts) {
                    if (part === "reset") {
                        if (q.l <= region.l && q.t <= region.t && q.r >= region.r && q.b >= region.b) body = "";
                        else if (body) {
                            const id = `as-m${masks++}`;
                            defs += `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/>${svgShape(q, radii, 'fill="#000"')}</mask>`;
                            body = `<g mask="url(#${id})">${body}</g>`;
                        }
                    }
                    else if (shapes < UNDER_MAX_SHAPES) {
                        body += svgShape(q, radii, `fill="rgb(${part.r},${part.g},${part.b})" fill-opacity="${+(part.a * opacity).toFixed(4)}"`);
                        shapes++;
                    }
                }
            }
        };

        const walk = (el, clip, opacity) => {
            if (el === target) {
                stopped = true;
                return;
            }
            if (UNDER_SKIP.has(el.tagName)) return;
            // Other pop-ups are left out entirely, so overlapping ones (e.g. a submenu) show the same thing
            const otherPopup = popups.has(el);
            if (otherPopup && !el.contains(target)) return;
            const box = el.getBoundingClientRect();
            const sized = box.width > 0 && box.height > 0;
            const q = {l: box.left, t: box.top, r: box.right, b: box.bottom, round: true};
            if (sized && !overlaps(clipTo(q, clip)) && !el.contains(target)) return;
            const style = getComputedStyle(el);
            if (style.display === "none") return;
            const own = parseFloat(style.opacity);
            const op = opacity * (Number.isNaN(own) ? 1 : own);
            if (op < 0.01) return;

            const pseudo = which => {
                if (!sized || otherPopup) return null;
                const s = getComputedStyle(el, which);
                const generated = s.content !== "none" && s.content !== "normal" && s.display !== "none" && s.visibility === "visible";
                // Only background layers (positioned over the element), not inline icons or text
                return generated && (s.position === "absolute" || s.position === "fixed") ? s : null;
            };
            const before = pseudo("::before");
            const after = pseudo("::after");
            const paintPseudo = s => {
                const fixed = s.position === "fixed";
                paint(s, [fixed ? {...viewport, round: true} : q], fixed ? viewport : clip, op * (parseFloat(s.opacity) || 0));
            };
            const negative = s => s && parseInt(s.zIndex, 10) < 0;
            // Negative z-index pseudo-elements paint below the element's own background unless the
            // element starts its own stacking context
            const stacking = (style.zIndex !== "auto" && style.position !== "static") || own < 1 || style.transform !== "none" || style.isolation === "isolate" || style.filter !== "none";
            const early = [before, after].filter(negative);
            if (!stacking) early.forEach(paintPseudo);
            if (sized && !otherPopup && style.visibility === "visible") {
                const boxes = style.display === "inline" ? [...el.getClientRects()].map(r => ({l: r.left, t: r.top, r: r.right, b: r.bottom})) : [q];
                paint(style, boxes, clip, op);
            }
            if (stacking) early.forEach(paintPseudo);
            if (before && !negative(before)) paintPseudo(before);

            let childClip = style.position === "fixed" ? viewport : clip;
            if (sized && (style.overflowX !== "visible" || style.overflowY !== "visible")) childClip = clipTo(q, childClip);
            for (const child of el.children) {
                walk(child, childClip, op);
                if (stopped) return;
            }
            if (after && !negative(after)) paintPseudo(after);
        };
        walk(document.body, viewport, 1);

        if (!body) return "none";
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs>${defs}</defs>${body}</svg>`;
        return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    }
};
