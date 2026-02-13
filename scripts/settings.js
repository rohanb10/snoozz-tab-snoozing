const TIME_OPTION_LABELS = {
	'startup': 'On Next Startup',
	'in-an-hour': 'In One Hour',
	'today-morning': 'This Morning',
	'today-evening': 'This Evening',
	'tom-morning': 'Tomorrow Morning',
	'tom-evening': 'Tomorrow Evening',
	'weekend': 'Weekend',
	'monday': 'Next Monday',
	'week': 'Next Week',
	'month': 'Next Month',
};
const CUSTOM_PRESET_PREFIX_LOCAL = 'custom-';
const RELATIVE_PRESET_UNIT_OPTIONS = [
	{value: 'minute', label: 'Minutes'},
	{value: 'hour', label: 'Hours'},
	{value: 'day', label: 'Days'},
	{value: 'week', label: 'Weeks'},
	{value: 'month', label: 'Months'},
	{value: 'year', label: 'Years'},
];
const PRESET_ICON_OPTIONS_LOCAL = (typeof PRESET_ICON_OPTIONS !== 'undefined' && PRESET_ICON_OPTIONS.length) ? PRESET_ICON_OPTIONS : [
	{value: 'custom', label: 'Custom'},
];
var SAVE_TOAST_TIMEOUT;
var SETTINGS_WRITE_VERSION = 0;

function beginSettingsWrite() {
	SETTINGS_WRITE_VERSION += 1;
	return SETTINGS_WRITE_VERSION;
}

function isCurrentSettingsWrite(version) {
	return version === SETTINGS_WRITE_VERSION;
}

function showSaveToast(message = 'Settings saved') {
	var toast = document.querySelector('body > .save-success');
	if (!toast) return;
	toast.innerText = message;
	toast.classList.add('toast');
	clearTimeout(SAVE_TOAST_TIMEOUT);
	SAVE_TOAST_TIMEOUT = setTimeout(_ => toast.classList.remove('toast'), 1600);
}

function createCustomPresetId(existing = []) {
	var id;
	do { id = `${CUSTOM_PRESET_PREFIX_LOCAL}${Math.random().toString(36).slice(2, 8)}`; }
	while (existing.includes(id));
	return id;
}

function getCurrentIconTheme() {
	var el = document.getElementById('icons');
	return el && el.value ? el.value : 'human';
}

function normalizePresetIconKey(icon) {
	if (typeof getPresetIconKey === 'function') return getPresetIconKey(icon);
	return icon || 'custom';
}

function setPresetIconPreview(preview, iconKey) {
	if (!preview) return;
	var key = normalizePresetIconKey(iconKey);
	preview.setAttribute('data-icon-key', key);
	preview.onerror = _ => {
		preview.onerror = null;
		preview.src = `../icons/${getCurrentIconTheme()}/custom.png`;
	};
	preview.src = `../icons/${getCurrentIconTheme()}/${key}.png`;
}

function refreshPresetIconPreviews() {
	document.querySelectorAll('#time-options-list img.preset-icon-preview').forEach(img => setPresetIconPreview(img, img.getAttribute('data-icon-key') || 'custom'));
}

async function initialize() {
	document.querySelector('.nap-room').addEventListener('keyup', e => {if (e.which === 13) openExtensionTab('/html/nap-room.html')})
	document.querySelector('.nap-room').addEventListener('click', _ => openExtensionTab('/html/nap-room.html'));
	showIconOnScroll();
	fillAbout()

	var highlightTarget = '';
	if (window.location.hash) highlightTarget = window.location.hash.slice(1);
	if (!highlightTarget && typeof getUrlParam === 'function') highlightTarget = getUrlParam('highlight') || '';
	if (highlightTarget && document.getElementById(highlightTarget)) highlightSetting(highlightTarget);
	if (window.location.hash || (window.location.search && window.location.search.length > 0)) {
		window.location.hash = '';
		window.history.replaceState(null, null, window.location.pathname);
	}
	var options = await getOptions();
	options = upgradeSettings(options);
	if (options.icons) document.querySelector('.nap-room img').src = `../icons/${options.icons}/nap-room.png`;
	await fetchHourFormat();

	try {updateFormValues(options)} catch(e) {}
	
	addListeners();

	// calculateStorage();
	// chrome.storage.onChanged.addListener(calculateStorage);
	

	if (getBrowser() === 'safari') chrome.runtime.sendMessage({wakeUp: true});
}
function highlightSetting(name, condition) {
	var el = document.getElementById(name).closest('.input-container');
	if (condition !== undefined) return el.classList.toggle('highlight', condition)
	el.classList.add('highlight');
	setTimeout(_ =>el.scrollIntoView({behavior: 'smooth', block: 'center'}), 1000);
	document.getElementById(name).addEventListener('click', _ => el.classList.remove('highlight'), {once: true})
}

