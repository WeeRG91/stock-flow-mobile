export interface ApiProblemMetadata {
  readonly validationErrors?: Readonly<Record<string, readonly string[]>>;
  readonly traceId?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseProblemDetails(value: unknown): ApiProblemMetadata {
  if (!isRecord(value)) {
    return {};
  }

  const metadata: {
    validationErrors?: Readonly<Record<string, readonly string[]>>;
    traceId?: string;
  } = {};

  if (typeof value.traceId === 'string' && value.traceId.trim() !== '' && value.traceId.length <= 200) {
    metadata.traceId = value.traceId;
  }

  if (isRecord(value.errors)) {
    const entries = Object.entries(value.errors)
      .slice(0, 50)
      .filter(
        (entry): entry is [string, string[]] =>
          entry[0].length > 0 &&
          entry[0].length <= 200 &&
          Array.isArray(entry[1]) &&
          entry[1].length > 0 &&
          entry[1].length <= 10 &&
          entry[1].every(
            (message: unknown) => typeof message === 'string' && message.trim() !== '' && message.length <= 500,
          ),
      );

    if (entries.length > 0) {
      metadata.validationErrors = Object.fromEntries(entries);
    }
  }

  return metadata;
}
