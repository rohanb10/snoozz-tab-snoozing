# snoozz

<p align="center">
  <img src="https://i.imgur.com/h6piEH8.png" alt="Snoozz logo"/>
</p>

<div align="center">
	<a target="_blank" href="https://addons.mozilla.org/en-US/firefox/addon/snoozz/">
		<img src="https://img.shields.io/amo/v/snoozz?color=orange&logo=firefox-browser&label=firefox%20add-on" alt="Mozilla Add-on">
		</a>
	<a target="_blank" href="https://chrome.google.com/webstore/detail/snoozz-snooze-tabs-window/lklendgldejcnkkaldoggoapclkepgfb">
		<img src="https://img.shields.io/chrome-web-store/v/lklendgldejcnkkaldoggoapclkepgfb?logo=google-chrome&color=yellow&logoColor=white" alt="Chrome Web Store">
	</a>
	<a href="https://github.com/rohanb10/snoozz-tab-snoozing/releases/latest/">
		<img alt="GitHub Latest Release" src="https://img.shields.io/github/v/release/rohanb10/snoozz-tab-snoozing?label=latest%20release">
	</a>
</div>
<div align="center">
	<img alt="GitHub Release Date" src="https://img.shields.io/github/release-date/rohanb10/snoozz-tab-snoozing?color=red">
	<img alt="GitHub commits since latest release" src="https://img.shields.io/github/commits-since/rohanb10/snoozz-tab-snoozing/latest?color=9cf">
	<a href="https://github.com/rohanb10/snoozz-tab-snoozing/blob/master/LICENSE">
		<img src="https://img.shields.io/github/license/rohanb10/snoozz-tab-snoozing?color=lightgrey" alt="License">
	</a>
</div>


-------------

> **Note:** This is a fork of [rohanb10/snoozz-tab-snoozing](https://github.com/rohanb10/snoozz-tab-snoozing) updated to Manifest V3. The original project appears to be abandoned and the snoozz.me website is no longer available. Broken website links have been removed.

A Web Extension to *snoozz* tabs and windows now and have them reopen automatically later.

Features:
- Snooze individual tabs, selected tabs, or full windows in just two clicks
- Configure keyboard shortcuts and context menu options to snooze tabs even quicker
- Fully customize preset snooze options from Settings:
  - Set what counts as morning and evening
  - Set each preset to use morning, evening, current time, or a custom time
  - Change the "In One Hour" preset to any minute interval
  - Reorder preset options in the popup
- View your currently sleeping and already awoken tabs in the nap room
- Edit Sleeping Tabs to wake up at a different time, Snooze woken up tabs again
- Works completely offline - None of your data is transmitted anywhere, and the extension is entirely self contained
- Click analytics is disabled in this fork

I initially built this for myself. Had too many tabs open at the end of the day, and didnt want to look at them until work started the next day.

Available on [Chrome](https://chrome.google.com/webstore/detail/snoozz-snooze-tabs-window/lklendgldejcnkkaldoggoapclkepgfb), [Firefox](https://addons.mozilla.org/en-US/firefox/addon/snoozz/), [Edge](https://microsoftedge.microsoft.com/addons/detail/ifofnjpbldmdcbkaalbdgaopphhlopok) and as a custom build for [Safari](https://github.com/rohanb10/snoozz-tab-snoozing/blob/master/docs/safari.md).

[Latest Release](https://github.com/rohanb10/snoozz-tab-snoozing/releases/latest/) | [Privacy](docs/PRIVACY.md) | [Changelog](docs/changelog.md)

## Local Install

### Firefox (temporary install for development)
1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on**.
3. Select `/Users/gopi/www/forks/snoozz-tab-snoozing/manifest.json`.

### Firefox (persistent signed build)
1. Package and sign the extension through AMO (`about:addons` / addons.mozilla.org workflow).
2. Install the signed `.xpi`.

### Chrome / Chromium
- This repository is Manifest V3.
- In Chromium browsers, use **Load unpacked** and select this project folder.
- For Firefox production installs, use a signed `.xpi` build.


## Colours

Orange: `#F3B845` | Pink: `#DF4E76`

## License

Snoozz is licensed under the [GNU GPLv3](https://github.com/rohanb10/snoozz-tab-snoozing/blob/master/LICENSE) license.

Built by [rohan](https://rohan.xyz) in 2020/21

[🍺 Buy me a beer](https://www.buymeacoffee.com/rohanb10)
