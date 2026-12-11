// What may reach PostHog. The privacy policy promises "we do not pass your
// email or match content to PostHog", and both store privacy forms are
// answered from that promise, so this is the last stop for every event.
//
// Two things leak without it:
// - Match URLs. An anonymous match is protected only by its URL, so a match
//   id in an analytics event is a key to that match. Paths keep their shape
//   (`/m/:id/overlay`) and lose the id, query string (a co-scorer `?wt=`
//   token) and hash.
// - Player names. Autocapture records the text of what was tapped, and on
//   / (setup) that is a recent-player chip. Text and attributes are masked in the
//   init config (`mask_all_text`, `mask_all_element_attributes`); this file
//   strips the href that autocapture adds regardless.
import type { CaptureResult } from 'posthog-js';

const DROPPED_KEY = /^(name|email|title)$/;
const EMAIL =
  /[\p{L}\p{M}\p{N}._+-]{1,64}(?:@|%40)[\p{L}\p{N}-]{1,63}(?:\.[\p{L}\p{N}-]{1,63})*\.\p{L}{2,}/giu;
const TOKEN = /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g;
const URL_OR_PATH = /^(?:[a-z][\w+.-]*:)?\//i;
const MATCH_PATH = /(\/[mdtc]\/)[^/?#]+/g;
const ELEMENT_HREF = /(?:attr__)?href="(?:\\.|[^"\\])*"/g;

// An error message can quote what the user typed (a player name in a
// validation error), so only these phrases are sent, never the message.
const KNOWN_MESSAGES = [
  'Failed to fetch dynamically imported module',
  'Importing a module script failed',
  'Failed to fetch',
  'Load failed',
  'NetworkError when attempting to fetch resource',
  'Cannot read properties of undefined',
  'Cannot read properties of null',
  'undefined is not an object',
  'null is not an object',
  'is not a function',
  'is not defined',
  'exceeded the quota',
  'ResizeObserver loop',
  'Script error',
];
export const WITHHELD_MESSAGE = '[message withheld]';

/** `/m/01J…?wt=x` → `/m/:id`. Also used for $pageview. */
export function scrubPath(value: string): string {
  return value.replace(/[?#][\s\S]*/, '').replace(MATCH_PATH, '$1:id');
}

function scrubString(value: string): string {
  const text = URL_OR_PATH.test(value) ? scrubPath(value) : value;
  return text.replace(EMAIL, '[email]').replace(TOKEN, '[token]');
}

function scrubValue(value: unknown): unknown {
  if (typeof value === 'string') return scrubString(value);
  if (Array.isArray(value)) return value.map(scrubValue);
  if (Object.prototype.toString.call(value) === '[object Object]') {
    return scrubRecord(value as Record<string, unknown>);
  }
  return value;
}

interface RawException {
  type?: unknown;
  value?: unknown;
  mechanism?: unknown;
  stacktrace?: { frames?: Record<string, unknown>[] };
}

function scrubException(exception: RawException) {
  const { type, value, mechanism, stacktrace } = exception;
  // Only frames in script files: a message can masquerade as a stack line.
  const frames = stacktrace?.frames?.flatMap((frame) => {
    const filename = scrubString(
      typeof frame.filename === 'string' ? frame.filename : ''
    );
    return /^[a-z][\w+.-]*:\/\/\S+\.m?js$/i.test(filename)
      ? [{ ...frame, filename }]
      : [];
  });
  return {
    type:
      typeof type === 'string' && /^[a-z][\w.]{0,60}$/i.test(type)
        ? type
        : 'Error',
    value:
      KNOWN_MESSAGES.find((known) => String(value).includes(known)) ??
      WITHHELD_MESSAGE,
    mechanism,
    ...(frames?.length ? { stacktrace: { type: 'raw', frames } } : {}),
  };
}

export function scrubRecord(record: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    // $elements is a deprecated copy of $elements_chain.
    if (DROPPED_KEY.test(key) || key === '$elements') continue;
    if (key === '$elements_chain') {
      out[key] = String(value).replace(ELEMENT_HREF, '');
    } else if (key === '$exception_list') {
      out[key] = Array.isArray(value) ? value.map(scrubException) : [];
    } else {
      out[key] = scrubValue(value);
    }
  }
  return out;
}

export function beforeSend(event: CaptureResult | null): CaptureResult | null {
  return (
    event && {
      ...event,
      properties: scrubRecord(event.properties),
      ...(event.$set ? { $set: scrubRecord(event.$set) } : {}),
      ...(event.$set_once ? { $set_once: scrubRecord(event.$set_once) } : {}),
    }
  );
}
