const ENGLISH_PERSON_NAME = /^[A-Za-z](?:[A-Za-z .'-]*[A-Za-z])?\.?$/;

export function isEnglishPersonName(value: string): boolean {
  return ENGLISH_PERSON_NAME.test(value.trim());
}
