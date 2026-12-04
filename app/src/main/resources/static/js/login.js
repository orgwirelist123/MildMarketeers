import {getProfiles, sameDatabase} from './business-profiles.js';

const form = document.getElementById('login-form');
const fields = document.getElementById('fields');
const message = document.getElementById('message');
const disconnect = document.getElementById('disconnect');
const continueLink = document.getElementById('continue');

let connectionId = '';
let target = null;

async function api(method = 'GET', body) {
	const response = await fetch('/api/database/connection', {
		method,
		credentials: 'same-origin',
		cache: 'no-store',
		headers: {
			'Content-Type': 'application/json',
			'X-MM-Login': '1',
			'X-MM-Connection': connectionId
		},
		body: body === undefined ? undefined : JSON.stringify(body)
	});

	const data = await response.json();

	if (!response.ok) {
		throw new Error(
			data.message || 'The request failed. Please try again.'
		);
	}

	return data;
}

function busy(value) {
	fields.disabled = value;
	disconnect.disabled = value;
}

form.addEventListener('submit', async event => {
	event.preventDefault();

	const input = Object.fromEntries(new FormData(form));
	input.port = Number(input.port);

	busy(true);
	message.textContent = 'Connecting…';

	try {
		if (target) {
			const saved = getProfiles().find(
				profile => profile.id === target.id
			);

			if (!saved || !sameDatabase(saved, target)) {
				throw new Error(
					'This saved profile changed. '
					+ 'Reload the page before connecting.'
				);
			}
		}

		await api('POST', input);
		form.elements.password.value = '';

		location.assign(target ? 'products.html' : 'database.html');
	} catch (error) {
		message.textContent = error.message;
		busy(false);
	}
});

disconnect.addEventListener('click', async () => {
	busy(true);

	try {
		await api('DELETE');
		location.reload();
	} catch (error) {
		message.textContent = error.message;
		busy(false);
	}
});

async function initialize() {
	const state = await api();
	connectionId = state.connectionId || '';

	const profileId = new URLSearchParams(location.search).get('profile');

	if (profileId !== null) {
		target = getProfiles().find(profile => profile.id === profileId);

		if (!target) {
			throw new Error(
				'That saved profile was not found in this browser. '
				+ 'Return to Home to choose a profile.'
			);
		}
	}

	const details = target || (state.connected ? state : null);

	if (details) {
		for (const name of ['host', 'port', 'database', 'username']) {
			const input = form.elements.namedItem(name);
			input.value = details[name];
			input.readOnly = Boolean(target);
		}
	}

	if (target) {
		document.querySelector('h1').textContent =
			`Connect to ${target.name}`;

		message.textContent =
			`Enter the password for ${target.username} to connect to ${target.database}.`
			+ (state.connected ? ` Current connection: ${state.database}.` : '');
	} else {
		message.textContent = state.connected
			? `Connected to ${state.database}. Enter credentials below to switch databases.`
			: 'Enter your database credentials to continue.';
	}

	disconnect.hidden = !state.connected;
	continueLink.hidden = !state.connected;
	continueLink.textContent = 'Continue with current database';

	busy(false);
}

initialize().catch(error => {
	message.textContent = error.message;
});