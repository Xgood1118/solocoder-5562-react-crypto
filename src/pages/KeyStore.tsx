import { useState, useEffect, useCallback } from 'react';
import { Plus, Trash2, Key, Eye, Download, X } from 'lucide-react';
import Card from '@/components/Card';
import Button from '@/components/Button';
import Input from '@/components/Input';
import TextArea from '@/components/TextArea';
import Select from '@/components/Select';
import Badge from '@/components/Badge';
import { useKeyStore } from '@/hooks/useKeyStore';
import type { KeyRecord } from '@/db';

const KEY_TYPE_OPTIONS = [
  { value: 'symmetric', label: '对称密钥' },
  { value: 'public', label: '公钥' },
  { value: 'private', label: '私钥' },
];

export default function KeyStore() {
  const {
    namespaces,
    keys,
    loading,
    currentNamespace,
    getNamespaces,
    createNamespace,
    deleteNamespace,
    getKeys,
    saveEncryptedKey,
    getDecryptedKey,
    deleteKey,
    setCurrentNamespace,
  } = useKeyStore();

  const [newNsName, setNewNsName] = useState('');
  const [showNsInput, setShowNsInput] = useState(false);
  const [importModal, setImportModal] = useState(false);
  const [importPem, setImportPem] = useState('');
  const [importType, setImportType] = useState('symmetric');
  const [importAlias, setImportAlias] = useState('');
  const [detailKey, setDetailKey] = useState<KeyRecord | null>(null);
  const [decryptedKeyData, setDecryptedKeyData] = useState<string>('');
  const [isDecrypting, setIsDecrypting] = useState(false);

  useEffect(() => {
    getNamespaces();
  }, [getNamespaces]);

  useEffect(() => {
    if (currentNamespace) {
      getKeys(currentNamespace);
    }
  }, [currentNamespace, getKeys]);

  const handleCreateNs = async () => {
    if (!newNsName.trim()) return;
    const ns = await createNamespace(newNsName.trim());
    setNewNsName('');
    setShowNsInput(false);
    setCurrentNamespace(ns.id);
  };

  const handleDeleteNs = async (id: string) => {
    await deleteNamespace(id);
  };

  const handleImport = async () => {
    if (!importPem.trim() || !importAlias.trim() || !currentNamespace) return;
    const encoder = new TextEncoder();
    const keyData = encoder.encode(importPem);
    await saveEncryptedKey({
      namespaceId: currentNamespace,
      alias: importAlias.trim(),
      type: importType,
      algorithm: 'PEM',
      keyData,
    });
    setImportPem('');
    setImportAlias('');
    setImportType('symmetric');
    setImportModal(false);
  };

  const handleExport = useCallback(
    async (key: KeyRecord) => {
      try {
        const keyData = await getDecryptedKey(key.id);
        const pem = new TextDecoder().decode(keyData);
        const blob = new Blob([pem], { type: 'application/x-pem-file' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${key.alias}.pem`;
        a.click();
        URL.revokeObjectURL(url);
      } catch (err) {
        console.error('Export failed:', err);
      }
    },
    [getDecryptedKey],
  );

  const handleViewDetail = useCallback(
    async (key: KeyRecord) => {
      setDetailKey(key);
      setDecryptedKeyData('');
      setIsDecrypting(true);
      try {
        const keyData = await getDecryptedKey(key.id);
        const decoded = new TextDecoder().decode(keyData);
        setDecryptedKeyData(decoded);
      } catch (err) {
        console.error('Failed to decrypt key:', err);
        setDecryptedKeyData('解密失败：' + (err as Error).message);
      } finally {
        setIsDecrypting(false);
      }
    },
    [getDecryptedKey],
  );

  const activeNs = namespaces.find((ns) => ns.id === currentNamespace);

  const typeBadgeVariant = (type: string): 'success' | 'info' | 'warning' => {
    if (type === 'private') return 'error' as 'success';
    if (type === 'public') return 'info';
    return 'success';
  };

  return (
    <div className="mx-auto flex max-w-7xl gap-6 p-6" style={{ minHeight: 'calc(100vh - 80px)' }}>
      <div className="w-64 shrink-0 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-text-primary">命名空间</h2>
          <button
            onClick={() => setShowNsInput(!showNsInput)}
            className="rounded p-1 text-text-secondary transition-colors hover:text-neon hover:bg-neon/10"
          >
            <Plus size={18} />
          </button>
        </div>

        {showNsInput && (
          <div className="flex gap-2">
            <Input
              value={newNsName}
              onChange={(e) => setNewNsName(e.target.value)}
              placeholder="命名空间名称"
              className="flex-1"
              onKeyDown={(e) => e.key === 'Enter' && handleCreateNs()}
            />
            <Button size="sm" onClick={handleCreateNs}>
              确定
            </Button>
          </div>
        )}

        <div className="space-y-1">
          {namespaces.map((ns) => {
            const isActive = ns.id === currentNamespace;
            const keyCount = ns.id === currentNamespace ? keys.length : 0;
            return (
              <div
                key={ns.id}
                onClick={() => setCurrentNamespace(ns.id)}
                className={`flex cursor-pointer items-center justify-between rounded-md px-3 py-2 transition-colors ${
                  isActive
                    ? 'bg-neon/10 border border-neon/30 text-neon'
                    : 'text-text-secondary hover:bg-surface hover:text-text-primary'
                }`}
              >
                <span className="truncate text-sm font-medium">{ns.name}</span>
                <div className="flex items-center gap-2">
                  <Badge variant={isActive ? 'success' : 'info'}>{keyCount}</Badge>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteNs(ns.id);
                    }}
                    className="rounded p-1 text-text-secondary transition-colors hover:text-danger hover:bg-danger/10"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex-1 space-y-4">
        {activeNs ? (
          <>
            <div className="flex items-center justify-between">
              <h1 className="text-xl font-bold text-text-primary">{activeNs.name}</h1>
              <Button variant="secondary" size="sm" onClick={() => setImportModal(true)}>
                <Key size={14} />
                导入密钥
              </Button>
            </div>

            {loading ? (
              <div className="py-8 text-center text-text-secondary">加载中...</div>
            ) : keys.length === 0 ? (
              <Card>
                <div className="py-8 text-center text-text-secondary">
                  此命名空间暂无密钥，点击"导入密钥"开始
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {keys.map((key) => (
                  <Card key={key.id} glow>
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-medium text-text-primary">{key.alias}</div>
                          <div className="mt-1 flex items-center gap-2">
                            <Badge variant={typeBadgeVariant(key.type)}>{key.type}</Badge>
                            <span className="text-xs text-text-secondary">{key.algorithm}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-xs text-text-secondary">
                        {new Date(key.createdAt).toLocaleDateString()}
                      </div>
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm" onClick={() => handleViewDetail(key)}>
                          <Eye size={12} /> 详情
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleExport(key)}>
                          <Download size={12} /> 导出
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteKey(key.id)}
                          className="text-danger hover:text-danger"
                        >
                          <Trash2 size={12} /> 删除
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </>
        ) : (
          <Card>
            <div className="py-16 text-center text-text-secondary">
              <Key size={48} className="mx-auto mb-4 opacity-30" />
              <p>请选择或创建一个命名空间</p>
            </div>
          </Card>
        )}
      </div>

      {importModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="w-full max-w-lg rounded-lg border border-border-custom bg-surface p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-text-primary">导入密钥</h2>
              <button onClick={() => setImportModal(false)} className="text-text-secondary hover:text-text-primary">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-4">
              <TextArea
                value={importPem}
                onChange={(e) => setImportPem(e.target.value)}
                placeholder="粘贴 PEM 格式密钥..."
              />
              <Select options={KEY_TYPE_OPTIONS} value={importType} onChange={setImportType} />
              <Input
                label="别名"
                value={importAlias}
                onChange={(e) => setImportAlias(e.target.value)}
                placeholder="输入密钥别名"
              />
              <div className="flex justify-end gap-3">
                <Button variant="ghost" onClick={() => setImportModal(false)}>
                  取消
                </Button>
                <Button onClick={handleImport} disabled={!importPem.trim() || !importAlias.trim()}>
                  保存
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {detailKey && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="w-full max-w-lg rounded-lg border border-border-custom bg-surface p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-text-primary">密钥详情</h2>
              <button onClick={() => setDetailKey(null)} className="text-text-secondary hover:text-text-primary">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-3">
              {[
                ['别名', detailKey.alias],
                ['类型', detailKey.type],
                ['算法', detailKey.algorithm],
                ['创建时间', new Date(detailKey.createdAt).toLocaleString()],
                ['更新时间', new Date(detailKey.updatedAt).toLocaleString()],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between border-b border-border-custom/50 pb-2">
                  <span className="text-sm text-text-secondary">{label}</span>
                  <span className="font-mono text-sm text-text-primary">{value}</span>
                </div>
              ))}
              <div>
                <span className="text-sm text-text-secondary">密钥数据 (已解密)</span>
                <pre className="mt-1 max-h-40 overflow-auto rounded bg-surface-input p-2 font-mono text-xs text-text-primary">
                  {isDecrypting ? '解密中...' : decryptedKeyData}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
