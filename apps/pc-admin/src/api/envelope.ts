/** Gateway success envelope; local mocks may still return raw payloads. */
interface ApiSuccessEnvelope {
  code: 0;
  message: string;
  data: unknown;
  traceId: string;
}

function isSuccessEnvelope(payload: unknown): payload is ApiSuccessEnvelope {
  if (typeof payload !== 'object' || payload === null) return false;
  const record = payload as Record<string, unknown>;
  return record.code === 0 && 'data' in record && typeof record.traceId === 'string';
}

export function unwrapApiData(payload: unknown): unknown {
  return isSuccessEnvelope(payload) ? payload.data : payload;
}
