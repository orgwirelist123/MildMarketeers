(() => {
	const triggers = document.querySelectorAll(
		'.sidebar button[title="Tutorial"]'
	);

	if (!triggers.length) return;

	const steps = [
		{
			title: 'Welcome to Mild Marketeers',
			text: 'Use this tour to learn where to manage your business. '
				+ 'Back and Next move through the steps. '
				+ 'Close or Escape ends the tour at any time.',
			targets: ['.nav-link[href="index.html"]']
		},
        {
        title: 'Your business database',
        text: 'When you start the Windows package using Start-MildMarketeers.cmd, '
                + 'it sets up and connects your local business database automatically. '
                + 'You do not need to enter a database password for this setup. '
                + 'To connect to a separate existing database, open Database '
                + 'and choose Database login.',
        targets: ['.nav-link[href="database.html"]']
        },
        {
        title: 'Personalize your business',
        text: 'On Home, enter a business name, optionally upload a PNG or JPG logo, '
                + 'and select Save business profile. '
                + 'This is optional: you can add products and record sales '
                + 'once your database is connected. '
                + 'Your profile stays in this browser and labels the connected '
                + 'database; saving a profile does not create a separate database.',
        targets: [
                '.business-form [name="business-name"]',
                '.nav-link[href="index.html"]'
        ]
        },
		{
			title: 'Add and manage products',
			text: 'Open Products and choose Add product. Enter the product details, '
				+ 'inventory, selling price, and components. '
				+ 'Open a product’s details later to edit it or view its sales, '
				+ 'revenue, and profit graphs.',
			targets: [
				'button[popovertarget="panel-product"]',
				'.nav-link[href="products.html"]'
			]
		},
		{
			title: 'Register and review sales',
			text: 'Use Register sale on a product to record a purchase. '
				+ 'Enter the quantity and any discount, then confirm. '
				+ 'Open Sales to review the saved sale records.',
			targets: ['.nav-link[href="sales.html"]']
		},
        {
        title: 'Check business performance',
        text: 'Open Summary to see the last seven days, including today. '
                + 'Choose another date or date range using the calendar. '
                + 'Use the Sales, Revenue, and Profit buttons to switch charts, '
                + 'and the arrows beside the product ranking to change its metric. '
                + 'Sales without saved production costs may make profit unavailable.',
        targets: ['.nav-link[href="summary.html"]']
        },
		{
			title: 'Back up your business data',
			text: 'Open Database and select Back up database to save the connected '
				+ 'database’s business data. Load restores a saved backup after '
				+ 'confirmation and replaces the current business data.',
			targets: [
				'#create-backup',
				'.nav-link[href="database.html"]'
			]
		},
        {
        title: 'Switch between businesses',
        text: 'Open Switch business at the bottom of the sidebar '
                + 'to choose a saved profile. '
                + 'Switching to a different database may require its login details. '
                + 'The Windows launcher connects your bundled local database '
                + 'automatically when you start the app. '
                + 'You can reopen this tutorial whenever you need it.',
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