async function calculateStorage() {
	var available = ((chrome.storage.local.QUOTA_BYTES || 5242880) / 1000).toFixed(1);
	var used = (await getStorageSize() / 1000).toFixed(1);
	var sizeAndSuffix = num => num < 1000 ? num + 'KB' : (num/1000).toFixed(2) + 'MB'
	document.querySelector('.storage-used').style.clipPath = `inset(0 ${99 - (used * 100 / available)}% 0 0)`;
	document.querySelector('.storage-text').innerText = `${sizeAndSuffix(used)} of ${sizeAndSuffix(available)} used.`
	document.querySelector('.storage-low').classList.toggle('hidden', used / available < .75 || used / available >= 1);
	document.querySelector('.storage-full').classList.toggle('hidden', used / available < 1);
	highlightSetting('storage', used / available >= 1)
}

function updateFormValues(storage) {
	storage = upgradeSettings(storage || {});
	['morning', 'evening'].forEach(o => {
		if (typeof storage[o] === 'number' || (typeof storage[o] === 'object' && storage[o].length !== 2)) storage[o] = [storage[o], 0];
		document.getElementById(`${o}_h`).value = storage[o][0];
		document.getElementById(`${o}_m`).value = storage[o][1];
	});
	['history', 'icons', 'theme', 'notifications', 'badge', 'warnWindowSnooze', 'autoClosePopup', 'closeDelay', 'hourFormat', 'weekStart'].forEach(o => {
		if (storage[o] !== undefined && document.querySelector(`#${o} option[value="${storage[o]}"]`)) {
			document.getElementById(o).value = storage[o].toString()
			document.getElementById(o).setAttribute('data-orig-value', storage[o]);
		}
	});
	document.querySelectorAll('#contextMenu input').forEach(i => i.checked = false);
	if (storage.contextMenu && storage.contextMenu.length) storage.contextMenu.forEach(o => {
		var cb = document.getElementById(o);
		if (cb) cb.checked = true;
	});
	renderTimeOptions(storage);
	refreshPresetIconPreviews();
	resizeDropdowns();
}

function addListeners() {
	document.querySelectorAll('select').forEach(s => s.addEventListener('change', save));
	document.addEventListener('change', e => {
		if (!e.target || !e.target.tagName) return;
		if (e.target.closest && e.target.closest('#time-options-list')) save(e);
	});
	document.addEventListener('click', e => {
		if (e.target && e.target.closest && e.target.closest('.preset-icon-dropdown')) return;
		document.querySelectorAll('.preset-icon-dropdown.open').forEach(d => d.classList.remove('open'));
	});
	document.querySelectorAll('#contextMenu input').forEach(c => c.addEventListener('change', save))

	document.querySelector('#shortcut .btn').addEventListener('click', toggleShortcuts);
	document.querySelector('#shortcut .btn').onkeyup = e => {if (e.which === 13) toggleShortcuts()}

	document.querySelector('#right-click .btn').addEventListener('click', toggleRightClickOptions);
	document.querySelector('#right-click .btn').onkeyup = e => {if (e.which === 13) toggleRightClickOptions()}

	document.addEventListener('visibilitychange', updateKeyBindings);

	document.querySelectorAll('a[data-highlight="history"]').forEach(a => a.addEventListener('click', e => highlightSetting('history')))

	document.getElementById('import').addEventListener('click', _ => document.getElementById('import_hidden').click());
	document.getElementById('import').onkeyup = e => {if (e.which === 13) document.getElementById('import_hidden').click()}
	document.getElementById('import_hidden').addEventListener('change', importTabs);

	document.getElementById('export').addEventListener('click', exportTabs);
	document.getElementById('export').onkeyup = e => {if (e.which === 13) exportTabs()}
	document.getElementById('import-settings').addEventListener('click', _ => document.getElementById('import_settings_hidden').click());
	document.getElementById('import-settings').onkeyup = e => {if (e.which === 13) document.getElementById('import_settings_hidden').click()}
	document.getElementById('import_settings_hidden').addEventListener('change', importSettings);
	document.getElementById('export-settings').addEventListener('click', exportSettings);
	document.getElementById('export-settings').onkeyup = e => {if (e.which === 13) exportSettings()}

	document.getElementById('reset').addEventListener('click', resetSettings);
	document.getElementById('reset').onkeyup = e => {if (e.which === 13) resetSettings()}
	var addPresetBtn = document.getElementById('add-preset');
	var resetPresetsBtn = document.getElementById('reset-presets');
	if (addPresetBtn) {
		addPresetBtn.addEventListener('click', addCustomPreset);
		addPresetBtn.onkeyup = e => {if (e.which === 13) addCustomPreset()}
	}
	if (resetPresetsBtn) {
		resetPresetsBtn.addEventListener('click', resetPresetSettings);
		resetPresetsBtn.onkeyup = e => {if (e.which === 13) resetPresetSettings()}
	}
	var iconThemeSelect = document.getElementById('icons');
	if (iconThemeSelect) iconThemeSelect.addEventListener('change', refreshPresetIconPreviews);

	document.querySelector('code').addEventListener('click', _ => {
		clipboard('about:addons')
		document.querySelector('body > .copied').classList.add('toast');
		setTimeout(_ => document.querySelector('body > .copied').classList.remove('toast'), 4000)
	});
}

