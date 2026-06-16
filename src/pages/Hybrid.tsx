import { useState, useCallback, useRef } from 'react';
import Tabs from '@/components/Tabs';
import Card from '@/components/Card';
import Button from '@/components/Button';
import TextArea from '@/components/TextArea';
import CodeBlock from '@/components/CodeBlock';
import Badge from '@/components/Badge';
import ProgressBar from '@/components/ProgressBar';
import Select from '@/components/Select';
import { hybridEncrypt, hybridDecrypt, type HybridEncryptResult } from '@/crypto/hybrid';
import { importPublicKeyPEM, importPrivateKeyPEM } from '@/crypto/rsa';
import { bytesToHex, hexToBytes, bytesToText } from '@/crypto/encoding';
import { useCryptoOperation } from '@/hooks/useCryptoOperation';
import { useDragDrop } from '@/hooks/useDragDrop';
import { useKeyStore } from '@/hooks/useKeyStore';
import { cn } from '@/lib/utils';

const TABS = [
  { id: 'encrypt', label: 'Encrypt' },
  { id: 'decrypt', label: 'Decrypt' },
];

function downloadBlob(data: Uint8Array, filename: string) {
  const blob = new Blob([data]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function DropZone({
  isDragging,
  ref,
  onClick,
  children,
  hasFile,
}: {
  isDragging: boolean;
  ref: React.RefObject<HTMLDivElement>;
  onClick: () => void;
  children: React.ReactNode;
  hasFile: boolean;
}) {
  return (
    <div
      ref={ref}
      onClick={onClick}
      className={cn(
        'flex min-h-[160px] cursor-pointer items-center justify-center rounded-lg border-2 border-dashed transition-all duration-200',
        isDragging
          ? 'border-neon bg-neon/5 shadow-[0_0_12px_rgba(0,255,136,0.2)]'
          : 'border-border-custom hover:border-neon/50',
        hasFile && 'border-neon/40',
      )}
    >
      {children}
    </div>
  );
}

function EncryptTab() {
  const [publicKeyPem, setPublicKeyPem] = useState('');
  const [textInput, setTextInput] = useState('');
  const [progress, setProgress] = useState(0);
  const [encryptResult, setEncryptResult] = useState<HybridEncryptResult | null>(null);
  const [keySource, setKeySource] = useState<'paste' | 'keystore'>('paste');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { ref: dropRef, isDragging, files, clearFiles } = useDragDrop();
  const { execute, loading, error, reset } = useCryptoOperation<HybridEncryptResult>();
  const { keys, getNamespaces, getKeys, namespaces, getDecryptedKey } = useKeyStore();

  const handleEncrypt = useCallback(async () => {
    if (!publicKeyPem) return;
    let data: Uint8Array;
    if (files.length > 0) {
      const buffer = await files[0].arrayBuffer();
      data = new Uint8Array(buffer);
    } else if (textInput) {
      data = new TextEncoder().encode(textInput);
    } else {
      return;
    }

    setProgress(10);
    const pubKey = await importPublicKeyPEM(publicKeyPem);
    setProgress(30);

    const result = await execute(
      async () => {
        setProgress(50);
        const res = await hybridEncrypt(data, pubKey);
        setProgress(90);
        return res;
      },
      { operation: 'encrypt', algorithm: 'RSA-OAEP+AES-256-GCM', inputSummary: `${data.length} bytes` },
    );

    setProgress(100);
    if (result) setEncryptResult(result);
  }, [publicKeyPem, files, textInput, execute]);

  const handleDownload = useCallback(() => {
    if (!encryptResult) return;
    const fileName = files.length > 0
      ? `${files[0].name}.enc`
      : 'encrypted.bin';
    downloadBlob(encryptResult.encryptedData, fileName);
  }, [encryptResult, files]);

  const handleKeystoreLoad = useCallback(async () => {
    if (namespaces.length === 0) await getNamespaces();
    if (keys.length === 0 && namespaces.length > 0) {
      await getKeys(namespaces[0].id);
    }
  }, [namespaces, keys, getNamespaces, getKeys]);

  const rsaKeys = keys.filter((k) => k.type === 'rsa-public');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <label className="text-sm font-medium text-text-secondary">RSA Public Key</label>
          <div className="flex gap-1">
            <button
              onClick={() => setKeySource('paste')}
              className={cn(
                'rounded px-2 py-0.5 text-xs transition-colors',
                keySource === 'paste' ? 'bg-neon/20 text-neon' : 'text-text-secondary hover:text-text-primary',
              )}
            >
              Paste PEM
            </button>
            <button
              onClick={() => { setKeySource('keystore'); handleKeystoreLoad(); }}
              className={cn(
                'rounded px-2 py-0.5 text-xs transition-colors',
                keySource === 'keystore' ? 'bg-neon/20 text-neon' : 'text-text-secondary hover:text-text-primary',
              )}
            >
              From Keystore
            </button>
          </div>
        </div>
        {keySource === 'paste' ? (
          <TextArea
            placeholder="Paste RSA public key PEM..."
            value={publicKeyPem}
            onChange={(e) => { setPublicKeyPem(e.target.value); reset(); }}
          />
        ) : (
          <Select
            options={[
              { value: '', label: 'Select a key...' },
              ...rsaKeys.map((k) => ({ value: k.alias, label: k.alias })),
            ]}
            value=""
            onChange={async (alias) => {
              const key = rsaKeys.find((k) => k.alias === alias);
              if (key) {
                try {
                  const pemData = await getDecryptedKey(key.id);
                  setPublicKeyPem(bytesToText(pemData));
                  reset();
                } catch (err) {
                  console.error('Failed to load key:', err);
                }
              }
            }}
          />
        )}
      </div>

      <DropZone
        ref={dropRef as React.RefObject<HTMLDivElement>}
        isDragging={isDragging}
        onClick={() => fileInputRef.current?.click()}
        hasFile={files.length > 0}
      >
        <div className="flex flex-col items-center gap-2 text-text-secondary">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <span className="text-sm">
            {files.length > 0 ? files[0].name : 'Drag & drop a file or click to browse'}
          </span>
        </div>
        <input ref={fileInputRef} type="file" className="hidden" />
      </DropZone>

      <div className="flex items-center gap-3 text-text-secondary">
        <span className="text-sm">— or enter text —</span>
      </div>

      <TextArea
        placeholder="Enter text to encrypt..."
        value={textInput}
        onChange={(e) => { setTextInput(e.target.value); clearFiles(); reset(); }}
      />

      <Button onClick={handleEncrypt} disabled={loading || !publicKeyPem || (!files.length && !textInput)}>
        {loading ? 'Encrypting...' : 'Encrypt'}
      </Button>

      {(loading || progress > 0) && progress < 100 && (
        <ProgressBar value={progress} animated />
      )}

      {error && <Badge variant="error">{error}</Badge>}

      {encryptResult && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-text-secondary">Encrypted AES Key (HEX)</label>
            <CodeBlock value={bytesToHex(encryptResult.encryptedKey)} />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-text-secondary">IV (HEX)</label>
            <CodeBlock value={bytesToHex(encryptResult.iv)} />
          </div>
          <Button variant="secondary" onClick={handleDownload}>
            Download Encrypted File
          </Button>
        </div>
      )}
    </div>
  );
}

