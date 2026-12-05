const STORAGE_KEY = 'mildmarketeers.profiles.v1';

function validProfile(profile) {
	return profile && typeof profile === 'object'
		&& /^[a-f0-9]{32}$/.test(profile.id)
		&& typeof profile.name === 'string'
		&& profile.name.trim().length > 0
		&& profile.name.length <= 80
		&& typeof profile.host === 'string'
		&& /^[A-Za-z0-9.-]+$/.test(profile.host)
		&& Number.isInteger(profile.port)
		&& profile.port > 0 && profile.port <= 65535
		&& typeof profile.database === 'string'
		&& /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,62}$/.test(profile.database)
		&& typeof profile.username === 'string'
		&& profile.username.trim().length > 0
		&& typeof profile.logo === 'string'
		&& profile.logo.length <= 150000
		&& (
			profile.logo === ''
			|| /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(profile.logo)
		);
}

export function getProfiles() {
	try {
		const profiles = JSON.parse(
			localStorage.getItem(STORAGE_KEY) || '[]'
		);

		if (!Array.isArray(profiles)
				|| profiles.length > 50
				|| !profiles.every(validProfile)) {
			throw new Error('Invalid profiles');
		}

		return profiles;
	} catch {
		throw new Error(
			'Saved profiles could not be read. Check browser storage permissions; '
			+ 'existing profiles have not been replaced.'
		);
	}
}

export function sameDatabase(left, right) {
	return Boolean(left && right
		&& left.host.toLowerCase() === right.host.toLowerCase()
		&& Number(left.port) === Number(right.port)
		&& left.database === right.database
		&& left.username === right.username);
}

async function readLogo(file) {
	if (!file || file.size === 0) {
		return '';
	}

	if (!['image/png', 'image/jpeg'].includes(file.type)
			|| file.size > 2 * 1024 * 1024) {
		throw new Error('Choose a PNG or JPG logo no larger than 2 MB.');
	}

	const url = URL.createObjectURL(file);

	try {
		const image = new Image();
		image.src = url;
		await image.decode();

		const scale = Math.min(
			1,
			160 / Math.max(image.naturalWidth, image.naturalHeight)
		);

		const canvas = document.createElement('canvas');
		canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
		canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

		canvas.getContext('2d').drawImage(
			image, 0, 0, canvas.width, canvas.height
		);

		return canvas.toDataURL('image/png');
	} catch {
		throw new Error(
			'That logo could not be read. Choose another PNG or JPG.'
		);
	} finally {
		URL.revokeObjectURL(url);
	}
}

function saveProfile(name, logo, connection) {
	const profiles = getProfiles();

	if (profiles.length >= 50) {
		throw new Error('This browser already has 50 saved profiles.');
	}

	if (profiles.some(profile =>
			profile.name.toLowerCase() === name.toLowerCase())) {
		throw new Error('A business with that name is already saved.');
	}

	if (profiles.some(profile => sameDatabase(profile, connection))) {
		throw new Error(
			'This database connection already has a saved profile. '
			+ 'Choose it from Switch business.'
		);
	}

	const id = Array.from(
		crypto.getRandomValues(new Uint8Array(16)),
		value => value.toString(16).padStart(2, '0')
	).join('');

	// Only these fields are saved: never passwords or session tokens.
	const profile = {
		id,
		name,
		logo,
		host: connection.host,
		port: connection.port,
		database: connection.database,
		username: connection.username
	};

	if (!validProfile(profile)) {
		throw new Error('Check the business name and connection details.');
	}

	try {
		localStorage.setItem(
			STORAGE_KEY,
			JSON.stringify([...profiles, profile])
		);
	} catch {
		throw new Error(
			'The profile could not be saved. Browser storage may be full '
			+ 'or blocked. Your form entries are still here.'
		);
	}
}

function paintAvatar(element, profile, fallback) {
	if (!element) {
		return;
	}

	if (profile?.logo) {
		const image = document.createElement('img');
		image.src = profile.logo;
		image.alt = '';
		element.replaceChildren(image);
	} else {
		element.textContent = Array.from(
			profile?.name || fallback || 'B'
		)[0].toUpperCase();
	}
}

const switcher = document.querySelector('.business');
const form = document.querySelector('.business-form');

// On the login page, importing this file only exposes the helper functions.
if (switcher || form) {
	initialize();
}

