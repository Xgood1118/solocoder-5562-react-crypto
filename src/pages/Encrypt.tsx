import { useState, useCallback, useRef } from 'react';
import { FileText, FolderOpen, Download, Trash2 } from 'lucide-react';
import Card from '@/components/Card';
import Button from '@/components/Button';
import Input from '@/components/Input';
import TextArea from '@/components/TextArea';
import Select from '@/components/Select';
import Tabs from '@/components/Tabs';
import CodeBlock from '@/components/CodeBlock';
import ProgressBar from '@/components/ProgressBar';
import Badge from '@/components/Badge';
import { useCryptoOperation } from '@/hooks/useCryptoOperation';
import { useDragDrop } from '@/hooks/useDragDrop';
import {
  aesEncrypt,
  aesDecrypt,
  chacha20Encrypt,
  chacha20Decrypt,
  rc4Encrypt,
  rc4Decrypt,
  type AESMode,
} from '@/crypto';
import { deriveKey, type KDFType } from '@/crypto/kdf';
import {
  bytesToHex,
  hexToBytes,
  bytesToBase64,
  base64ToBytes,
  textToBytes,
  bytesToText,
} from '@/crypto/encoding';
import { cn } from '@/lib/utils';

type Algorithm = 'aes' | 'chacha20' | 'rc4';

const INPUT_TABS = [
  { id: 'text', label: 'Text' },
  { id: 'file', label: 'File' },
  { id: 'directory', label: 'Directory' },
];

const ALGO_TABS = [
  { id: 'aes', label: 'AES' },
  { id: 'chacha20', label: 'ChaCha20' },
  { id: 'rc4', label: 'RC4' },
];

const KEY_LENGTH_OPTIONS = [
  { value: '128', label: '128-bit' },
  { value: '192', label: '192-bit' },
  { value: '256', label: '256-bit' },
];

const MODE_OPTIONS: { value: AESMode; label: string }[] = [
  { value: 'ECB', label: 'ECB' },
  { value: 'CBC', label: 'CBC' },
  { value: 'CFB', label: 'CFB' },
  { value: 'OFB', label: 'OFB' },
  { value: 'CTR', label: 'CTR' },
  { value: 'GCM', label: 'GCM' },
];

const KDF_OPTIONS: { value: KDFType; label: string }[] = [
  { value: 'pbkdf2', label: 'PBKDF2' },
  { value: 'scrypt', label: 'scrypt' },
  { value: 'argon2id', label: 'Argon2id' },
];

interface FileProgress {
  name: string;
  progress: number;
  status: 'pending' | 'processing' | 'done' | 'error';
  error?: string;
  encryptedData?: Uint8Array;
  metadata?: Record<string, unknown>;
}