function DecryptTab() {
  const [privateKeyPem, setPrivateKeyPem] = useState('');
  const [encryptedKeyHex, setEncryptedKeyHex] = useState('');
  const [ivHex, setIvHex] = useState('');
  const [progress, setProgress] = useState(0);
  const [decryptedData, setDecryptedData] = useState<Uint8Array | null>(null);
  const [decryptedFileName, setDecryptedFileName] = useState('');
  const [keySource, setKeySource] = useState<'paste' | 'keystore'>('paste');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { ref: dropRef, isDragging, files } = useDragDrop();
  const { execute, loading, error, reset } = useCryptoOperation<Uint8Array>();
  const { keys, getNamespaces, getKeys, namespaces, getDecryptedKey } = useKeyStore();

  const handleDecrypt = useCallback(async () => {
    if (!privateKeyPem || !encryptedKeyHex || !ivHex || files.length === 0) return;

    setProgress(10);
    const privKey = await importPrivateKeyPEM(privateKeyPem);
    setProgress(30);

    const fileBuffer = await files[0].arrayBuffer();
    const encryptedData = new Uint8Array(fileBuffer);
    const encryptedKey = hexToBytes(encryptedKeyHex);
    const iv = hexToBytes(ivHex);
    const tag = new Uint8Array(16);

    const hybridInput: HybridEncryptResult = {
      encryptedData,
      encryptedKey,
      iv,
      tag,
      salt: new Uint8Array(16),
    };

    setProgress(50);
    const result = await execute(
      async () => {
        const res = await hybridDecrypt(hybridInput, privKey);
        setProgress(90);
        return res;
      },
      { operation: 'decrypt', algorithm: 'RSA-OAEP+AES-256-GCM', inputSummary: `${encryptedData.length} bytes` },
    );

    setProgress(100);
    if (result) {
      setDecryptedData(result);
      setDecryptedFileName(files[0].name.replace(/\.enc$/, ''));
    }
  }, [privateKeyPem, encryptedKeyHex, ivHex, files, execute]);

  const handleDownload = useCallback(() => {
    if (!decryptedData) return;
    downloadBlob(decryptedData, decryptedFileName || 'decrypted.bin');
  }, [decryptedData, decryptedFileName]);

  const handleKeystoreLoad = useCallback(async () => {
    if (namespaces.length === 0) await getNamespaces();
    if (keys.length === 0 && namespaces.length > 0) {
      await getKeys(namespaces[0].id);
    }
  }, [namespaces, keys, getNamespaces, getKeys]);

  const rsaKeys = keys.filter((k) => k.type === 'rsa-private');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <label className="text-sm font-medium text-text-secondary">RSA Private Key</label>
          <div className="flex gap-1">
            <button
              onClick={() => setKeySource('paste')}
              className={cn(
                'rounded px-2 py-0.5 text-xs transition-colors',
                keySource === 'paste' ? 'bg-neon/20 text-neon' : 'text-text-secondary hover:text-text-primary',
              )}
            >
              Paste PEM
            </button>
            <button
              onClick={() => { setKeySource('keystore'); handleKeystoreLoad(); }}
              className={cn(
                'rounded px-2 py-0.5 text-xs transition-colors',
                keySource === 'keystore' ? 'bg-neon/20 text-neon' : 'text-text-secondary hover:text-text-primary',
              )}
            >
              From Keystore
            </button>
          </div>
        </div>
        {keySource === 'paste' ? (
          <TextArea
            placeholder="Paste RSA private key PEM..."
            value={privateKeyPem}
            onChange={(e) => { setPrivateKeyPem(e.target.value); reset(); }}
          />
        ) : (
          <Select
            options={[
              { value: '', label: 'Select a key...' },
              ...rsaKeys.map((k) => ({ value: k.alias, label: k.alias })),
            ]}
            value=""
            onChange={async (alias) => {
              const key = rsaKeys.find((k) => k.alias === alias);
              if (key) {
                try {
                  const pemData = await getDecryptedKey(key.id);
                  setPrivateKeyPem(bytesToText(pemData));
                  reset();
                } catch (err) {
                  console.error('Failed to load key:', err);
                }
              }
            }}
          />
        )}
      </div>

      <DropZone
        ref={dropRef as React.RefObject<HTMLDivElement>}
        isDragging={isDragging}
        onClick={() => fileInputRef.current?.click()}
        hasFile={files.length > 0}
      >
        <div className="flex flex-col items-center gap-2 text-text-secondary">
          <span className="text-sm">
            {files.length > 0 ? files[0].name : 'Drop encrypted file here'}
          </span>
        </div>
        <input ref={fileInputRef} type="file" className="hidden" />
      </DropZone>

      <TextArea
        placeholder="Encrypted AES key (hex)..."
        value={encryptedKeyHex}
        onChange={(e) => { setEncryptedKeyHex(e.target.value); reset(); }}
      />

      <TextArea
        placeholder="IV (hex)..."
        value={ivHex}
        onChange={(e) => { setIvHex(e.target.value); reset(); }}
      />

      <Button onClick={handleDecrypt} disabled={loading || !privateKeyPem || !encryptedKeyHex || !ivHex || files.length === 0}>
        {loading ? 'Decrypting...' : 'Decrypt'}
      </Button>

      {(loading || progress > 0) && progress < 100 && (
        <ProgressBar value={progress} animated />
      )}

      {error && <Badge variant="error">{error}</Badge>}

      {decryptedData && (
        <div className="flex flex-col gap-3">
          <Badge variant="success">Decryption successful — {decryptedData.length} bytes</Badge>
          <Button variant="secondary" onClick={handleDownload}>
            Download Decrypted File
          </Button>
        </div>
      )}
    </div>
  );
}

