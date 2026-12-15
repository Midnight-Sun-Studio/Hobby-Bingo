/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        field-error.js
 * Description: Shows or clears the message under a form field that says what needs fixing.
 *
 * This file is part of Hobby Bingo.
 */

/**
 * Shows a field's problem under it, or clears it, and marks the field as invalid for screen readers.
 * @param {HTMLElement} fieldEl - The field. The element whose ID is the field's ID followed by '-error' holds the message.
 * @param {string|null} message - What is wrong, or null when the field has no problem.
 */
export function showFieldError(fieldEl, message) {
	const errorEl = document.getElementById(`${fieldEl.id}-error`);

	errorEl.textContent = message ?? '';
	errorEl.hidden = !message;

	if (message) {
		fieldEl.setAttribute('aria-invalid', 'true');
	}
	else {
		fieldEl.removeAttribute('aria-invalid');
	}
}
