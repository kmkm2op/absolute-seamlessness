# Seamless Dark Theme

A [BetterDiscord](https://betterdiscord.app) theme that puts your wallpaper behind all of Discord. Right-click menus, popups, profiles and the "Find or start a conversation" window draw the same wallpaper behind them, lined up with the rest of the window, so they blend in instead of sitting in boxes.

Built on [BasicBackground](https://github.com/mwittrien/BetterDiscordAddons/tree/master/Themes/BasicBackground) by DevilBro.

## What you need

| | What it does | Where to get it |
|---|---|---|
| **Seamless Dark Theme** theme | The look itself | [`SeamlessDarkTheme.theme.css`](https://raw.githubusercontent.com/kmkm2op/absolute-seamlessness/main/SeamlessDarkTheme.theme.css) |
| **Seamless Dark Theme** plugin | Lines up the wallpaper inside right-click menus and tooltips, including any highlight or tint they cover, shows link addresses in a matching tooltip, and adds text colour settings | [`SeamlessDarkTheme.plugin.js`](https://raw.githubusercontent.com/kmkm2op/absolute-seamlessness/main/SeamlessDarkTheme.plugin.js) |
| **BackgroundManager** plugin (by Naru-kami) | Lets you pick your own wallpaper image | [BackgroundManager-plugin](https://github.com/Naru-kami/BackgroundManager-plugin) |

## Install

1. Install [BetterDiscord](https://betterdiscord.app) if you haven't already.
2. Save the theme file: open the link in the table above, right-click the page and choose **Save Page As**. Make sure the filename still ends in `.theme.css`.
3. In Discord, open **User Settings → Themes → Open Themes Folder**, put the file there, and switch **Seamless Dark Theme** on.
4. Save the plugin file the same way. Open **User Settings → Plugins → Open Plugins Folder**, put it there, and switch **Seamless Dark Theme** on.
5. Install BackgroundManager the same way (from its own page), switch it on, and choose your wallpaper in its settings.

Without BackgroundManager, the theme shows BasicBackground's default wallpaper.

## Changing the text colours

Open **User Settings → Plugins** and click the cog on **Seamless Dark Theme**. Each colour has a name and a short note explaining what it changes:

| Setting | What it colours |
|---|---|
| Headings & selected items | Usernames, channel and server titles, the channel you're in, anything you hover over (and a faint version for hover highlights) |
| Message text | The text of messages and most body text, plus most icons |
| Buttons & secondary text | Button and tab labels, descriptions |
| Channel names | Channels in the channel list other than the one you're in |
| Faded text | Timestamps, hints, placeholders, muted channels |
| Darkest details | Rarely used, very low-emphasis text and underlines |

Pick a colour with the colour picker or one of the quick picks. The square on the left of each picker restores the theme's colour, and **Reset** restores all of them.

## Other settings

Everything else (transparency, blur, accent colour, font) is set in the `:root { ... }` block of the theme file. Open it from **Themes → Edit** in BetterDiscord. Each line has a comment showing its default.

## Updates

The theme file loads its rules from this repository (`SeamlessDarkTheme.css`, served through GitHub Pages). When Discord changes something and the theme needs a fix, the fix reaches you without reinstalling. You may need to restart Discord or wait a few minutes. Plugin updates do need a new download.

If you'd rather not load anything from GitHub, run `./make-standalone.sh` and install `dist/SeamlessDarkTheme.theme.css` instead. That version won't receive updates automatically.

## Upgrading from Absolute Seamlessness

This theme used to be called Absolute Seamlessness. To switch to the new name, install the two files above, switch both on, and delete `AbsoluteSeamlessness.theme.css` and `AbsoluteSeamlessness.plugin.js` from your themes and plugins folders. The new plugin turns the old plugin and theme off for you and keeps your text colours. If you keep the old theme file, it still receives fixes.

## Known limits

- The theme targets Discord's internal class names, which change when Discord updates. Until a fix is published, some parts may briefly lose the effect.
- Profiles with a custom Nitro theme keep their own colours.

## Credits and licence

- **BasicBackground** by DevilBro (Mirco Wittrien), Copyright (C) 2016-2025 Mirco Wittrien, GPL-2.0. This theme loads BasicBackground's stylesheet and is a modified version of its theme file.
- **BackgroundManager** by Naru-kami (MIT). It isn't included here, just linked.
- **Seamless Dark Theme** (formerly Absolute Seamlessness), Copyright (C) 2026 Someone.

Licensed under the GNU General Public License v2.0; see [LICENSE](LICENSE).