function renderTimeOptions(storage) {
	var list = document.getElementById('time-options-list');
	if (!list) return;
	storage = upgradeSettings(storage || {});
	var order = normalizeChoiceOrder(storage.choiceOrder, false);
	var choiceSettings = storage.choiceSettings || {};
	list.innerText = '';

	var createHourSelect = (value) => {
		var select = Object.assign(document.createElement('select'), {className: 'custom-hour'});
		for (var i = 0; i < 24; i++) {
			var t = dayjs().startOf('d').hour(i);
			var option = Object.assign(document.createElement('option'), {
				value: i.toString(),
				innerText: t.format(HOUR_FORMAT === 24 ? 'HH' : 'h A'),
				selected: i === value
			});
			select.append(option);
		}
		return select;
	}

	var createMinuteSelect = (value) => {
		var select = Object.assign(document.createElement('select'), {className: 'custom-minute'});
		for (var i = 0; i < 60; i++) {
			var option = Object.assign(document.createElement('option'), {
				value: i.toString(),
				innerText: i.toString().padStart(2, '0'),
				selected: i === value
			});
			select.append(option);
		}
		return select;
	}

	order.forEach((choice, index) => {
		var row = wrapInDiv({className: 'time-option-row'});
		row.setAttribute('data-choice', choice);
		var controls = wrapInDiv({className: 'time-option-controls'});
		var setting = getChoiceSetting(choiceSettings[choice], choice);
		var isBuiltIn = isBuiltInChoice(choice);
		var isHiddenPreset = isBuiltIn && !!setting.hidden;
		row.classList.toggle('is-hidden-preset', isHiddenPreset);
		row.setAttribute('data-hidden', isHiddenPreset ? '1' : '0');
		var title = wrapInDiv({className: 'time-option-title'});
		if (isBuiltIn) {
			title.innerText = TIME_OPTION_LABELS[choice] || choice;
		} else {
			var titleInput = Object.assign(document.createElement('input'), {type: 'text', className: 'preset-label', value: setting.label});
			titleInput.addEventListener('change', save);
			titleInput.addEventListener('input', save);
			title.append(titleInput);
		}

		if (!isBuiltIn) {
			var presetKind = Object.assign(document.createElement('select'), {className: 'preset-kind'});
			[
				{value: 'relative', label: 'Relative'},
				{value: 'specific', label: 'Specific Time'}
			].forEach(mode => presetKind.append(Object.assign(document.createElement('option'), {
				value: mode.value,
				innerText: mode.label,
				selected: setting.kind === mode.value
			})));

			var relativeAmount = Object.assign(document.createElement('input'), {
				type: 'number',
				min: '1',
				step: '1',
				value: setting.amount,
				className: 'relative-amount'
			});
			var relativeUnit = Object.assign(document.createElement('select'), {className: 'relative-unit'});
			RELATIVE_PRESET_UNIT_OPTIONS.forEach(unit => relativeUnit.append(Object.assign(document.createElement('option'), {
				value: unit.value,
				innerText: unit.label,
				selected: setting.unit === unit.value
			})));
			var relativeControls = wrapInDiv({className: `preset-kind-group preset-relative ${setting.kind === 'relative' ? '' : 'hidden'}`},
				wrapInDiv({innerText: 'In'}),
				relativeAmount,
				wrapInDiv({className: 'select-wrapper'}, relativeUnit)
			);

			var [presetHour, presetMinute] = normalizeTime(setting.specificTime, [15, 0]);
			var presetHourSelect = createHourSelect(presetHour);
			presetHourSelect.classList.add('preset-specific-hour');
			var presetMinuteSelect = createMinuteSelect(presetMinute);
			presetMinuteSelect.classList.add('preset-specific-minute');
			var specificControls = wrapInDiv({className: `preset-kind-group preset-specific ${setting.kind === 'specific' ? '' : 'hidden'}`},
				wrapInDiv({innerText: 'At'}),
				wrapInDiv({className: 'select-wrapper'}, presetHourSelect),
				wrapInDiv({innerText: ':'}),
				wrapInDiv({className: 'select-wrapper'}, presetMinuteSelect)
			);

			presetKind.addEventListener('change', e => {
				relativeControls.classList.toggle('hidden', e.target.value !== 'relative');
				specificControls.classList.toggle('hidden', e.target.value !== 'specific');
				save(e);
			});
			relativeAmount.addEventListener('change', save);
			relativeAmount.addEventListener('input', save);
			relativeUnit.addEventListener('change', save);
			presetHourSelect.addEventListener('change', save);
			presetMinuteSelect.addEventListener('change', save);
			controls.append(
				wrapInDiv({innerText: 'Type'}),
				wrapInDiv({className: 'select-wrapper'}, presetKind),
				relativeControls,
				specificControls
			);
		} else if (choice === 'startup') {
			controls.append(wrapInDiv({innerText: 'Uses browser launch'}));
		} else if (choice === 'in-an-hour') {
			var minutes = Object.assign(document.createElement('input'), {
				type: 'number',
				min: '5',
				step: '5',
				value: setting.minutes,
				className: 'minutes'
			});
			minutes.addEventListener('change', save);
			controls.append(wrapInDiv({innerText: 'After'}), minutes, wrapInDiv({innerText: 'minutes'}));
		} else {
			var anchor = Object.assign(document.createElement('select'), {className: 'choice-anchor'});
			[
				{value: 'morning', label: 'Morning'},
				{value: 'evening', label: 'Evening'},
				{value: 'now', label: 'Current Time'},
				{value: 'custom', label: 'Custom'}
			].forEach(o => anchor.append(Object.assign(document.createElement('option'), {value: o.value, innerText: o.label, selected: setting.anchor === o.value})));
			var [ch, cm] = normalizeTime(setting.customTime, storage.morning || [9, 0]);
			var customTime = wrapInDiv({className: `custom-time ${setting.anchor === 'custom' ? '' : 'hidden'}`},
				wrapInDiv({className: 'select-wrapper'}, createHourSelect(ch)),
				wrapInDiv({innerText: ':'}),
				wrapInDiv({className: 'select-wrapper'}, createMinuteSelect(cm))
			);
			anchor.addEventListener('change', e => {
				customTime.classList.toggle('hidden', e.target.value !== 'custom');
				save(e);
			});
			customTime.querySelectorAll('select').forEach(s => s.addEventListener('change', save));
			controls.append(wrapInDiv({className: 'select-wrapper'}, anchor), customTime);
		}
		var selectedIcon = normalizePresetIconKey(setting.icon || choice);
		var iconValue = Object.assign(document.createElement('input'), {type: 'hidden', className: 'preset-icon-value', value: selectedIcon});
		var iconDropdown = wrapInDiv({className: 'preset-icon-dropdown'});
		var selectedIconPreview = Object.assign(document.createElement('img'), {className: 'preset-icon-preview selected', alt: 'Selected icon'});
		setPresetIconPreview(selectedIconPreview, selectedIcon);
		var iconTrigger = Object.assign(document.createElement('button'), {type: 'button', className: 'preset-icon-trigger'});
		iconTrigger.append(selectedIconPreview, wrapInDiv({className: 'preset-icon-caret', innerText: '▾'}));
		var iconPicker = wrapInDiv({className: 'preset-icon-picker'});
		iconTrigger.addEventListener('click', e => {
			e.stopPropagation();
			document.querySelectorAll('.preset-icon-dropdown.open').forEach(d => {if (d !== iconDropdown) d.classList.remove('open')});
			iconDropdown.classList.toggle('open');
		});
		PRESET_ICON_OPTIONS_LOCAL.forEach(iconOption => {
			var iconBtn = Object.assign(document.createElement('button'), {
				type: 'button',
				className: `preset-icon-option ${iconOption.value === selectedIcon ? 'active' : ''}`,
			});
			iconBtn.setAttribute('data-icon', iconOption.value);
			iconBtn.setAttribute('title', iconOption.label);
			iconBtn.setAttribute('aria-label', iconOption.label);
			var iconImg = Object.assign(document.createElement('img'), {className: 'preset-icon-preview', alt: iconOption.label});
			setPresetIconPreview(iconImg, iconOption.value);
			iconBtn.append(iconImg);
			iconBtn.addEventListener('click', e => {
				iconPicker.querySelectorAll('.preset-icon-option').forEach(btn => btn.classList.remove('active'));
				iconBtn.classList.add('active');
				iconValue.value = iconOption.value;
				setPresetIconPreview(selectedIconPreview, iconOption.value);
				iconDropdown.classList.remove('open');
				save(e);
			});
			iconPicker.append(iconBtn);
		});
		iconDropdown.append(iconTrigger, iconPicker);
		controls.append(iconValue, iconDropdown);

		var moveTop = Object.assign(document.createElement('button'), {type: 'button', className: 'order-btn top', innerText: 'Top', disabled: index === 0});
		var moveUp = Object.assign(document.createElement('button'), {type: 'button', className: 'order-btn up', innerText: 'Up', disabled: index === 0});
		var moveDown = Object.assign(document.createElement('button'), {type: 'button', className: 'order-btn down', innerText: 'Down', disabled: index === order.length - 1});
		var moveBottom = Object.assign(document.createElement('button'), {type: 'button', className: 'order-btn bottom', innerText: 'Bottom', disabled: index === order.length - 1});
		moveTop.addEventListener('click', async _ => {
			if (!row.previousElementSibling) return;
			row.parentNode.prepend(row);
			updateTimeOptionButtons();
			await save();
		});
		moveUp.addEventListener('click', async _ => {
			var prev = row.previousElementSibling;
			if (!prev) return;
			row.parentNode.insertBefore(row, prev);
			updateTimeOptionButtons();
			await save();
		});
		moveDown.addEventListener('click', async _ => {
			var next = row.nextElementSibling;
			if (!next) return;
			row.parentNode.insertBefore(next, row);
			updateTimeOptionButtons();
			await save();
		});
		moveBottom.addEventListener('click', async _ => {
			if (!row.nextElementSibling) return;
			row.parentNode.append(row);
			updateTimeOptionButtons();
			await save();
		});
		var actionBtn;
		if (isBuiltIn) {
			actionBtn = Object.assign(document.createElement('button'), {
				type: 'button',
				className: 'order-btn toggle-hide',
				innerText: isHiddenPreset ? 'Restore' : 'Hide'
			});
			actionBtn.addEventListener('click', async _ => {
				var key = row.getAttribute('data-choice');
				var nextHidden = row.getAttribute('data-hidden') !== '1';
				row.setAttribute('data-hidden', nextHidden ? '1' : '0');
				row.classList.toggle('is-hidden-preset', nextHidden);
				actionBtn.innerText = nextHidden ? 'Restore' : 'Hide';
				var contextOption = key ? document.querySelector(`#contextMenu input#${key}`) : null;
				if (contextOption && nextHidden) contextOption.checked = false;
				syncContextMenuPresetAvailability();
				await save();
			});
		} else {
			actionBtn = Object.assign(document.createElement('button'), {
				type: 'button',
				className: 'order-btn delete',
				innerText: 'Delete'
			});
			actionBtn.addEventListener('click', async _ => {
				row.remove();
				updateTimeOptionButtons();
				syncContextMenuPresetAvailability();
				await save();
			});
		}
		var orderBtns = wrapInDiv({className: 'order-buttons'}, moveTop, moveUp, moveDown, moveBottom, actionBtn);
		row.append(wrapInDiv({className: 'time-option-main'}, title, controls), orderBtns);
		list.append(row);
	});
	refreshPresetIconPreviews();
	updateTimeOptionButtons();
	syncContextMenuPresetAvailability();
}

