(() => {
	const triggers = document.querySelectorAll(
		'.sidebar button[title="Tutorial"]'
	);

	if (!triggers.length) return;

	const steps = [
		{
			title: 'Welcome to Mild Marketeers',
			text: 'Here\'s a quick tour of the application! '
				+ 'Use Next and Back to move through it, or Close to stop anytime.',
			targets: ['.nav-link[href="index.html"]']
		},
		{
			title: 'Save your business profile',
			text: 'On Home, set up your business by adding your name and logo.',
			targets: [
				'.business-form [name="business-name"]',
				'.nav-link[href="index.html"]'
			]
		},
		{
			title: 'Add and manage products',
			text: 'Go to Products and click Add product to add your products. '
				+ 'Click View on a product later to edit it, or see how it\s selling.',
			targets: [
				'button[popovertarget="panel-product"]',
				'.nav-link[href="products.html"]'
			]
		},
		{
			title: 'Register and review sales',
			text: 'Click Register sale on a product when you sell it. You can see every sale on the Sales page.',
			targets: ['.nav-link[href="sales.html"]']
		},
		{
			title: 'Check business performance',
			text: 'See your sales, revenue, and profit on the Summary page. '
				+ 'Use the calendar to change the date range.',
			targets: ['.nav-link[href="summary.html"]']
		},
		{
			title: 'Back up your business data',
			text: 'On the Database page, click Back up database to save a copy of your data. '
				+ 'Click Load to bring a backup back.',
			targets: [
				'#create-backup',
				'.nav-link[href="database.html"]'
			]
		},
		{
			title: 'Switch between businesses',
			text: 'Click your business name at the bottom of the sidebar to switch businesses. '
				+ 'You can open this tour again anytime from Tutorial.',
			targets: ['.business > summary']
		}
	];

	const dialog = document.createElement('dialog');
	dialog.className = 'mm-tutorial';
	dialog.setAttribute('aria-labelledby', 'mm-tutorial-title');
	dialog.setAttribute('aria-describedby', 'mm-tutorial-description');

	dialog.innerHTML = `
		<div class="mm-tutorial-spotlight" aria-hidden="true" hidden></div>

		<div class="mm-tutorial-card">
			<div class="mm-tutorial-top">
				<span class="mm-tutorial-count" role="status"></span>
				<button type="button" data-tour="close"
					aria-label="Close tutorial">Close</button>
			</div>

			<h2 id="mm-tutorial-title" tabindex="-1"></h2>
			<p id="mm-tutorial-description"></p>

			<progress aria-label="Tutorial progress"></progress>

			<div class="mm-tutorial-actions">
				<button type="button" class="btn"
					data-tour="back">Back</button>
				<button type="button" class="btn btn-dark"
					data-tour="next">Next</button>
			</div>
		</div>
	`;

	document.body.append(dialog);

	const title = dialog.querySelector('h2');
	const description = dialog.querySelector('#mm-tutorial-description');
	const count = dialog.querySelector('.mm-tutorial-count');
	const progress = dialog.querySelector('progress');
	const spotlight = dialog.querySelector('.mm-tutorial-spotlight');
	const back = dialog.querySelector('[data-tour="back"]');
	const next = dialog.querySelector('[data-tour="next"]');

	let index = 0;
	let opener;

	function positionSpotlight() {
		spotlight.hidden = true;

		if (!dialog.open) return;

		for (const selector of steps[index].targets) {
			const target = document.querySelector(selector);
			if (!target) continue;

			const rect = target.getBoundingClientRect();

			if (!rect.width || !rect.height
					|| rect.bottom <= 0 || rect.right <= 0
					|| rect.top >= innerHeight || rect.left >= innerWidth) {
				continue;
			}

			const left = Math.max(2, rect.left - 5);
			const top = Math.max(2, rect.top - 5);

			Object.assign(spotlight.style, {
				left: `${left}px`,
				top: `${top}px`,
				width: `${Math.min(innerWidth - 2, rect.right + 5) - left}px`,
				height: `${Math.min(innerHeight - 2, rect.bottom + 5) - top}px`
			});

			spotlight.hidden = false;
			break;
		}
	}

	function render() {
		title.textContent = steps[index].title;
		description.textContent = steps[index].text;
		count.textContent = `Step ${index + 1} of ${steps.length}`;

		progress.max = steps.length;
		progress.value = index + 1;

		back.disabled = index === 0;
		next.textContent = index === steps.length - 1 ? 'Finish' : 'Next';

		positionSpotlight();
		title.focus({preventScroll: true});
	}

	for (const trigger of triggers) {
		trigger.addEventListener('click', () => {
			if (dialog.open) return;

			opener = trigger;
			index = 0;

			dialog.showModal();
			render();
		});
	}

	back.addEventListener('click', () => {
		if (index > 0) {
			index--;
			render();
		}
	});

	next.addEventListener('click', () => {
		if (index === steps.length - 1) {
			dialog.close();
		} else {
			index++;
			render();
		}
	});

	dialog.querySelector('[data-tour="close"]').addEventListener(
		'click',
		() => dialog.close()
	);

	// Keep keyboard navigation within the tutorial while it is open.
	dialog.addEventListener('keydown', event => {
		if (event.key !== 'Tab') return;

		const buttons = [
			...dialog.querySelectorAll('button:not(:disabled)')
		];

		const first = buttons[0];
		const last = buttons[buttons.length - 1];
		const active = document.activeElement;

		if (event.shiftKey
				&& (active === first || !buttons.includes(active))) {
			event.preventDefault();
			last.focus();
		} else if (!event.shiftKey
				&& (active === last || !buttons.includes(active))) {
			event.preventDefault();
			first.focus();
		}
	});

	// Native dialog behavior also closes the tutorial with Escape.
	dialog.addEventListener('close', () => {
		spotlight.hidden = true;

		if (opener?.isConnected) {
			opener.focus({preventScroll: true});
		}
	});

	window.addEventListener('resize', positionSpotlight);
	window.addEventListener('scroll', positionSpotlight, true);
})();