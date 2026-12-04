(() => {
	const originalFetch = window.fetch.bind(window);
	let selectionPromise;

	function selection() {
		if (!selectionPromise) {
			selectionPromise = originalFetch('/api/database/connection', {
				credentials: 'same-origin',
				cache: 'no-store'
			}).then(async response => {
				if (!response.ok) {
					throw new Error(
						'Could not check the database connection. Reload this page.'
					);
				}

				return response.json();
			});
		}

		return selectionPromise;
	}

	// Share the same database selection with this page's profile menu.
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

	// Recheck the session when restoring a page from browser history.
	window.addEventListener('pageshow', event => {
		if (event.persisted) {
			location.reload();
		}
	});
})();