function updateTimeOptionButtons() {
	var rows = Array.from(document.querySelectorAll('#time-options-list .time-option-row'));
	rows.forEach((row, i) => {
		var top = row.querySelector('.order-btn.top');
		var up = row.querySelector('.order-btn.up');
		var down = row.querySelector('.order-btn.down');
		var bottom = row.querySelector('.order-btn.bottom');
		if (top) top.disabled = i === 0;
		if (up) up.disabled = i === 0;
		if (down) down.disabled = i === rows.length - 1;
		if (bottom) bottom.disabled = i === rows.length - 1;
	});
}

function syncContextMenuPresetAvailability() {
	var hidden = new Set(
		Array.from(document.querySelectorAll('#time-options-list .time-option-row[data-hidden="1"]'))
			.map(r => r.getAttribute('data-choice'))
			.filter(key => key && isBuiltInChoice(key))
	);
	document.querySelectorAll('#contextMenu input').forEach(input => {
		var isDisabled = hidden.has(input.id);
		input.disabled = isDisabled;
		if (isDisabled) input.checked = false;
	});
}

function collectTimeOptionSettings(fallbackChoiceSettings = {}) {
	var rows = Array.from(document.querySelectorAll('#time-options-list .time-option-row'));
	var choiceOrder = rows.map(r => r.getAttribute('data-choice')).filter(Boolean);
	var choiceSettings = {};
	rows.forEach(row => {
		var key = row.getAttribute('data-choice');
		if (!key) return;
		var iconEl = row.querySelector('input.preset-icon-value');
		var hidden = row.getAttribute('data-hidden') === '1';
		if (!isBuiltInChoice(key)) {
			var fallback = normalizeCustomPresetSetting(fallbackChoiceSettings[key]);
			var labelEl = row.querySelector('input.preset-label');
			var amountEl = row.querySelector('input.relative-amount');
			var unitEl = row.querySelector('select.relative-unit');
			var kindEl = row.querySelector('select.preset-kind');
			var specificHourEl = row.querySelector('select.preset-specific-hour');
			var specificMinuteEl = row.querySelector('select.preset-specific-minute');
			var fallbackSpecificTime = normalizeTime(fallback.specificTime, [15, 0]);
			choiceSettings[key] = normalizeCustomPresetSetting({
				kind: kindEl ? kindEl.value : fallback.kind,
				label: labelEl ? labelEl.value : fallback.label,
				amount: parseInt(amountEl ? amountEl.value : fallback.amount),
				unit: unitEl ? unitEl.value : fallback.unit,
				specificTime: [
					parseInt(specificHourEl ? specificHourEl.value : fallbackSpecificTime[0]),
					parseInt(specificMinuteEl ? specificMinuteEl.value : fallbackSpecificTime[1])
				],
				icon: iconEl ? iconEl.value : fallback.icon,
				hidden,
			});
			return;
		}
		if (key === 'startup') {
			choiceSettings[key] = {anchor: 'now', icon: iconEl ? iconEl.value : key, hidden};
			return;
		}
		if (key === 'in-an-hour') {
			var minutesEl = row.querySelector('input.minutes');
			var minutes = parseInt(minutesEl ? minutesEl.value : (fallbackChoiceSettings[key] ? fallbackChoiceSettings[key].minutes : 60));
			choiceSettings[key] = {anchor: 'now', minutes: isNaN(minutes) ? 60 : Math.max(5, minutes), icon: iconEl ? iconEl.value : key, hidden};
			return;
		}
		var anchorEl = row.querySelector('select.choice-anchor');
		var fallbackPreset = getChoiceSetting(fallbackChoiceSettings[key], key);
		var anchor = anchorEl ? anchorEl.value : (fallbackPreset.anchor || 'morning');
		choiceSettings[key] = {anchor, icon: iconEl ? iconEl.value : (fallbackPreset.icon || key), hidden};
		if (anchor === 'custom') {
			var hourEl = row.querySelector('select.custom-hour');
			var minuteEl = row.querySelector('select.custom-minute');
			var fallbackTime = normalizeTime(fallbackPreset.customTime, [9, 0]);
			choiceSettings[key].customTime = [
				parseInt(hourEl ? hourEl.value : fallbackTime[0]),
				parseInt(minuteEl ? minuteEl.value : fallbackTime[1])
			];
		}
	});
	return {choiceOrder, choiceSettings};
}

