import { useState, useCallback } from 'react';
import Tabs from '@/components/Tabs';
import Card from '@/components/Card';
import Button from '@/components/Button';
import TextArea from '@/components/TextArea';
import CodeBlock from '@/components/CodeBlock';
import Badge from '@/components/Badge';
import Select from '@/components/Select';
import { hashData, hmacCompute, type HashAlgorithm } from '@/crypto/hash';
import { textToBytes, bytesToHex, bytesToBase64 } from '@/crypto/encoding';
import { useCryptoOperation } from '@/hooks/useCryptoOperation';
import { useDragDrop } from '@/hooks/useDragDrop';
import { cn } from '@/lib/utils';

const HASH_ALGOS: HashAlgorithm[] = [
  'MD5', 'SHA-1', 'SHA-224', 'SHA-256', 'SHA-384', 'SHA-512',
  'SHA3-224', 'SHA3-256', 'SHA3-384', 'SHA3-512',
  'BLAKE2b', 'BLAKE2s', 'RIPEMD-160',
];

const HMAC_ALGOS = HASH_ALGOS.filter((a) => a !== 'MD5');

const TABS = [
  { id: 'hash', label: 'Hash' },
  { id: 'hmac', label: 'HMAC' },
  { id: 'verify', label: 'File Verify' },
];

type Encoding = 'hex' | 'base64';

function AlgoChipGroup({
  algos,
  selected,
  onChange,
}: {
  algos: HashAlgorithm[];
  selected: HashAlgorithm;
  onChange: (a: HashAlgorithm) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {algos.map((algo) => (
        <button
          key={algo}
          onClick={() => onChange(algo)}
          className={cn(
            'rounded-full border px-3 py-1 text-xs font-mono transition-all duration-200',
            selected === algo
              ? 'border-neon bg-neon/15 text-neon shadow-[0_0_8px_rgba(0,255,136,0.2)]'
              : 'border-border-custom text-text-secondary hover:border-neon/50 hover:text-text-primary',
          )}
        >
          {algo}
        </button>
      ))}
    </div>
  );
}

function HashTab() {
  const [algo, setAlgo] = useState<HashAlgorithm>('SHA-256');
  const [input, setInput] = useState('');
  const [encoding, setEncoding] = useState<Encoding>('hex');
  const [hashBytes, setHashBytes] = useState<Uint8Array | null>(null);
  const { execute, loading, error, reset } = useCryptoOperation<Uint8Array>();

  const compute = useCallback(async () => {
    if (!input) return;
    const data = textToBytes(input);
    const result = await execute(
      () => hashData(algo, data),
      { operation: 'hash', algorithm: algo, inputSummary: `${input.length} chars` },
    );
    if (result) setHashBytes(result);
  }, [input, algo, execute]);

  const displayValue = hashBytes
    ? encoding === 'hex'
      ? bytesToHex(hashBytes)
      : bytesToBase64(hashBytes)
    : '';

  const handleFileDrop = useCallback((content: string) => {
    setInput(content);
    setHashBytes(null);
    reset();
  }, [reset]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-text-secondary">Algorithm</label>
        <AlgoChipGroup algos={HASH_ALGOS} selected={algo} onChange={(a) => { setAlgo(a); setHashBytes(null); reset(); }} />
        {algo === 'MD5' && (
          <Badge variant="warning">MD5 仅用于校验，不可用于安全场景</Badge>
        )}
      </div>

      <TextArea
        placeholder="Enter text to hash, or drag & drop a file..."
        value={input}
        onChange={(e) => { setInput(e.target.value); setHashBytes(null); reset(); }}
        onFileDrop={handleFileDrop}
      />

      <Button onClick={compute} disabled={loading || !input}>
        {loading ? 'Computing...' : 'Compute Hash'}
      </Button>

      {error && <Badge variant="error">{error}</Badge>}

      {hashBytes && (
        <CodeBlock
          value={displayValue}
          encoding={encoding}
          onEncodingChange={setEncoding}
        />
      )}
    </div>
  );
}

