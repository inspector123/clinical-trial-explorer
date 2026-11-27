import type { TrialSummary } from '@shared/contract';

/** Lowercases text and removes accents, so "Sjögren" matches "sjogren". */
export function foldText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * The text that search words are matched against, built once per trial after
 * loading. The summary excerpt is left out because it is cut short, so a word
 * could match one trial's excerpt and miss another trial's full summary.
 */
export function searchText(trial: TrialSummary): string {
  return foldText(
    [
      trial.id,
      trial.title,
      trial.acronym ?? '',
      ...trial.conditions,
      ...trial.meshTerms,
      ...trial.keywords,
      ...trial.interventionNames,
      trial.leadSponsor.name,
    ].join('\n'),
  );
}

/** The words of a query. A trial matches when its text contains every word. */
export function queryWords(query: string): string[] {
  return foldText(query).split(/\s+/).filter(Boolean);
}