async function addCustomPreset() {
	try {
		var writeVersion = beginSettingsWrite();
		var stored = await getOptions();
		var existing = upgradeSettings((stored && typeof stored === 'object' && !Array.isArray(stored)) ? stored : {});
		var id = createCustomPresetId(existing.choiceOrder || []);
		existing.choiceOrder = normalizeChoiceOrder((existing.choiceOrder || []).concat(id), false);
		existing.choiceSettings = Object.assign({}, existing.choiceSettings || {}, {
			[id]: normalizeCustomPresetSetting({label: 'New Preset', amount: 2, unit: 'day'})
		});
		if (!isCurrentSettingsWrite(writeVersion)) return;
		await saveOptions(existing);
		if (!isCurrentSettingsWrite(writeVersion)) return;
		renderTimeOptions(existing);
		showSaveToast('Preset added');
	} catch (err) {
		console.error('Unable to add preset', err);
	}
}

async function resetPresetSettings() {
	try {
		var writeVersion = beginSettingsWrite();
		var stored = await getOptions();
		var existing = upgradeSettings((stored && typeof stored === 'object' && !Array.isArray(stored)) ? stored : {});
		existing.choiceOrder = cloneChoiceOrderDefaults();
		existing.choiceSettings = cloneChoiceSettingsDefaults();
		if (!isCurrentSettingsWrite(writeVersion)) return;
		await saveOptions(existing);
		if (!isCurrentSettingsWrite(writeVersion)) return;
		updateFormValues(existing);
		showSaveToast('Presets reset');
	} catch (err) {
		console.error('Unable to reset presets', err);
		alert('Unable to reset presets. Check extension console for details.');
	}
}

