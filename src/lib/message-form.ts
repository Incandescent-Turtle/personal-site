// Adds a character counter to the guestbook and contact forms, and shows errors without leaving the page.
// Without JS, the form still submits normally -- these are optional polish for users with JS!
export function initMessageForm() {
	const formEl = document.querySelector<HTMLFormElement>('[data-message-form]')!;
	const messageEl = formEl.querySelector<HTMLInputElement | HTMLTextAreaElement>('[name="message"]')!;
	const counterEl = formEl.querySelector<HTMLElement>('[data-counter]')!;
	const errorEl = formEl.querySelector<HTMLElement>('[data-error]')!;
	const buttonEl = formEl.querySelector('button')!;

	const buttonText = buttonEl.textContent;
	// Only marked as disabled, because actually disabling it would lose keyboard focus
	let sending = false;
	const setSending = (value: boolean) => {
		sending = value;
		buttonEl.setAttribute('aria-disabled', String(value));
		buttonEl.textContent = value ? 'Sending...' : buttonText;
	};

	const updateCounter = () => {
		counterEl.textContent = `${messageEl.value.length} / ${messageEl.maxLength}`;
	};
	messageEl.addEventListener('input', updateCounter);
	updateCounter();
	counterEl.hidden = false;

	formEl.addEventListener('submit', async (event) => {
		event.preventDefault();
		if (sending) return;
		errorEl.textContent = '';
		setSending(true);
		try {
			// Will want to redirect to thanks page on success
			const response = await fetch(formEl.action, { method: 'POST', body: new FormData(formEl), redirect: 'manual' });
			// We manage the redirect ourselves so we don't error if a save is successful but redirect breaks
			if (response.type === 'opaqueredirect') {
				// Clear in case back button is hit!
				formEl.reset();
				location.href = formEl.dataset.thanks!;
				return;
			}
			errorEl.textContent = await getErrorMessage(response);
		} catch {
			errorEl.textContent = "Couldn't send your message. Please check your connection and try again.";
		}
		setSending(false);
	});

	// If the back button was pressed and the page was restored, we make sure the send button is not disabled.
	window.addEventListener('pageshow', (event) => {
		if (event.persisted) setSending(false);
		// In case browser re-filled the textbox
		updateCounter();
	});
}

// The endpoint explains 4xx errors in plain text
async function getErrorMessage(response: Response): Promise<string> {
	const is4xx = response.status >= 400 && response.status < 500;
	const isPlainText = response.headers.get('Content-Type')?.startsWith('text/plain');
	if (is4xx && isPlainText) return response.text();
	return 'Something went wrong. Please try again later.';
}
