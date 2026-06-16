import { useState, useEffect, useCallback } from 'react';
import { Download, Trash2 } from 'lucide-react';
import Card from '@/components/Card';
import Button from '@/components/Button';
import Select from '@/components/Select';
import Badge from '@/components/Badge';
import { getAuditEntries, exportAuditLog } from '@/db/audit';
import { clearAuditEntries } from '@/db';
import type { AuditEntry, OperationType } from '@/db';

const OPERATION_OPTIONS = [
  { value: '', label: '全部操作' },
  { value: 'encrypt', label: '加密' },
  { value: 'decrypt', label: '解密' },
  { value: 'sign', label: '签名' },
  { value: 'verify', label: '验证' },
  { value: 'hash', label: '哈希' },
  { value: 'keygen', label: '密钥生成' },
  { value: 'import', label: '导入' },
  { value: 'export', label: '导出' },
  { value: 'certgen', label: '证书生成' },
  { value: 'lock', label: '锁定' },
  { value: 'unlock', label: '解锁' },
];

const STATUS_OPTIONS = [
  { value: '', label: '全部状态' },
  { value: 'success', label: '成功' },
  { value: 'failure', label: '失败' },
];

const PAGE_SIZE = 20;

const opBadgeVariant = (op: OperationType): 'success' | 'error' | 'warning' | 'info' => {
  const map: Partial<Record<OperationType, 'success' | 'error' | 'warning' | 'info'>> = {
    encrypt: 'info',
    decrypt: 'info',
    sign: 'success',
    verify: 'success',
    hash: 'warning',
    keygen: 'info',
    import: 'warning',
    export: 'warning',
    certgen: 'success',
    lock: 'error',
    unlock: 'success',
  };
  return map[op] || 'info';
};

const opLabel = (op: OperationType): string => {
  const map: Partial<Record<OperationType, string>> = {
    encrypt: '加密',
    decrypt: '解密',
    sign: '签名',
    verify: '验证',
    hash: '哈希',
    keygen: '密钥生成',
    import: '导入',
    export: '导出',
    certgen: '证书生成',
    lock: '锁定',
    unlock: '解锁',
  };
  return map[op] || op;
};

export default function Audit() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [operation, setOperation] = useState('');
  const [status, setStatus] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getAuditEntries({
        operation: (operation || undefined) as OperationType | undefined,
        status: (status || undefined) as 'success' | 'failure' | undefined,
        startDate: dateFrom ? new Date(dateFrom).getTime() : undefined,
        endDate: dateTo ? new Date(dateTo + 'T23:59:59').getTime() : undefined,
      });
      result.sort((a, b) => b.timestamp - a.timestamp);
      setEntries(result);
      setPage(1);
    } finally {
      setLoading(false);
    }
  }, [operation, status, dateFrom, dateTo]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const handleExport = async (format: 'json' | 'csv') => {
    const content = await exportAuditLog(format);
    const blob = new Blob([content], {
      type: format === 'json' ? 'application/json' : 'text/csv',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-log.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = async () => {
    await clearAuditEntries();
    setEntries([]);
    setShowClearConfirm(false);
  };

  const totalPages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const paged = entries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <h1 className="text-2xl font-bold text-text-primary">审计日志</h1>

      <Card>
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-40">
            <label className="mb-1.5 block text-sm font-medium text-text-secondary">操作类型</label>
            <Select options={OPERATION_OPTIONS} value={operation} onChange={setOperation} />
          </div>
          <div className="w-36">
            <label className="mb-1.5 block text-sm font-medium text-text-secondary">状态</label>
            <Select options={STATUS_OPTIONS} value={status} onChange={setStatus} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-secondary">开始日期</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-md border border-border-custom bg-surface-input px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-neon"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-secondary">结束日期</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-md border border-border-custom bg-surface-input px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-neon"
            />
          </div>
        </div>
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <span className="text-sm text-text-secondary">
            共 {entries.length} 条记录
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => handleExport('json')}>
              <Download size={14} /> JSON
            </Button>
            <Button variant="ghost" size="sm" onClick={() => handleExport('csv')}>
              <Download size={14} /> CSV
            </Button>
            {showClearConfirm ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-danger">确认清空？</span>
                <Button variant="danger" size="sm" onClick={handleClear}>
                  确认
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setShowClearConfirm(false)}>
                  取消
                </Button>
              </div>
            ) : (
              <Button variant="danger" size="sm" onClick={() => setShowClearConfirm(true)}>
                <Trash2 size={14} /> 清空全部
              </Button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-text-secondary">加载中...</div>
        ) : paged.length === 0 ? (
          <div className="py-8 text-center text-text-secondary">暂无审计记录</div>
        ) : (
          <>
            <div className="overflow-auto rounded-md border border-border-custom">
              <table className="w-full text-sm">
                <thead className="bg-surface">
                  <tr className="border-b border-border-custom">
                    <th className="px-4 py-3 text-left text-text-secondary">时间</th>
                    <th className="px-4 py-3 text-left text-text-secondary">操作</th>
                    <th className="px-4 py-3 text-left text-text-secondary">算法</th>
                    <th className="px-4 py-3 text-left text-text-secondary">输入摘要</th>
                    <th className="px-4 py-3 text-left text-text-secondary">状态</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((entry) => (
                    <tr
                      key={entry.id}
                      className="border-b border-border-custom/50 hover:bg-surface-input/50"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-text-secondary">
                        {new Date(entry.timestamp).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={opBadgeVariant(entry.operation)}>
                          {opLabel(entry.operation)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-text-primary">
                        {entry.algorithm}
                      </td>
                      <td className="max-w-[300px] truncate px-4 py-3 text-text-primary">
                        {entry.inputSummary}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={entry.resultStatus === 'success' ? 'success' : 'error'}>
                          {entry.resultStatus === 'success' ? '成功' : '失败'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="mt-4 flex items-center justify-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  上一页
                </Button>
                <span className="text-sm text-text-secondary">
                  {page} / {totalPages}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page === totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  下一页
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