function HmacTab() {
  const [algo, setAlgo] = useState<HashAlgorithm>('SHA-256');
  const [key, setKey] = useState('');
  const [message, setMessage] = useState('');
  const [encoding, setEncoding] = useState<Encoding>('hex');
  const [hmacBytes, setHmacBytes] = useState<Uint8Array | null>(null);
  const { execute, loading, error, reset } = useCryptoOperation<Uint8Array>();

  const compute = useCallback(async () => {
    if (!key || !message) return;
    const keyBytes = textToBytes(key);
    const dataBytes = textToBytes(message);
    const result = await execute(
      () => hmacCompute(algo, keyBytes, dataBytes),
      { operation: 'hash', algorithm: `HMAC-${algo}`, inputSummary: `${message.length} chars` },
    );
    if (result) setHmacBytes(result);
  }, [key, message, algo, execute]);

  const displayValue = hmacBytes
    ? encoding === 'hex'
      ? bytesToHex(hmacBytes)
      : bytesToBase64(hmacBytes)
    : '';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-text-secondary">Algorithm</label>
        <Select
          options={HMAC_ALGOS.map((a) => ({ value: a, label: a }))}
          value={algo}
          onChange={(v) => { setAlgo(v as HashAlgorithm); setHmacBytes(null); reset(); }}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-text-secondary">Key</label>
        <TextArea
          placeholder="Enter HMAC key..."
          value={key}
          onChange={(e) => { setKey(e.target.value); setHmacBytes(null); reset(); }}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-text-secondary">Message</label>
        <TextArea
          placeholder="Enter message..."
          value={message}
          onChange={(e) => { setMessage(e.target.value); setHmacBytes(null); reset(); }}
        />
      </div>

      <Button onClick={compute} disabled={loading || !key || !message}>
        {loading ? 'Computing...' : 'Compute HMAC'}
      </Button>

      {error && <Badge variant="error">{error}</Badge>}

      {hmacBytes && (
        <CodeBlock
          value={displayValue}
          encoding={encoding}
          onEncodingChange={setEncoding}
        />
      )}
    </div>
  );
}

function FileVerifyTab() {
  const [algo, setAlgo] = useState<HashAlgorithm>('SHA-256');
  const [expectedHash, setExpectedHash] = useState('');
  const [verifyResult, setVerifyResult] = useState<'match' | 'no-match' | null>(null);
  const { ref, isDragging, files, clearFiles } = useDragDrop();
  const { execute, loading, error } = useCryptoOperation<Uint8Array>();

  const handleFileChange = useCallback(() => {
  }, []);

  const verify = useCallback(async () => {
    if (files.length === 0 || !expectedHash) return;
    const file = files[0];
    const buffer = await file.arrayBuffer();
    const data = new Uint8Array(buffer);
    const result = await execute(
      () => hashData(algo, data),
      { operation: 'hash', algorithm: algo, inputSummary: file.name },
    );
    if (result) {
      const computedHex = bytesToHex(result);
      setVerifyResult(
        computedHex.toLowerCase() === expectedHash.toLowerCase() ? 'match' : 'no-match',
      );
    }
  }, [files, expectedHash, algo, execute]);

  const resetVerify = useCallback(() => {
    setVerifyResult(null);
    clearFiles();
    setExpectedHash('');
  }, [clearFiles]);

  return (
    <div className="flex flex-col gap-4">
      <div
        ref={ref as React.RefObject<HTMLDivElement>}
        className={cn(
          'flex min-h-[160px] cursor-pointer items-center justify-center rounded-lg border-2 border-dashed transition-all duration-200',
          isDragging
            ? 'border-neon bg-neon/5 shadow-[0_0_12px_rgba(0,255,136,0.2)]'
            : 'border-border-custom hover:border-neon/50',
          files.length > 0 && 'border-neon/40',
        )}
        onClick={() => document.getElementById('file-verify-input')?.click()}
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
        <input
          id="file-verify-input"
          type="file"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-text-secondary">Expected Hash</label>
        <TextArea
          placeholder="Paste expected hash value (hex)..."
          value={expectedHash}
          onChange={(e) => { setExpectedHash(e.target.value); setVerifyResult(null); }}
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium text-text-secondary">Algorithm</label>
        <Select
          options={HASH_ALGOS.map((a) => ({ value: a, label: a }))}
          value={algo}
          onChange={(v) => { setAlgo(v as HashAlgorithm); setVerifyResult(null); }}
        />
      </div>

      <div className="flex gap-2">
        <Button onClick={verify} disabled={loading || files.length === 0 || !expectedHash}>
          {loading ? 'Verifying...' : 'Verify'}
        </Button>
        {verifyResult && (
          <Button variant="ghost" onClick={resetVerify}>Reset</Button>
        )}
      </div>

      {error && <Badge variant="error">{error}</Badge>}

      {verifyResult && (
        <div className="flex items-center gap-2">
          {verifyResult === 'match' ? (
            <Badge variant="success">Match</Badge>
          ) : (
            <Badge variant="error">No Match</Badge>
          )}
        </div>
      )}
    </div>
  );
}

export default function Hash() {
  const [activeTab, setActiveTab] = useState('hash');

  return (
    <div className="flex flex-col gap-6">
      <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />
      <Card>
        {activeTab === 'hash' && <HashTab />}
        {activeTab === 'hmac' && <HmacTab />}
        {activeTab === 'verify' && <FileVerifyTab />}
      </Card>
    </div>
  );
}
