import { useState, useCallback } from 'react';
import { logAudit, type OperationType } from '@/db/audit';

interface AuditParams {
  operation: OperationType;
  algorithm: string;
  inputSummary: string;
}

export function useCryptoOperation<T = unknown>() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<T | null>(null);

  const execute = useCallback(
    async (operation: () => Promise<T>, auditParams: AuditParams) => {
      setLoading(true);
      setError(null);
      setResult(null);
      try {
        const value = await operation();
        setResult(value);
        await logAudit({
          ...auditParams,
          resultStatus: 'success',
        });
        return value;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setError(message);
        await logAudit({
          ...auditParams,
          resultStatus: 'failure',
          errorMessage: message,
        });
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const reset = useCallback(() => {
    setLoading(false);
    setError(null);
    setResult(null);
  }, []);

  return { execute, loading, error, result, reset };
}
