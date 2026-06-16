import {
  addAuditEntry,
  getAuditEntries as getAllAuditEntries,
  type AuditEntry,
  type OperationType,
} from './index';

export type { OperationType, AuditEntry };

interface LogAuditParams {
  operation: OperationType;
  algorithm: string;
  inputSummary: string;
  resultStatus: 'success' | 'failure';
  errorMessage?: string;
}

export async function logAudit(params: LogAuditParams): Promise<void> {
  const entry: AuditEntry = {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    operation: params.operation,
    algorithm: params.algorithm,
    inputSummary: params.inputSummary,
    resultStatus: params.resultStatus,
    ...(params.errorMessage ? { errorMessage: params.errorMessage } : {}),
  };
  await addAuditEntry(entry);
}

interface AuditFilter {
  operation?: OperationType;
  startDate?: number;
  endDate?: number;
  status?: 'success' | 'failure';
}

export async function getAuditEntries(filter?: AuditFilter): Promise<AuditEntry[]> {
  const all = await getAllAuditEntries();
  if (!filter) return all;

  return all.filter((entry) => {
    if (filter.operation && entry.operation !== filter.operation) return false;
    if (filter.startDate && entry.timestamp < filter.startDate) return false;
    if (filter.endDate && entry.timestamp > filter.endDate) return false;
    if (filter.status && entry.resultStatus !== filter.status) return false;
    return true;
  });
}

export async function exportAuditLog(format: 'json' | 'csv' = 'json'): Promise<string> {
  const entries = await getAllAuditEntries();

  if (format === 'csv') {
    const header = 'id,timestamp,operation,algorithm,inputSummary,resultStatus,errorMessage';
    const rows = entries.map((e) =>
      [
        e.id,
        e.timestamp,
        e.operation,
        e.algorithm,
        `"${e.inputSummary.replace(/"/g, '""')}"`,
        e.resultStatus,
        e.errorMessage ? `"${e.errorMessage.replace(/"/g, '""')}"` : '',
      ].join(',')
    );
    return [header, ...rows].join('\n');
  }

  return JSON.stringify(entries, null, 2);
}
