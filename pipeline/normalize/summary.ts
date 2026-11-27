import type { TrialDetail, TrialSummary } from '@shared/contract';

/**
 * The summary of a trial for trials.json: the TrialSummary fields of its
 * detail record, unchanged. The object literal lists every field by name, so
 * the type checker fails if the contract gains or loses a summary field.
 */
export function toSummary(trial: TrialDetail): TrialSummary {
  return {
    id: trial.id,
    title: trial.title,
    acronym: trial.acronym,
    studyType: trial.studyType,
    phase: trial.phase,
    fredHutchSiteStatus: trial.fredHutchSiteStatus,
    conditions: trial.conditions,
    conditionGroups: trial.conditionGroups,
    meshTerms: trial.meshTerms,
    keywords: trial.keywords,
    interventionNames: trial.interventionNames,
    summaryExcerpt: trial.summaryExcerpt,
    leadSponsor: trial.leadSponsor,
    enrollment: trial.enrollment,
    ageGroups: trial.ageGroups,
    minimumAge: trial.minimumAge,
    maximumAge: trial.maximumAge,
    sex: trial.sex,
    acceptsHealthyVolunteers: trial.acceptsHealthyVolunteers,
    siteCount: trial.siteCount,
    countryCount: trial.countryCount,
    lastUpdatePosted: trial.lastUpdatePosted,
    statusVerified: trial.statusVerified,
    notes: trial.notes,
  };
}
