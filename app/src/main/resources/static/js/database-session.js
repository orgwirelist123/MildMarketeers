(() => {
	const originalFetch = window.fetch.bind(window);
	const pageUrl = new URL(window.location.href);
	const fragment = new URLSearchParams(pageUrl.hash.slice(1));
	let desktopToken = fragment.get('desktop');
	let selectionPromise;

	// Remove the launcher token from the address bar immediately.
	if (fragment.has('desktop')) {
		fragment.delete('desktop');
		pageUrl.hash = fragment.toString();

		window.history.replaceState(
			window.history.state,
			'',
			pageUrl.href
		);
	}

	async function readSelection() {
		const response = await originalFetch('/api/database/connection', {
			credentials: 'same-origin',
			cache: 'no-store'
		});

		if (!response.ok) {
			throw new Error(
				'Could not check the database connection. Reload this page.'
			);
		}

		const active = await response.json();
		const token = desktopToken;
		desktopToken = null;

		// Preserve normal login and any existing database selection.
		if (active.connected || token === null) {
			return active;
		}

		if (!/^[a-f0-9]{64}$/.test(token)) {
			throw new Error(
				'Open the application using its Windows launcher.'
			);
		}

		const connected = await originalFetch(
			'/api/database/connection/desktop',
			{
				method: 'POST',
				headers: {'X-MM-Desktop': token},
				credentials: 'same-origin',
				cache: 'no-store'
			}
		);

		const result = await connected.json().catch(() => ({}));

		if (!connected.ok || result.connected !== true) {
			throw new Error(
				result.message || 'Could not connect to the local database.'
			);
		}

		return result;
	}

	function selection() {
		if (!selectionPromise) {
			selectionPromise = readSelection();
		}

		return selectionPromise;
	}

	// Share one connection check across this page.
	window.MMDatabase = Object.freeze({selection});

	function reconnect() {
		window.location.assign('/login.html');
		throw new Error('Connect to a business database before continuing.');
	}

	window.fetch = async (input, options) => {
		const request = new Request(input, options);
		const url = new URL(request.url);

		if (url.origin !== location.origin
				|| !url.pathname.startsWith('/api/')
				|| url.pathname === '/api/database/connection') {
			return originalFetch(request);
		}

		const active = await selection();

		if (!active.connected) {
			return reconnect();
		}

		const headers = new Headers(request.headers);
		headers.set('X-MM-Connection', active.connectionId);

		const response = await originalFetch(new Request(request, {
			headers,
			credentials: 'same-origin',
			cache: 'no-store'
		}));

		if (response.status === 401 || response.status === 409) {
			const error = await response.clone().json().catch(() => ({}));

			if (error.code === 'DATABASE_LOGIN_REQUIRED'
					|| error.code === 'DATABASE_CHANGED') {
				return reconnect();
			}
		}

		return response;
	};

	// Recheck sessions when restoring pages from browser history.
	window.addEventListener('pageshow', event => {
		if (event.persisted) {
			location.reload();
		}
	});
})();