async function getOptionsFromForm() {
	var stored = await getOptions();
	var existing = upgradeSettings((stored && typeof stored === 'object' && !Array.isArray(stored)) ? stored : {});
	var options = Object.assign({}, existing);
	document.querySelectorAll('select.direct').forEach(s => options[s.id] = isNaN(s.value) ? s.value : parseInt(s.value));
	['morning', 'evening'].forEach(o => options[o] = [parseInt(document.getElementById(`${o}_h`).value), parseInt(document.getElementById(`${o}_m`).value)]);
	options.contextMenu = Array.from(document.querySelectorAll('#contextMenu input:checked')).map(c => c.id);
	var presetData = collectTimeOptionSettings(existing.choiceSettings || {});
	// Safety: if rows exist but key extraction failed, keep existing order instead of wiping.
	var hasRows = document.querySelectorAll('#time-options-list .time-option-row').length > 0;
	options.choiceOrder = hasRows && (!presetData.choiceOrder || presetData.choiceOrder.length === 0) ? (existing.choiceOrder || []) : (presetData.choiceOrder || []);
	options.choiceSettings = hasRows && (!presetData.choiceSettings || Object.keys(presetData.choiceSettings).length === 0) ? (existing.choiceSettings || {}) : (presetData.choiceSettings || {});
	options.contextMenu = options.contextMenu.filter(key => !(options.choiceSettings[key] && options.choiceSettings[key].hidden));
	return options;
}