function downloadBlob(data: Uint8Array, filename: string, contentType = 'application/octet-stream'): void {
  const blob = new Blob([data], { type: contentType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Encrypt() {
  const { execute, loading, error, result, reset } = useCryptoOperation<string>();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { ref: dropRef, isDragging, files, clearFiles } = useDragDrop();

  const [inputType, setInputType] = useState<'text' | 'file' | 'directory'>('text');
  const [algorithm, setAlgorithm] = useState<Algorithm>('aes');
  const [keyLength, setKeyLength] = useState('256');
  const [mode, setMode] = useState<AESMode>('GCM');
  const [chachaKeyHex, setChachaKeyHex] = useState('');
  const [chachaNonceHex, setChachaNonceHex] = useState('');
  const [rc4KeyHex, setRc4KeyHex] = useState('');
  const [kdfType, setKdfType] = useState<KDFType>('pbkdf2');
  const [password, setPassword] = useState('');
  const [pbkdf2Iterations, setPbkdf2Iterations] = useState(600000);
  const [scryptN, setScryptN] = useState(16384);
  const [scryptR, setScryptR] = useState(8);
  const [scryptP, setScryptP] = useState(1);
  const [argon2Memory, setArgon2Memory] = useState(67108864);
  const [argon2Iterations, setArgon2Iterations] = useState(2);
  const [argon2Parallelism, setArgon2Parallelism] = useState(1);
  const [inputText, setInputText] = useState('');
  const [outputEncoding, setOutputEncoding] = useState<'hex' | 'base64'>('hex');
  const [fileProgresses, setFileProgresses] = useState<FileProgress[]>([]);
  const [batchProcessing, setBatchProcessing] = useState(false);
  const [decryptFile, setDecryptFile] = useState<File | null>(null);
  const [decryptMetadata, setDecryptMetadata] = useState<string>('');

  const handleEncrypt = useCallback(async () => {
    reset();
    await execute(
      async () => {
        const data = textToBytes(inputText);
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const keyLenBytes = algorithm === 'aes' ? parseInt(keyLength) / 8 : algorithm === 'chacha20' ? 32 : 16;

        let derivedKey: Uint8Array;
        if (password) {
          derivedKey = await deriveKey(textToBytes(password), salt, kdfType, keyLenBytes, {
            iterations: kdfType === 'pbkdf2' ? pbkdf2Iterations : undefined,
            memoryCost: kdfType === 'argon2id' ? argon2Memory : undefined,
            parallelism: kdfType === 'argon2id' ? argon2Parallelism : undefined,
          });
        } else if (algorithm === 'aes') {
          derivedKey = crypto.getRandomValues(new Uint8Array(keyLenBytes));
        } else if (algorithm === 'chacha20') {
          if (!chachaKeyHex) throw new Error('ChaCha20 requires a 32-byte hex key');
          derivedKey = hexToBytes(chachaKeyHex);
        } else {
          if (!rc4KeyHex) throw new Error('RC4 requires a hex key');
          derivedKey = hexToBytes(rc4KeyHex);
        }

        if (algorithm === 'aes') {
          const res = await aesEncrypt(data, derivedKey, mode);
          const ivHex = bytesToHex(res.iv);
          let combined: Uint8Array;
          if (res.tag) {
            combined = new Uint8Array(res.ciphertext.length + res.tag.length);
            combined.set(res.ciphertext, 0);
            combined.set(res.tag, res.ciphertext.length);
          } else {
            combined = res.ciphertext;
          }
          const ctEncoded = outputEncoding === 'hex' ? bytesToHex(combined) : bytesToBase64(combined);
          const saltEncoded = outputEncoding === 'hex' ? bytesToHex(salt) : bytesToBase64(salt);
          const ivEncoded = outputEncoding === 'hex' ? ivHex : bytesToBase64(res.iv);
          return JSON.stringify({ ciphertext: ctEncoded, iv: ivEncoded, salt: saltEncoded, algorithm: `AES-${keyLength}-${mode}`, kdf: password ? kdfType : 'raw' });
        }

        if (algorithm === 'chacha20') {
          const nonce = chachaNonceHex ? hexToBytes(chachaNonceHex) : crypto.getRandomValues(new Uint8Array(12));
          const ct = chacha20Encrypt(data, derivedKey, nonce);
          const ctEncoded = outputEncoding === 'hex' ? bytesToHex(ct) : bytesToBase64(ct);
          const nonceEncoded = outputEncoding === 'hex' ? bytesToHex(nonce) : bytesToBase64(nonce);
          const saltEncoded = outputEncoding === 'hex' ? bytesToHex(salt) : bytesToBase64(salt);
          return JSON.stringify({ ciphertext: ctEncoded, nonce: nonceEncoded, salt: password ? saltEncoded : '', algorithm: 'ChaCha20', kdf: password ? kdfType : 'raw' });
        }

        const ct = rc4Encrypt(data, derivedKey);
        const ctEncoded = outputEncoding === 'hex' ? bytesToHex(ct) : bytesToBase64(ct);
        return JSON.stringify({ ciphertext: ctEncoded, algorithm: 'RC4', kdf: password ? kdfType : 'raw' });
      },
      { operation: 'encrypt', algorithm: algorithm.toUpperCase(), inputSummary: inputText.slice(0, 50) },
    );
  }, [inputText, password, algorithm, keyLength, mode, kdfType, pbkdf2Iterations, argon2Memory, argon2Parallelism, chachaKeyHex, chachaNonceHex, rc4KeyHex, outputEncoding, reset, execute]);

  const handleDecrypt = useCallback(async () => {
    reset();
    await execute(
      async () => {
        const parsed = JSON.parse(inputText);
        const decode = outputEncoding === 'hex' ? hexToBytes : base64ToBytes;
        const ctBytes = decode(parsed.ciphertext);
        const keyLenBytes = algorithm === 'aes' ? parseInt(keyLength) / 8 : algorithm === 'chacha20' ? 32 : 16;

        let derivedKey: Uint8Array;
        if (password && parsed.salt) {
          const salt = decode(parsed.salt);
          derivedKey = await deriveKey(textToBytes(password), salt, kdfType, keyLenBytes, {
            iterations: kdfType === 'pbkdf2' ? pbkdf2Iterations : undefined,
            memoryCost: kdfType === 'argon2id' ? argon2Memory : undefined,
            parallelism: kdfType === 'argon2id' ? argon2Parallelism : undefined,
          });
        } else if (algorithm === 'chacha20') {
          derivedKey = hexToBytes(chachaKeyHex);
        } else if (algorithm === 'rc4') {
          derivedKey = hexToBytes(rc4KeyHex);
        } else {
          throw new Error('Password or key required for decryption');
        }

        if (algorithm === 'aes') {
          const iv = decode(parsed.iv);
          let tag: Uint8Array | undefined;
          let ciphertext = ctBytes;
          if (mode === 'GCM') {
            tag = ctBytes.slice(ctBytes.length - 16);
            ciphertext = ctBytes.slice(0, ctBytes.length - 16);
          }
          const plain = await aesDecrypt(ciphertext, derivedKey, mode, iv, tag);
          return bytesToText(plain);
        }

        if (algorithm === 'chacha20') {
          const nonce = decode(parsed.nonce);
          const plain = chacha20Decrypt(ctBytes, derivedKey, nonce);
          return bytesToText(plain);
        }

        const plain = rc4Decrypt(ctBytes, derivedKey);
        return bytesToText(plain);
      },
      { operation: 'decrypt', algorithm: algorithm.toUpperCase(), inputSummary: inputText.slice(0, 50) },
    );
  }, [inputText, password, algorithm, keyLength, mode, kdfType, pbkdf2Iterations, argon2Memory, argon2Parallelism, chachaKeyHex, rc4KeyHex, outputEncoding, reset, execute]);

  const getDerivedKey = useCallback(
    async (salt: Uint8Array, keyLenBytes: number): Promise<Uint8Array> => {
      if (password) {
        return deriveKey(textToBytes(password), salt, kdfType, keyLenBytes, {
          iterations: kdfType === 'pbkdf2' ? pbkdf2Iterations : undefined,
          memoryCost: kdfType === 'argon2id' ? argon2Memory : undefined,
        });
      }
      if (algorithm === 'aes') {
        return crypto.getRandomValues(new Uint8Array(keyLenBytes));
      }
      if (algorithm === 'chacha20') {
        if (!chachaKeyHex) throw new Error('ChaCha20 requires a 32-byte hex key');
        return hexToBytes(chachaKeyHex);
      }
      if (!rc4KeyHex) throw new Error('RC4 requires a hex key');
      return hexToBytes(rc4KeyHex);
    },
    [password, kdfType, pbkdf2Iterations, argon2Memory, algorithm, chachaKeyHex, rc4KeyHex],
  );

  const encryptData = useCallback(
    async (data: Uint8Array, key: Uint8Array, salt: Uint8Array): Promise<Record<string, unknown>> => {

      if (algorithm === 'aes') {
        const res = await aesEncrypt(data, key, mode);
        const ivHex = bytesToHex(res.iv);
        let combined: Uint8Array;
        if (res.tag) {
          combined = new Uint8Array(res.ciphertext.length + res.tag.length);
          combined.set(res.ciphertext, 0);
          combined.set(res.tag, res.ciphertext.length);
        } else {
          combined = res.ciphertext;
        }
        const ctEncoded = outputEncoding === 'hex' ? bytesToHex(combined) : bytesToBase64(combined);
        const saltEncoded = outputEncoding === 'hex' ? bytesToHex(salt) : bytesToBase64(salt);
        const ivEncoded = outputEncoding === 'hex' ? ivHex : bytesToBase64(res.iv);
        return {
          ciphertext: ctEncoded,
          iv: ivEncoded,
          salt: password ? saltEncoded : '',
          algorithm: `AES-${keyLength}-${mode}`,
          kdf: password ? kdfType : 'raw',
        };
      }

      if (algorithm === 'chacha20') {
        const nonce = chachaNonceHex ? hexToBytes(chachaNonceHex) : crypto.getRandomValues(new Uint8Array(12));
        const ct = chacha20Encrypt(data, key, nonce);
        const ctEncoded = outputEncoding === 'hex' ? bytesToHex(ct) : bytesToBase64(ct);
        const nonceEncoded = outputEncoding === 'hex' ? bytesToHex(nonce) : bytesToBase64(nonce);
        const saltEncoded = outputEncoding === 'hex' ? bytesToHex(salt) : bytesToBase64(salt);
        return {
          ciphertext: ctEncoded,
          nonce: nonceEncoded,
          salt: password ? saltEncoded : '',
          algorithm: 'ChaCha20',
          kdf: password ? kdfType : 'raw',
        };
      }

      const ct = rc4Encrypt(data, key);
      const ctEncoded = outputEncoding === 'hex' ? bytesToHex(ct) : bytesToBase64(ct);
      return {
        ciphertext: ctEncoded,
        algorithm: 'RC4',
        kdf: password ? kdfType : 'raw',
      };
    },
    [algorithm, keyLength, mode, outputEncoding, password, kdfType, chachaNonceHex],
  );

  const decryptData = useCallback(
    async (ciphertext: Uint8Array, key: Uint8Array, metadata: Record<string, unknown>): Promise<Uint8Array> => {
      if (algorithm === 'aes') {
        const iv = metadata.iv as Uint8Array;
        let tag: Uint8Array | undefined;
        let ct = ciphertext;
        if (mode === 'GCM') {
          tag = ciphertext.slice(ciphertext.length - 16);
          ct = ciphertext.slice(0, ciphertext.length - 16);
        }
        return aesDecrypt(ct, key, mode, iv, tag);
      }

      if (algorithm === 'chacha20') {
        const nonce = metadata.nonce as Uint8Array;
        return chacha20Decrypt(ciphertext, key, nonce);
      }

      return rc4Decrypt(ciphertext, key);
    }, [algorithm, mode],
  );

  const handleFileEncrypt = useCallback(async () => {
    if (files.length === 0) return;

    setBatchProcessing(true);
    setFileProgresses(
      files.map((f) => ({
        name: f.name,
        progress: 0,
        status: 'pending',
      })),
    );

    const keyLenBytes = algorithm === 'aes' ? parseInt(keyLength) / 8 : algorithm === 'chacha20' ? 32 : 16;
    const salt = crypto.getRandomValues(new Uint8Array(16));

    try {
      const masterKey = await getDerivedKey(salt, keyLenBytes);

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setFileProgresses((prev) =>
          prev.map((p, idx) => (idx === i ? { ...p, status: 'processing', progress: 10 } : p)),
        );

        try {
          const buffer = await file.arrayBuffer();
          const data = new Uint8Array(buffer);
          setFileProgresses((prev) =>
            prev.map((p, idx) => (idx === i ? { ...p, progress: 40 } : p)),
          );

          const metadata = await encryptData(data, masterKey, salt);
          setFileProgresses((prev) =>
            prev.map((p, idx) => (idx === i ? { ...p, progress: 80 } : p)),
          );

          const fullMetadata = JSON.stringify({ ...metadata, fileName: file.name });
          const metadataBytes = textToBytes(fullMetadata);
          const metadataLen = new Uint8Array(4);
          new DataView(metadataLen.buffer).setUint32(0, metadataBytes.length, false);

          const encryptedData = metadata.ciphertext as string;
          const ctBytes = outputEncoding === 'hex' ? hexToBytes(encryptedData) : base64ToBytes(encryptedData);

          const finalData = new Uint8Array(4 + metadataBytes.length + ctBytes.length);
          finalData.set(metadataLen, 0);
          finalData.set(metadataBytes, 4);
          finalData.set(ctBytes, 4 + metadataBytes.length);

          setFileProgresses((prev) =>
            prev.map((p, idx) =>
              idx === i ? { ...p, progress: 100, status: 'done', encryptedData: finalData, metadata } : p,
            ),
          );
        } catch (err) {
          setFileProgresses((prev) =>
            prev.map((p, idx) =>
              idx === i ? { ...p, status: 'error', error: err instanceof Error ? err.message : String(err) } : p,
            ),
          );
        }
      }
    } catch (err) {
      console.error('Batch encryption error:', err);
    } finally {
      setBatchProcessing(false);
    }
  }, [files, algorithm, keyLength, getDerivedKey, encryptData, outputEncoding]);

  const handleFileDecrypt = useCallback(async () => {
    if (!decryptFile || !decryptMetadata) return;

    try {
      const parsed = JSON.parse(decryptMetadata);
      const decode = outputEncoding === 'hex' ? hexToBytes : base64ToBytes;
      const keyLenBytes = algorithm === 'aes' ? parseInt(keyLength) / 8 : algorithm === 'chacha20' ? 32 : 16;

      let derivedKey: Uint8Array;
      if (password && parsed.salt) {
        const salt = decode(parsed.salt);
        derivedKey = await deriveKey(textToBytes(password), salt, kdfType, keyLenBytes, {
          iterations: kdfType === 'pbkdf2' ? pbkdf2Iterations : undefined,
          memoryCost: kdfType === 'argon2id' ? argon2Memory : undefined,
        });
      } else if (algorithm === 'chacha20') {
        derivedKey = hexToBytes(chachaKeyHex);
      } else if (algorithm === 'rc4') {
        derivedKey = hexToBytes(rc4KeyHex);
      } else {
        throw new Error('Password or key required for decryption');
      }

      const buffer = await decryptFile.arrayBuffer();
      const data = new Uint8Array(buffer);

      const metadataLen = new DataView(data.buffer.slice(0, 4)).getUint32(0, false);
      const metadataBytes = data.slice(4, 4 + metadataLen);
      const ctBytes = data.slice(4 + metadataLen);

      const fileMetadata = JSON.parse(bytesToText(metadataBytes));
      const metadata: Record<string, unknown> = {};
      if (fileMetadata.iv) metadata.iv = decode(fileMetadata.iv);
      if (fileMetadata.nonce) metadata.nonce = decode(fileMetadata.nonce);

      const plaintext = await decryptData(ctBytes, derivedKey, metadata);
      downloadBlob(plaintext, fileMetadata.fileName || 'decrypted.bin');
    } catch (err) {
      console.error('File decryption error:', err);
      throw err;
    }
  }, [decryptFile, decryptMetadata, algorithm, keyLength, password, kdfType, pbkdf2Iterations, argon2Memory, chachaKeyHex, rc4KeyHex, outputEncoding, decryptData]);

  const downloadEncryptedFile = useCallback((index: number) => {
    const fp = fileProgresses[index];
    if (!fp.encryptedData) return;
    downloadBlob(fp.encryptedData, `${fp.name}.enc`);
  }, [fileProgresses]);

  const downloadAll = useCallback(() => {
    fileProgresses.forEach((fp, i) => {
      if (fp.status === 'done' && fp.encryptedData) {
        setTimeout(() => downloadEncryptedFile(i), i * 200);
      }
    });
  }, [fileProgresses, downloadEncryptedFile]);

  const clearAll = useCallback(() => {
    reset();
    clearFiles();
    setFileProgresses([]);
    setDecryptFile(null);
    setDecryptMetadata('');
    setInputText('');
  }, [reset, clearFiles]);

  const handleInputTypeChange = useCallback((id: string) => {
    setInputType(id as 'text' | 'file' | 'directory');
    clearAll();
  }, [clearAll]);

  return (
    <>
      <h2 className="text-2xl font-bold text-text-primary mb-6">Encrypt / Decrypt</h2>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
        <div className="space-y-4">
          <Card title="Algorithm">
            <Tabs tabs={ALGO_TABS} activeTab={algorithm} onChange={(id) => setAlgorithm(id as Algorithm)} />
          </Card>

          {algorithm === 'aes' && (
            <Card title="AES Settings">
              <div className="space-y-3">
                <Select options={KEY_LENGTH_OPTIONS} value={keyLength} onChange={setKeyLength} />
                <Select
                  options={MODE_OPTIONS.map((m) => ({ value: m.value, label: m.label }))}
                  value={mode}
                  onChange={(v) => setMode(v as AESMode)}
                />
              </div>
            </Card>
          )}

          {algorithm === 'chacha20' && (
            <Card title="ChaCha20 Key & Nonce">
              <div className="space-y-3">
                <Input label="Key (64 hex chars / 32 bytes)" monospace placeholder="0a1b2c..." value={chachaKeyHex} onChange={(e) => setChachaKeyHex(e.target.value)} />
                <Input label="Nonce (24 hex chars / 12 bytes)" monospace placeholder="aabbcc..." value={chachaNonceHex} onChange={(e) => setChachaNonceHex(e.target.value)} />
              </div>
            </Card>
          )}

          {algorithm === 'rc4' && (
            <Card title="RC4 Key">
              <Input label="Key (hex)" monospace placeholder="0a1b2c..." value={rc4KeyHex} onChange={(e) => setRc4KeyHex(e.target.value)} />
            </Card>
          )}

          <Card title="Key Derivation">
            <div className="space-y-3">
              <Select options={KDF_OPTIONS} value={kdfType} onChange={(v) => setKdfType(v as KDFType)} />
              <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password for key derivation" />

              {kdfType === 'pbkdf2' && (
                <div className="space-y-1">
                  <label className="text-xs text-text-secondary">Iterations: {pbkdf2Iterations}</label>
                  <input
                    type="range"
                    min={1000}
                    max={1000000}
                    step={1000}
                    value={pbkdf2Iterations}
                    onChange={(e) => setPbkdf2Iterations(Number(e.target.value))}
                    className="w-full accent-neon"
                  />
                </div>
              )}

              {kdfType === 'scrypt' && (
                <div className="space-y-2">
                  <Input label="N (cost)" type="number" value={String(scryptN)} onChange={(e) => setScryptN(Number(e.target.value))} />
                  <Input label="r (block size)" type="number" value={String(scryptR)} onChange={(e) => setScryptR(Number(e.target.value))} />
                  <Input label="p (parallelism)" type="number" value={String(scryptP)} onChange={(e) => setScryptP(Number(e.target.value))} />
                </div>
              )}

              {kdfType === 'argon2id' && (
                <div className="space-y-2">
                  <Input label="Memory (bytes)" type="number" value={String(argon2Memory)} onChange={(e) => setArgon2Memory(Number(e.target.value))} />
                  <Input label="Iterations" type="number" value={String(argon2Iterations)} onChange={(e) => setArgon2Iterations(Number(e.target.value))} />
                  <Input label="Parallelism" type="number" value={String(argon2Parallelism)} onChange={(e) => setArgon2Parallelism(Number(e.target.value))} />
                </div>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <Tabs tabs={INPUT_TABS} activeTab={inputType} onChange={handleInputTypeChange} />
          </Card>

          {inputType === 'text' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <TextArea
                  placeholder="Input text or JSON ciphertext..."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onFileDrop={(content) => setInputText(content)}
                />
                <TextArea
                  placeholder="Output will appear here..."
                  value={result ?? ''}
                  onChange={() => {}}
                  onFileDrop={() => {}}
                  readOnly
                />
              </div>

              <div className="flex items-center gap-3">
                <Button onClick={handleEncrypt} disabled={loading || !inputText}>
                  {loading ? 'Working...' : 'Encrypt'}
                </Button>
                <Button variant="secondary" onClick={handleDecrypt} disabled={loading || !inputText}>
                  {loading ? 'Working...' : 'Decrypt'}
                </Button>
                <Button variant="ghost" onClick={clearAll}>
                  Clear
                </Button>
              </div>

              {error && (
                <div className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                  {error}
                </div>
              )}

              {result && (
                <CodeBlock
                  value={result}
                  encoding={outputEncoding}
                  onEncodingChange={setOutputEncoding}
                />
              )}
            </>
          )}

          {inputType === 'file' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card title="Encrypt File">
                  <div className="space-y-4">
                    <div
                      ref={dropRef as React.RefObject<HTMLDivElement>}
                      onClick={() => fileInputRef.current?.click()}
                      className={cn(
                        'flex min-h-[160px] cursor-pointer items-center justify-center rounded-lg border-2 border-dashed transition-all duration-200',
                        isDragging
                          ? 'border-neon bg-neon/5 shadow-[0_0_12px_rgba(0,255,136,0.2)]'
                          : 'border-border-custom hover:border-neon/50',
                        files.length > 0 && 'border-neon/40',
                      )}
                    >
                      <div className="flex flex-col items-center gap-2 text-text-secondary">
                        <FileText size={32} />
                        <span className="text-sm">
                          {files.length > 0
                            ? `${files.length} file(s) selected`
                            : 'Drag & drop files or click to browse'}
                        </span>
                      </div>
                      <input ref={fileInputRef} type="file" multiple className="hidden" />
                    </div>

                    <Button
                      onClick={handleFileEncrypt}
                      disabled={batchProcessing || files.length === 0}
                      className="w-full"
                    >
                      {batchProcessing ? 'Encrypting...' : 'Encrypt File(s)'}
                    </Button>

                    {fileProgresses.length > 0 && (
                      <div className="space-y-2">
                        {fileProgresses.map((fp, idx) => (
                          <div key={idx} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-mono truncate max-w-[200px]">{fp.name}</span>
                              <div className="flex items-center gap-2">
                                {fp.status === 'done' && <Badge variant="success">Done</Badge>}
                                {fp.status === 'error' && <Badge variant="error">{fp.error || 'Error'}</Badge>}
                                {fp.status === 'processing' && (
                                  <span className="text-neon">Processing...</span>
                                )}
                                {fp.status === 'done' && (
                                  <button
                                    onClick={() => downloadEncryptedFile(idx)}
                                    className="text-text-secondary hover:text-neon"
                                  >
                                    <Download size={14} />
                                  </button>
                                )}
                              </div>
                            </div>
                            <ProgressBar value={fp.progress} />
                          </div>
                        ))}
                      </div>
                    )}

                    {fileProgresses.some((fp) => fp.status === 'done') && (
                      <Button variant="secondary" onClick={downloadAll}>
                        <Download size={16} />
                        Download All
                      </Button>
                    )}
                  </div>
                </Card>

                <Card title="Decrypt File">
                  <div className="space-y-4">
                    <div
                      onClick={() => document.getElementById('decrypt-file-input')?.click()}
                      className="flex min-h-[120px] cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-border-custom hover:border-neon/50 transition-all"
                    >
                      <div className="flex flex-col items-center gap-2 text-text-secondary">
                        <FileText size={28} />
                        <span className="text-sm">
                          {decryptFile ? decryptFile.name : 'Click to select encrypted file'}
                        </span>
                      </div>
                      <input
                        id="decrypt-file-input"
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) setDecryptFile(file);
                        }}
                      />
                    </div>

                    <TextArea
                      placeholder="Paste encryption metadata JSON..."
                      value={decryptMetadata}
                      onChange={(e) => setDecryptMetadata(e.target.value)}
                      rows={4}
                    />

                    <Button
                      onClick={handleFileDecrypt}
                      disabled={!decryptFile || !decryptMetadata}
                      className="w-full"
                    >
                      Decrypt & Download
                    </Button>
                  </div>
                </Card>
              </div>

              <Button variant="ghost" onClick={clearAll}>
                <Trash2 size={16} />
                Clear All
              </Button>
            </>
          )}

          {inputType === 'directory' && (
            <>
              <Card title="Directory Encryption">
                <div className="space-y-4">
                  <p className="text-sm text-text-secondary">
                    Drag & drop a directory to recursively encrypt all files inside. Each file will be
                    encrypted individually with the same derived key.
                  </p>

                  <div
                    ref={dropRef as React.RefObject<HTMLDivElement>}
                    className={cn(
                      'flex min-h-[160px] cursor-pointer items-center justify-center rounded-lg border-2 border-dashed transition-all duration-200',
                      isDragging
                        ? 'border-neon bg-neon/5 shadow-[0_0_12px_rgba(0,255,136,0.2)]'
                        : 'border-border-custom hover:border-neon/50',
                      files.length > 0 && 'border-neon/40',
                    )}
                  >
                    <div className="flex flex-col items-center gap-2 text-text-secondary">
                      <FolderOpen size={40} />
                      <span className="text-sm">
                        {files.length > 0
                          ? `${files.length} file(s) selected from directory`
                          : 'Drag & drop a directory here'}
                      </span>
                    </div>
                  </div>

                  <Button
                    onClick={handleFileEncrypt}
                    disabled={batchProcessing || files.length === 0}
                    className="w-full"
                  >
                    {batchProcessing ? 'Encrypting Directory...' : `Encrypt ${files.length} File(s)`}
                  </Button>

                  {fileProgresses.length > 0 && (
                    <div className="max-h-[300px] overflow-auto space-y-2">
                      {fileProgresses.map((fp, idx) => (
                        <div key={idx} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono truncate max-w-[300px]">{fp.name}</span>
                            <div className="flex items-center gap-2">
                              {fp.status === 'done' && <Badge variant="success">Done</Badge>}
                              {fp.status === 'error' && <Badge variant="error">{fp.error || 'Error'}</Badge>}
                              {fp.status === 'processing' && (
                                <span className="text-neon">Processing...</span>
                              )}
                              {fp.status === 'done' && (
                                <button
                                  onClick={() => downloadEncryptedFile(idx)}
                                  className="text-text-secondary hover:text-neon"
                                >
                                  <Download size={14} />
                                </button>
                              )}
                            </div>
                          </div>
                          <ProgressBar value={fp.progress} />
                        </div>
                      ))}
                    </div>
                  )}

                  {fileProgresses.some((fp) => fp.status === 'done') && (
                    <Button variant="secondary" onClick={downloadAll}>
                      <Download size={16} />
                      Download All Encrypted Files
                    </Button>
                  )}

                  <Button variant="ghost" onClick={clearAll}>
                    <Trash2 size={16} />
                    Clear All
                  </Button>
                </div>
              </Card>
            </>
          )}
        </div>
      </div>
    </>
  );
}
