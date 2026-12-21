import aliasConfig from '../data/personSearchAliases.json';

interface PersonAlias {
  name: string;
  searchTerms?: string[];
  aliases: string[];
}

function normalizePersonSearch(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/\u0640/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

const aliasesByPhrase = new Map<string, PersonAlias[]>();

for (const person of aliasConfig.people as PersonAlias[]) {
  for (const alias of person.aliases) {
    const phrase = normalizePersonSearch(alias);
    if (!phrase) continue;

    const people = aliasesByPhrase.get(phrase) ?? [];
    if (!people.some((entry) => entry.name === person.name)) {
      people.push(person);
    }
    aliasesByPhrase.set(phrase, people);
  }
}

function getSearchPhrases(search: string): string[] {
  // Complete title phrases prevent "Deputy Ruler of Dubai" from matching "Ruler of Dubai".
  const phrases = search
    .split(/[,\u060C;\u061B\n]+/)
    .map(normalizePersonSearch)
    .filter(Boolean);
  const withoutHonorifics = phrases.map((phrase) =>
    phrase
      .replace(/^(?:his highness|h h|hh)\s+(?:the\s+)?(?:sheikh\s+)?/, '')
      .replace(/^the\s+/, '')
      .replace(/^صاحب السمو\s+(?:الشيخ|شيخ)\s+/, '')
      .replace(/^سمو\s+(?:الشيخ|شيخ)\s+/, '')
      .replace(/^الشيخ\s+(?:الدكتور\s+)?/, '')
      .trim()
  );

  return Array.from(
    new Set(
      [...phrases, ...withoutHonorifics].filter(Boolean)
    )
  );
}

export function resolvePersonSearchTerms(search: string): string[] {
  const trimmedSearch = search.trim();
  const phrases = getSearchPhrases(trimmedSearch);

  if (phrases.length === 0) {
    return [trimmedSearch];
  }

  const matchedPeople = new Map<string, PersonAlias>();

  for (const phrase of phrases) {
    for (const person of aliasesByPhrase.get(phrase) ?? []) {
      matchedPeople.set(person.name, person);
    }
  }

  if (matchedPeople.size !== 1) {
    return [trimmedSearch];
  }

  const person = matchedPeople.values().next().value!;
  return Array.from(new Set([person.name, ...(person.searchTerms ?? [])]));
}

export function resolvePersonSearchAlias(search: string): string {
  return resolvePersonSearchTerms(search)[0];
}