async function save(e) {
	try {
		var writeVersion = beginSettingsWrite();
		if (e && e.stopPropagation) e.stopPropagation();
		if (e && e.target.id === 'history') {
			var tabs = await getSnoozedTabs();
			var count = tabs.filter(t => t.opened && dayjs().isAfter(dayjs(t.opened).add(e.target.value, 'd'))).length;
			if (count > 0 && !window.confirm(`Changing this setting will remove ${count} tab${count > 1 ? 's' : ''} from your Snoozz history. Are you sure you want to continue with this change?`)) {
				return e.target.value = e.target.getAttribute('data-orig-value');
			}
		}
		var options = await getOptionsFromForm();
		if (options.contextMenu.length > 5 && e && e.target && e.target.closest && e.target.closest('#contextMenu')) {
			e.target.checked = false;
			options.contextMenu = Array.from(document.querySelectorAll('#contextMenu input:checked')).map(c => c.id);
			alert('You may select up to five choices.');
		}
		if (!isCurrentSettingsWrite(writeVersion)) return;
		await saveOptions(options);
		if (!isCurrentSettingsWrite(writeVersion)) return;
		await setTheme();
		await fetchHourFormat();
		await changeIcons(options.icons);
		showSaveToast();
		if (e && e.target && e.target.tagName && e.target.tagName.toLowerCase() === 'select') e.target.setAttribute('data-orig-value', e.target.value);
	} catch (err) {
		console.error('Unable to save settings', err);
		alert('Unable to save settings. Check extension console for details.');
	}
}

function toggleRightClickOptions(e) {
	
	var collapsed = document.getElementById('contextMenu');
	var s = collapsed.closest('.input-container');
	s.classList.toggle('show');
	collapsed.style.maxHeight = s.classList.contains('show') ? `calc(${collapsed.scrollHeight}px + 1em)` : '0px'
}

function toggleShortcuts(e) {
	var s =  document.getElementById('shortcut').closest('.input-container');
	s.classList.toggle('show');
	s.querySelectorAll('.mini').forEach(el => {
		el.style.maxHeight = '0';
		el.style.visibility= 'hidden';
	});
	updateKeyBindings();

	var browserInfo = s.querySelector(`.${getBrowser()}-info`);
	browserInfo.querySelectorAll('a[data-href]').forEach(s => {
		s.onclick = e => chrome.tabs.create({url: e.target.getAttribute('data-href'), active: true});
		s.onkeyUp = e => { if (e.which === 13) chrome.tabs.create({url: e.target.getAttribute('data-href'), active: true})}
	});
	if (s.classList.contains('show')) {
		browserInfo.style.maxHeight = browserInfo.scrollHeight + 'px';
		browserInfo.style.visibility = 'visible';
	}
	document.querySelector('.mini.shortcuts').style.visibility = 'visible';

}

async function updateKeyBindings() {
	var commands = await getKeyBindings();
	commands = commands.filter(c => c.shortcut && c.shortcut !== '');
	if (commands.length === 0) return document.querySelector('.shortcuts').style.maxHeight = '0px';
	var choices = await getChoices();

	var bindings = document.querySelector('.bindings');
	bindings.innerText = '';

	var splitShortcut = s => s.split(s.indexOf('+') > -1 ? '+' : '');

	commands.forEach(c => {
		var keys = wrapInDiv('', ...splitShortcut(c.shortcut).map(s => Object.assign(document.createElement('kbd'),{innerText: s})));
		if (choices[c.name]) bindings.append(wrapInDiv('flex', wrapInDiv({innerText: choices[c.name].label}), keys));
		if (c.name === 'nap-room') bindings.append(wrapInDiv('flex', wrapInDiv({innerText: 'Open Sleeping Tabs'}), keys));
		if (c.name === '_execute_browser_action') bindings.append(wrapInDiv('flex', wrapInDiv({innerText: 'Open Popup'}), keys));
	});
	if (document.getElementById('shortcut').classList.contains('show')) {
		document.querySelector('.shortcuts').style.maxHeight = document.querySelector('.shortcuts').scrollHeight + 'px';	
	} 
}

async function resetSettings() {
	if (!confirm('Are you sure you want to reset all settings? \nYou can\'t undo this.')) return;
	var writeVersion = beginSettingsWrite();
	var defaults = upgradeSettings(JSON.parse(JSON.stringify(DEFAULT_OPTIONS)));
	defaults.choiceOrder = cloneChoiceOrderDefaults();
	defaults.choiceSettings = cloneChoiceSettingsDefaults();
	if (!isCurrentSettingsWrite(writeVersion)) return;
	await saveOptions(defaults);
	if (!isCurrentSettingsWrite(writeVersion)) return;
	updateFormValues(defaults);
	await setTheme();
	showSaveToast('Settings reset');
}

async function changeIcons(name) {
	if (!name) name = await getOptions('icons');
	if (!name || !name.length) name = 'human';
	document.querySelector('.nap-room img').src = `../icons/${name}/nap-room.png`;
}

