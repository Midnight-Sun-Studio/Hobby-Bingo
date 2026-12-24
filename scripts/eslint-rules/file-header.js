/*
 * Copyright (c) 2026 Midnight Sun Studio
 *
 * File:        file-header.js
 * Description: An ESLint rule that checks every file starts with the standard's header.
 *
 * This file is part of Hobby Bingo.
 */

import { basename } from 'node:path';

// The inside of the header comment. Git gives files Windows line endings on Windows, so both kinds are allowed.
const HEADER_PATTERN = new RegExp([
	'^',
	' \\* Copyright \\(c\\) \\d{4} Midnight Sun Studio',
	' \\*',
	' \\* File: {8}(?<fileName>\\S+)',
	' \\* Description: \\S.*',
	' \\*',
	' \\* This file is part of Hobby Bingo\\.',
	' $',
].join('\\r?\\n'));

/**
 * The ESLint rule. It reports a file with no header at the top, a header that is not worded as the standard asks, and a
 * File line that does not match the file's real name.
 * @type {import('eslint').Rule.RuleModule}
 */
export const fileHeaderRule = {
	create(context) {
		return {
			Program() {
				const [header] = context.sourceCode.getAllComments();

				if (header?.type !== 'Block' || header.range[0] !== 0) {
					context.report({ loc: { column: 0, line: 1 }, messageId: 'missing' });
					return;
				}

				const headerName = HEADER_PATTERN.exec(header.value)?.groups.fileName;
				const fileName = basename(context.filename);

				if (!headerName) {
					context.report({ loc: header.loc, messageId: 'wording' });
				}
				else if (headerName !== fileName) {
					context.report({ data: { fileName, headerName }, loc: header.loc, messageId: 'fileName' });
				}
			},
		};
	},
	meta: {
		docs: { description: 'Check that every file starts with the standard header' },
		messages: {
			fileName: 'The header names {{headerName}}, but this file is {{fileName}}.',
			missing: 'This file has no header. Start it with the one in docs/standards/javascript.md.',
			wording: 'This header is not worded as docs/standards/javascript.md asks.',
		},
		schema: [],
		type: 'layout',
	},
};