async function initialize() {
	const menu = switcher?.querySelector('.menu');
	const submit = form?.querySelector('[type="submit"]');
	let connection;
	let message;

	if (form) {
		form.id = 'new-business';
		form.elements.namedItem('business-name').maxLength = 80;

		submit.textContent = 'Save business profile';
		submit.disabled = true;

		message = document.createElement('p');
		message.className = 'profile-status';
		message.setAttribute('role', 'status');
		message.textContent = 'Getting ready…';

		const note = document.createElement('p');
		note.className = 'profile-note';
		note.textContent = 'Personalize your business with a name and logo.';
        note.title = 'Business profiles are saved in this browser.';

		form.before(note, message);

		const input = form.elements.namedItem('logo');

		input.addEventListener('change', () => {
			form.querySelector('.home-upload-tip').textContent =
				input.files[0]?.name || 'Click to upload. PNG or JPG.';
		});
	}

	function render() {
		const profiles = getProfiles();

		const active = connection?.connected
			? profiles.find(profile => sameDatabase(profile, connection))
			: null;

		const label = active?.name
	        || (connection?.connected ? connection.database : 'Choose business');

		if (!switcher) {
			return;
		}

		switcher.querySelector('.business-name strong').textContent = label;
        switcher.querySelector('.business-name strong').title = label;
		paintAvatar(
			switcher.querySelector('summary .avatar'),
			active,
			label
		);

		menu.replaceChildren();

		for (const profile of profiles) {
			const link = document.createElement('a');
			link.href = `login.html?profile=${encodeURIComponent(profile.id)}`;

			if (profile === active) {
				link.className = 'selected';
				link.setAttribute('aria-current', 'true');
			}

			const avatar = document.createElement('span');
			avatar.className = 'avatar';
			paintAvatar(avatar, profile);

			const name = document.createElement('span');
			name.className = 'profile-menu-name';
			name.textContent = profile.name;

			link.append(avatar, name);
			menu.append(link);
		}

		for (const [text, href] of [
			['+ New business profile', 'index.html#new-business'],
			['Manage database', 'database.html']
		]) {
			const link = document.createElement('a');
			link.textContent = text;
			link.href = href;
			menu.append(link);
		}
	}

	function showError(error) {
		if (message) {
			message.textContent = error.message;
		}

		if (menu) {
			menu.replaceChildren();

			const text = document.createElement('p');
			text.className = 'menu-message';
			text.textContent = error.message;

			const link = document.createElement('a');
			link.href = 'login.html';
			link.textContent = 'Database login';

			menu.append(text, link);
		}
	}

	form?.addEventListener('submit', async event => {
		event.preventDefault();

		if (!connection?.connected || submit.disabled) {
			return;
		}

		submit.disabled = true;
        submit.textContent = 'Saving…';
        message.textContent = '';

		try {
			const name =
				form.elements.namedItem('business-name').value.trim();

			if (!name || name.length > 80) {
				throw new Error(
					'Enter a business name of 1–80 characters.'
				);
			}

			const logo = await readLogo(
				form.elements.namedItem('logo').files[0]
			);

			const response = await fetch('/api/database/connection', {
				cache: 'no-store'
			});

			if (!response.ok) {
				throw new Error(
					'Could not check the connection. Try again.'
				);
			}

			const current = await response.json();

			if (!current.connected
					|| current.connectionId !== connection.connectionId) {
				throw new Error(
					'The database connection changed. '
					+ 'Reload Home before saving this profile.'
				);
			}

			saveProfile(name, logo, current);
			render();

			form.reset();
			form.querySelector('.home-upload-tip').textContent =
				'Click to upload. PNG or JPG.';

			message.textContent = '';
            sendNotification(`Business profile saved: ${name}.`);
            } catch (error) {
                sendNotification(error.message || 'Could not save the business profile.');
            } finally {
                submit.textContent = 'Save business profile';
                submit.disabled = false;
            }
	});

	try {
		connection = await window.MMDatabase.selection();
		render();

		if (message) {
            message.replaceChildren();

            if (!connection.connected) {
                const link = document.createElement('a');
                link.href = 'login.html';
                link.textContent = 'Connect your database';

                message.append(
                    'Before saving your business profile, ',
                    link,
                    '.'
                );
            }
        }

		if (submit) {
			submit.disabled = !connection.connected;
		}
	} catch (error) {
		showError(error);
	}

	window.addEventListener('storage', event => {
		if (event.key === STORAGE_KEY || event.key === null) {
			try {
				render();
			} catch (error) {
				showError(error);
			}
		}
	});
}