interface FileProgress {
  name: string;
  progress: number;
  status: 'pending' | 'encrypting' | 'done' | 'error';
  error?: string;
}

function DirectoryEncrypt() {
  const [publicKeyPem, setPublicKeyPem] = useState('');
  const [fileProgresses, setFileProgresses] = useState<FileProgress[]>([]);
  const [encrypting, setEncrypting] = useState(false);
  const [keySource, setKeySource] = useState<'paste' | 'keystore'>('paste');
  const { ref: dropRef, isDragging, files, clearFiles } = useDragDrop();
  const { keys, getNamespaces, getKeys, namespaces, getDecryptedKey } = useKeyStore();

  const handleKeystoreLoad = useCallback(async () => {
    if (namespaces.length === 0) await getNamespaces();
    if (keys.length === 0 && namespaces.length > 0) {
      await getKeys(namespaces[0].id);
    }
  }, [namespaces, keys, getNamespaces, getKeys]);

  const rsaKeys = keys.filter((k) => k.type === 'rsa-public');

  const handleEncryptAll = useCallback(async () => {
    if (!publicKeyPem || files.length === 0) return;
    setEncrypting(true);
    const pubKey = await importPublicKeyPEM(publicKeyPem);
    const progresses: FileProgress[] = files.map((f) => ({
      name: f.name,
      progress: 0,
      status: 'pending',
    }));
    setFileProgresses(progresses);

    for (let i = 0; i < files.length; i++) {
      setFileProgresses((prev) =>
        prev.map((p, idx) => idx === i ? { ...p, status: 'encrypting', progress: 10 } : p),
      );

      try {
        const buffer = await files[i].arrayBuffer();
        const data = new Uint8Array(buffer);
        setFileProgresses((prev) =>
          prev.map((p, idx) => idx === i ? { ...p, progress: 50 } : p),
        );

        const result = await hybridEncrypt(data, pubKey);
        setFileProgresses((prev) =>
          prev.map((p, idx) => idx === i ? { ...p, progress: 90 } : p),
        );

        downloadBlob(result.encryptedData, `${files[i].name}.enc`);

        setFileProgresses((prev) =>
          prev.map((p, idx) => idx === i ? { ...p, progress: 100, status: 'done' } : p),
        );
      } catch (err) {
        setFileProgresses((prev) =>
          prev.map((p, idx) =>
            idx === i
              ? { ...p, status: 'error', error: err instanceof Error ? err.message : String(err) }
              : p,
          ),
        );
      }
    }
    setEncrypting(false);
  }, [publicKeyPem, files]);

  return (
    <Card title="Directory Encrypt">
      <div className="flex flex-col gap-4">
        <p className="text-sm text-text-secondary">
          Recursively encrypt all files in a directory. Each file is encrypted individually using hybrid encryption (RSA + AES-256-GCM).
        </p>

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-text-secondary">RSA Public Key</label>
            <div className="flex gap-1">
              <button
                onClick={() => setKeySource('paste')}
                className={cn(
                  'rounded px-2 py-0.5 text-xs transition-colors',
                  keySource === 'paste' ? 'bg-neon/20 text-neon' : 'text-text-secondary hover:text-text-primary',
                )}
              >
                Paste PEM
              </button>
              <button
                onClick={() => { setKeySource('keystore'); handleKeystoreLoad(); }}
                className={cn(
                  'rounded px-2 py-0.5 text-xs transition-colors',
                  keySource === 'keystore' ? 'bg-neon/20 text-neon' : 'text-text-secondary hover:text-text-primary',
                )}
              >
                From Keystore
              </button>
            </div>
          </div>
          {keySource === 'paste' ? (
            <TextArea
              placeholder="Paste RSA public key PEM..."
              value={publicKeyPem}
              onChange={(e) => setPublicKeyPem(e.target.value)}
            />
          ) : (
            <Select
              options={[
                { value: '', label: 'Select a key...' },
                ...rsaKeys.map((k) => ({ value: k.alias, label: k.alias })),
              ]}
              value=""
              onChange={async (alias) => {
                const key = rsaKeys.find((k) => k.alias === alias);
                if (key) {
                  try {
                    const pemData = await getDecryptedKey(key.id);
                    setPublicKeyPem(bytesToText(pemData));
                  } catch (err) {
                    console.error('Failed to load key:', err);
                  }
                }
              }}
            />
          )}
        </div>

        <div
          ref={dropRef as React.RefObject<HTMLDivElement>}
          className={cn(
            'flex min-h-[120px] cursor-pointer items-center justify-center rounded-lg border-2 border-dashed transition-all duration-200',
            isDragging
              ? 'border-neon bg-neon/5 shadow-[0_0_12px_rgba(0,255,136,0.2)]'
              : 'border-border-custom hover:border-neon/50',
            files.length > 0 && 'border-neon/40',
          )}
        >
          <div className="flex flex-col items-center gap-2 text-text-secondary">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" />
            </svg>
            <span className="text-sm">
              {files.length > 0
                ? `${files.length} file(s) selected`
                : 'Drag & drop a directory or files'}
            </span>
          </div>
        </div>

        <div className="flex gap-2">
          <Button onClick={handleEncryptAll} disabled={encrypting || !publicKeyPem || files.length === 0}>
            {encrypting ? 'Encrypting...' : 'Encrypt All'}
          </Button>
          {files.length > 0 && !encrypting && (
            <Button variant="ghost" onClick={clearFiles}>Clear</Button>
          )}
        </div>

        {fileProgresses.length > 0 && (
          <div className="flex flex-col gap-3">
            {fileProgresses.map((fp, idx) => (
              <div key={idx} className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-text-secondary truncate max-w-[250px]">
                    {fp.name}
                  </span>
                  {fp.status === 'done' && <Badge variant="success">Done</Badge>}
                  {fp.status === 'error' && <Badge variant="error">{fp.error || 'Error'}</Badge>}
                  {fp.status === 'encrypting' && (
                    <span className="text-xs text-neon">Encrypting...</span>
                  )}
                </div>
                <ProgressBar value={fp.progress} />
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

export default function Hybrid() {
  const [activeTab, setActiveTab] = useState('encrypt');

  return (
    <div className="flex flex-col gap-6">
      <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />
      <Card>
        {activeTab === 'encrypt' && <EncryptTab />}
        {activeTab === 'decrypt' && <DecryptTab />}
      </Card>
      <DirectoryEncrypt />
    </div>
  );
}
