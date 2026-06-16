import { useState, useCallback } from 'react';
import Card from '@/components/Card';
import Button from '@/components/Button';
import Input from '@/components/Input';
import TextArea from '@/components/TextArea';
import Select from '@/components/Select';
import CodeBlock from '@/components/CodeBlock';
import Badge from '@/components/Badge';
import {
  generateRSAKeyPair,
  exportPublicKeyPEM,
  exportPrivateKeyPEM,
  exportEncryptedPrivateKeyPEM,
  importPublicKeyPEM,
  importPrivateKeyPEM,
  type RSAKeySize,
} from '@/crypto/rsa';
import { useCryptoOperation } from '@/hooks/useCryptoOperation';
import { useKeyStore } from '@/hooks/useKeyStore';
import { textToBytes } from '@/crypto/encoding';

const KEY_SIZES: RSAKeySize[] = [1024, 2048, 4096];

const IMPORT_TYPE_OPTIONS = [
  { value: 'public', label: 'Public Key' },
  { value: 'private', label: 'Private Key' },
];

export default function RSAKeys() {
  const [keySize, setKeySize] = useState<RSAKeySize>(2048);
  const [publicPEM, setPublicPEM] = useState('');
  const [privatePEM, setPrivatePEM] = useState('');
  const [encryptPassword, setEncryptPassword] = useState('');
  const [importPEM, setImportPEM] = useState('');
  const [importType, setImportType] = useState('public');
  const [importAlias, setImportAlias] = useState('');
  const [saveAlias, setSaveAlias] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  const generateOp = useCryptoOperation<{ publicKey: string; privateKey: string }>();
  const exportEncryptedOp = useCryptoOperation<string>();
  const importOp = useCryptoOperation<CryptoKey>();
  const saveOp = useCryptoOperation<void>();

  const { saveEncryptedKey, currentNamespace, getNamespaces, namespaces } = useKeyStore();

  const ensureNamespace = useCallback(async () => {
    if (namespaces.length === 0) {
      await getNamespaces();
    }
  }, [namespaces.length, getNamespaces]);

  const handleGenerate = useCallback(async () => {
    await generateOp.execute(
      async () => {
        const keyPair = await generateRSAKeyPair(keySize);
        const pub = await exportPublicKeyPEM(keyPair.publicKey);
        const priv = await exportPrivateKeyPEM(keyPair.privateKey);
        setPublicPEM(pub);
        setPrivatePEM(priv);
        return { publicKey: pub, privateKey: priv };
      },
      { operation: 'keygen', algorithm: `RSA-${keySize}`, inputSummary: `Key size: ${keySize}` },
    );
  }, [keySize, generateOp]);

  const handleExportPublic = useCallback(() => {
    if (!publicPEM) return;
    const blob = new Blob([publicPEM], { type: 'application/x-pem-file' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'public_key.pem';
    a.click();
    URL.revokeObjectURL(url);
  }, [publicPEM]);

  const handleExportPrivate = useCallback(() => {
    if (!privatePEM) return;
    const blob = new Blob([privatePEM], { type: 'application/x-pem-file' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'private_key.pem';
    a.click();
    URL.revokeObjectURL(url);
  }, [privatePEM]);

  const handleExportEncrypted = useCallback(async () => {
    if (!privatePEM || !encryptPassword) return;
    await exportEncryptedOp.execute(
      async () => {
        const key = await importPrivateKeyPEM(privatePEM);
        const encrypted = await exportEncryptedPrivateKeyPEM(key, encryptPassword);
        const blob = new Blob([encrypted], { type: 'application/x-pem-file' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'encrypted_private_key.pem';
        a.click();
        URL.revokeObjectURL(url);
        return encrypted;
      },
      { operation: 'export', algorithm: `RSA-${keySize}-AES256-GCM`, inputSummary: 'Encrypted private key export' },
    );
  }, [privatePEM, encryptPassword, keySize, exportEncryptedOp]);

  const handleSaveToKeystore = useCallback(async () => {
    if (!publicPEM || !privatePEM || !saveAlias.trim()) return;
    await ensureNamespace();
    
    const targetNamespace = currentNamespace || namespaces[0]?.id;
    if (!targetNamespace) return;
    
    await saveOp.execute(
      async () => {
        const pubData = textToBytes(publicPEM);
        const privData = textToBytes(privatePEM);
        
        await saveEncryptedKey({
          namespaceId: targetNamespace,
          alias: `${saveAlias.trim()} (公钥)`,
          type: 'rsa-public',
          algorithm: `RSA-${keySize}-OAEP`,
          keyData: pubData,
        });
        
        await saveEncryptedKey({
          namespaceId: targetNamespace,
          alias: `${saveAlias.trim()} (私钥)`,
          type: 'rsa-private',
          algorithm: `RSA-${keySize}-OAEP`,
          keyData: privData,
        });
        
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      },
      {
        operation: 'keygen',
        algorithm: `RSA-${keySize}`,
        inputSummary: `Save key pair to keystore: ${saveAlias}`,
      },
    );
  }, [publicPEM, privatePEM, saveAlias, currentNamespace, namespaces, keySize, saveEncryptedKey, ensureNamespace, saveOp]);

  const handleImport = useCallback(async () => {
    if (!importPEM || !currentNamespace) return;
    await importOp.execute(
      async () => {
        const key =
          importType === 'public'
            ? await importPublicKeyPEM(importPEM)
            : await importPrivateKeyPEM(importPEM);
        const alias = importAlias || (importType === 'public' ? 'Imported Public Key' : 'Imported Private Key');
        const keyType = importType === 'public' ? 'rsa-public' : 'rsa-private';
        const keyData = textToBytes(importPEM);
        
        await saveEncryptedKey({
          namespaceId: currentNamespace,
          alias,
          type: keyType,
          algorithm: 'RSA-OAEP',
          keyData,
        });
        setImportPEM('');
        setImportAlias('');
        return key;
      },
      {
        operation: 'import',
        algorithm: 'RSA-OAEP',
        inputSummary: `Import ${importType} key`,
      },
    );
  }, [importPEM, importType, importAlias, currentNamespace, saveEncryptedKey, importOp]);

  const handleFileDrop = useCallback((content: string) => {
    setImportPEM(content);
  }, []);

  return (
    <div className="space-y-6">
      <Card title="生成 RSA 密钥对">
        <div className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-text-secondary">密钥长度</label>
            <div className="flex gap-2">
              {KEY_SIZES.map((size) => (
                <button
                  key={size}
                  onClick={() => setKeySize(size)}
                  className={`rounded-md px-4 py-2 text-sm font-medium transition-all duration-200 ${
                    keySize === size
                      ? 'bg-neon text-bg shadow-[0_0_12px_rgba(0,255,136,0.4)]'
                      : 'border border-border-custom bg-surface text-text-secondary hover:text-text-primary hover:border-neon/30'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <Button
            size="lg"
            onClick={handleGenerate}
            disabled={generateOp.loading}
            className="w-full"
          >
            {generateOp.loading && (
              <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-bg border-t-transparent" />
            )}
            {generateOp.loading ? '生成中...' : '生成密钥对'}
          </Button>

          {generateOp.error && (
            <p className="text-sm text-danger">{generateOp.error}</p>
          )}
        </div>
      </Card>

      {(publicPEM || privatePEM) && (
        <Card title="密钥对结果">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-text-secondary">公钥 (PEM)</label>
              <CodeBlock value={publicPEM} />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-text-secondary">私钥 (PEM)</label>
              <CodeBlock value={privatePEM} />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={handleExportPublic} disabled={!publicPEM}>
              导出公钥 PEM
            </Button>
            <Button variant="secondary" onClick={handleExportPrivate} disabled={!privatePEM}>
              导出私钥 PEM
            </Button>
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <Input
              label="加密密码"
              type="password"
              value={encryptPassword}
              onChange={(e) => setEncryptPassword(e.target.value)}
              placeholder="输入密码以加密私钥"
              className="flex-1 min-w-[200px]"
            />
            <Button
              variant="danger"
              onClick={handleExportEncrypted}
              disabled={!privatePEM || !encryptPassword || exportEncryptedOp.loading}
            >
              {exportEncryptedOp.loading ? '加密中...' : '导出加密私钥 PEM'}
            </Button>
          </div>
          {exportEncryptedOp.error && (
            <p className="mt-2 text-sm text-danger">{exportEncryptedOp.error}</p>
          )}

          <div className="mt-6 pt-4 border-t border-border-custom">
            <h3 className="text-sm font-medium text-text-primary mb-3">保存到密钥库</h3>
            <div className="flex flex-wrap items-end gap-3">
              <Input
                label="密钥别名"
                value={saveAlias}
                onChange={(e) => setSaveAlias(e.target.value)}
                placeholder="为密钥对命名"
                className="flex-1 min-w-[200px]"
              />
              <Button
                onClick={handleSaveToKeystore}
                disabled={!publicPEM || !privatePEM || !saveAlias.trim() || saveOp.loading}
              >
                {saveOp.loading ? '保存中...' : '保存到密钥库'}
              </Button>
            </div>
            {saveSuccess && (
              <Badge variant="success" className="mt-3">
                ✓ 密钥对已保存到密钥库
              </Badge>
            )}
            {saveOp.error && (
              <p className="mt-2 text-sm text-danger">{saveOp.error}</p>
            )}
          </div>
        </Card>
      )}

      <Card title="导入密钥">
        <div className="space-y-4">
          <Input
            label="别名"
            value={importAlias}
            onChange={(e) => setImportAlias(e.target.value)}
            placeholder="为导入的密钥命名（可选）"
          />

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-secondary">导入类型</label>
            <Select
              options={IMPORT_TYPE_OPTIONS}
              value={importType}
              onChange={setImportType}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-secondary">PEM 内容</label>
            <TextArea
              value={importPEM}
              onChange={(e) => setImportPEM(e.target.value)}
              onFileDrop={handleFileDrop}
              placeholder="粘贴 PEM 内容或拖放 .pem 文件..."
              rows={6}
            />
          </div>

          <Button
            onClick={handleImport}
            disabled={!importPEM || importOp.loading}
            className="w-full"
          >
            {importOp.loading ? '导入中...' : '导入密钥'}
          </Button>

          {importOp.error && (
            <p className="text-sm text-danger">{importOp.error}</p>
          )}
          {importOp.result && (
            <p className="text-sm text-neon">密钥导入成功</p>
          )}
        </div>
      </Card>
    </div>
  );
}
