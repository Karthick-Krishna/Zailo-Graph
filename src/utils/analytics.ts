export type AnalyticsEventName =
  | 'tool_page_viewed'
  | 'file_uploaded'
  | 'conversion_started'
  | 'conversion_completed'
  | 'conversion_failed'
  | 'file_downloaded'
  | 'processing_abandoned';

export interface TelemetryEventRecord {
  event: AnalyticsEventName;
  toolId: string;
  category?: string;
  fileExt?: string;
  fileCount?: number;
  durationMs?: number;
  timestamp: number;
}

const sessionTelemetryLog: TelemetryEventRecord[] = [];

/**
 * Privacy-safe analytics tracker (Phase 7): logs only non-PII tool telemetry
 * and dispatches safely to Google Analytics 4 / dataLayer when configured.
 */
export function trackToolEvent(
  event: AnalyticsEventName,
  payload: Omit<TelemetryEventRecord, 'event' | 'timestamp'>
): void {
  const record: TelemetryEventRecord = {
    event,
    ...payload,
    timestamp: Date.now(),
  };

  sessionTelemetryLog.push(record);
  if (sessionTelemetryLog.length > 200) sessionTelemetryLog.shift();

  if (typeof window !== 'undefined') {
    const w = window as any;
    if (typeof w.gtag === 'function') {
      w.gtag('event', event, {
        tool_id: payload.toolId,
        tool_category: payload.category,
        file_extension: payload.fileExt,
        file_count: payload.fileCount,
        duration_ms: payload.durationMs,
      });
    }
    if (Array.isArray(w.dataLayer)) {
      w.dataLayer.push({ event, ...payload });
    }
  }
}

export function getTelemetrySummary(): {
  totalEvents: number;
  completedCount: number;
  failedCount: number;
  recentEvents: TelemetryEventRecord[];
} {
  return {
    totalEvents: sessionTelemetryLog.length,
    completedCount: sessionTelemetryLog.filter(e => e.event === 'conversion_completed').length,
    failedCount: sessionTelemetryLog.filter(e => e.event === 'conversion_failed').length,
    recentEvents: [...sessionTelemetryLog].slice(-25).reverse(),
  };
}