async function exportTabs() {
	var tabs = await getSnoozedTabs();
	var now = dayjs();
	var element = document.createElement('a');
	element.setAttribute('href', 'data:text/plain;charset=utf-8,' + encodeURIComponent(JSON.stringify(tabs)));
	element.setAttribute('download', `Snoozz_export_${now.format('YYYY')}_${now.format('MM')}_${now.format('DD')}.txt`);
	element.style.display = 'none';
	document.body.appendChild(element);
	element.click();
	document.body.removeChild(element);
}

async function exportSettings() {
	try {
		var options = upgradeSettings(Object.assign({}, JSON.parse(JSON.stringify(DEFAULT_OPTIONS)), await getOptions() || {}));
		var now = dayjs();
		var payload = {
			schema: 'snoozz-settings-v1',
			exportedAt: now.toISOString(),
			version: chrome.runtime.getManifest().version,
			settings: options
		};
		var element = document.createElement('a');
		element.setAttribute('href', 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(payload, null, 2)));
		element.setAttribute('download', `Snoozz_settings_${now.format('YYYY')}_${now.format('MM')}_${now.format('DD')}.json`);
		element.style.display = 'none';
		document.body.appendChild(element);
		element.click();
		document.body.removeChild(element);
		showSaveToast('Settings exported');
	} catch (err) {
		console.error('Unable to export settings', err);
		alert('Unable to export settings.');
	}
}

async function importTabs(e) {
	try {
		var text = await e.target.files[0].text();
		var json_array = JSON.parse(text);
		if (!json_array || !json_array.length) throw false;

		var allTabs = await getSnoozedTabs();
		var existing_ids = allTabs.map(at => at.id), needs_update = [];

		// remove tabs that already exist in the system, or are more recently updated
		json_array = json_array.filter(t => {
			if (!verifyTab(t)) return false;
			if (!existing_ids.includes(t.id))return true;
			var existing = allTabs.find(at => at.id === t.id);
			if (!existing.opened && (t.opened || (t.modifiedTime && !existing.modifiedTime) || (existing.modifiedTime && t.modifiedTime && dayjs(t.modifiedTime) > dayjs(existing.modifiedTime)))) {
				needs_update.push(existing.id);
				return true;
			}
			return false;
		});

		await saveTabs(allTabs.filter(at => !needs_update.includes(at.id)).concat(json_array));

		var count = json_array.length;
		document.querySelector('body > .import-success').innerText = `${count} tab${count === 1 ? ' was' : 's were'} imported from ${e.target.files[0].name}`;
		document.querySelector('body > .import-success').classList.add('toast');
		setTimeout(_ => document.querySelector('body > .import-success').remove('toast'), 4000)
	} catch {
		document.querySelector('body > .import-fail').classList.add('toast');
		setTimeout(_ => document.querySelector('body > .import-fail').remove('toast'), 4000)
	} finally {
		if (e && e.target) e.target.value = '';
	}
}

async function importSettings(e) {
	try {
		if (!e || !e.target || !e.target.files || !e.target.files[0]) return;
		if (!confirm('Import settings from this file and replace your current settings?')) return;
		var text = await e.target.files[0].text();
		var parsed = JSON.parse(text);
		var raw = (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.settings && typeof parsed.settings === 'object')
			? parsed.settings
			: parsed;
		if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw false;

		var imported = Object.assign({}, JSON.parse(JSON.stringify(DEFAULT_OPTIONS)), raw);
		imported = upgradeSettings(imported);
		imported.choiceOrder = normalizeChoiceOrder(imported.choiceOrder, false);
		imported.choiceSettings = imported.choiceSettings || cloneChoiceSettingsDefaults();
		if (Array.isArray(imported.contextMenu)) imported.contextMenu = imported.contextMenu.filter(key => CHOICE_ORDER_DEFAULT.includes(key)).slice(0, 5);

		var writeVersion = beginSettingsWrite();
		if (!isCurrentSettingsWrite(writeVersion)) return;
		await saveOptions(imported);
		if (!isCurrentSettingsWrite(writeVersion)) return;
		await fetchHourFormat();
		updateFormValues(imported);
		await setTheme();
		await changeIcons(imported.icons);
		showSaveToast('Settings imported');
	} catch (err) {
		console.error('Unable to import settings', err);
		alert('Unable to import settings from this file.');
	} finally {
		if (e && e.target) e.target.value = '';
	}
}

function fillAbout() {
	var emojis = ['🥭', '🌶️', '🍛', '🐅', '🐘', '🦚', '🍄', '☔', '🏏', '🚃', '🛺', '🪁', '🪔'];
	document.querySelector('.emoji').innerText = emojis[[Math.floor(Math.random() * emojis.length)]];
	document.getElementById('version').innerText = `Snoozz v${chrome.runtime.getManifest().version}`;
}

window.onload = initialize
