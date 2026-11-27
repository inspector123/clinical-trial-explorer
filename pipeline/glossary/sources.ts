/**
 * Where each glossary text comes from. The National Library of Medicine wrote
 * the registry's glossary and data element definitions; as U.S. government
 * works they are not under copyright in the United States.
 */
import type { GlossarySource } from '@shared/contract';

const GLOSSARY_PAGE = 'https://clinicaltrials.gov/study-basics/glossary';
const DEFINITIONS_PAGE = 'https://clinicaltrials.gov/policy/protocol-definitions';

/** Copied character for character from the registry's glossary. */
export const FROM_GLOSSARY: GlossarySource = { kind: 'ctgov', url: GLOSSARY_PAGE };
/** Shortened or reworded from the registry's glossary. */
export const ADAPTED_FROM_GLOSSARY: GlossarySource = { kind: 'ctgov-adapted', url: GLOSSARY_PAGE };
/** Copied character for character from the registry's data element definitions. */
export const FROM_DEFINITIONS: GlossarySource = { kind: 'ctgov', url: DEFINITIONS_PAGE };
/** Shortened or reworded from the registry's data element definitions. */
export const ADAPTED_FROM_DEFINITIONS: GlossarySource = { kind: 'ctgov-adapted', url: DEFINITIONS_PAGE };
/** Written for this project, for concepts the registry does not define. */
export const WRITTEN_FOR_PROJECT: GlossarySource = { kind: 'project', url: null };
