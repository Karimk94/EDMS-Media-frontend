const ENTITY_TEXT_FIELDS = new Set([
    'abstract',
    'title',
    'searchFieldValue',
    'search_field_value',
    'display_value',
]);

const NAMED_ENTITIES: Record<string, string> = {
    amp: '&',
    apos: "'",
    gt: '>',
    hellip: '\u2026',
    ldquo: '\u201c',
    lsquo: '\u2018',
    lt: '<',
    mdash: '\u2014',
    nbsp: '\u00a0',
    ndash: '\u2013',
    quot: '"',
    rdquo: '\u201d',
    rsquo: '\u2019',
};

const ENTITY_PATTERN = /&(?:#x([0-9a-f]+)|#(\d+)|(amp|apos|gt|hellip|ldquo|lsquo|lt|mdash|nbsp|ndash|quot|rdquo|rsquo));/gi;

export function decodeHtmlEntities(value: string): string {
    let decoded = value;

    for (let pass = 0; pass < 5; pass++) {
        let changed = false;
        const next = decoded.replace(
            ENTITY_PATTERN,
            (
                entity: string,
                hexadecimal: string | undefined,
                decimal: string | undefined,
                named: string | undefined,
            ) => {
                let replacement: string | undefined;
                if (named) {
                    replacement = NAMED_ENTITIES[named.toLowerCase()];
                } else {
                    const codePoint = Number.parseInt(hexadecimal || decimal || '', hexadecimal ? 16 : 10);
                    if (
                        Number.isInteger(codePoint)
                        && codePoint >= 0
                        && codePoint <= 0x10ffff
                        && !(codePoint >= 0xd800 && codePoint <= 0xdfff)
                    ) {
                        replacement = String.fromCodePoint(codePoint);
                    }
                }

                if (replacement === undefined) return entity;
                changed = changed || replacement !== entity;
                return replacement;
            },
        );

        decoded = next;
        if (!changed) break;
    }

    return decoded;
}

export function normalizeApiTextFields(value: unknown, fieldName?: string): unknown {
    if (typeof value === 'string') {
        return fieldName && ENTITY_TEXT_FIELDS.has(fieldName)
            ? decodeHtmlEntities(value)
            : value;
    }

    if (Array.isArray(value)) {
        return value.map((item) => normalizeApiTextFields(item));
    }

    if (value && typeof value === 'object') {
        const normalized: Record<string, unknown> = {};
        for (const [key, item] of Object.entries(value)) {
            normalized[key] = normalizeApiTextFields(item, key);
        }
        return normalized;
    }

    return value;
}
