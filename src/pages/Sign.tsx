import { useState, useCallback } from 'react';
import Card from '@/components/Card';
import Button from '@/components/Button';
import TextArea from '@/components/TextArea';
import Select from '@/components/Select';
import CodeBlock from '@/components/CodeBlock';
import Badge from '@/components/Badge';
import Tabs from '@/components/Tabs';
import {
  signData,
  verifySignature,
  type SignatureAlgorithm,
} from '@/crypto/sign';
import {
  importPublicKeyPEM,
  importPrivateKeyPEM,
} from '@/crypto/rsa';
import { bytesToHex, hexToBytes, bytesToBase64, base64ToBytes, textToBytes } from '@/crypto/encoding';
import { useCryptoOperation } from '@/hooks/useCryptoOperation';
import { useKeyStore } from '@/hooks/useKeyStore';

const ALGO_OPTIONS = [
  { value: 'RSA-PSS', label: 'RSA-PSS' },
  { value: 'RSASSA-PKCS1-v1_5', label: 'PKCS#1 v1.5' },
  { value: 'Ed25519', label: 'Ed25519' },
  { value: 'ECDSA-P256', label: 'ECDSA P-256' },
  { value: 'ECDSA-P384', label: 'ECDSA P-384' },
];

const HASH_OPTIONS = [
  { value: 'SHA-256', label: 'SHA-256' },
  { value: 'SHA-384', label: 'SHA-384' },
  { value: 'SHA-512', label: 'SHA-512' },
];

const KEY_SOURCE_OPTIONS = [
  { value: 'paste', label: '粘贴 PEM' },
  { value: 'store', label: '从密钥库选择' },
];

const SIGN_TABS = [
  { id: 'sign', label: '签名' },
  { id: 'verify', label: '验证' },
];

function isRSAAlgo(algo: SignatureAlgorithm): boolean {
  return algo === 'RSA-PSS' || algo === 'RSASSA-PKCS1-v1_5';
}

function formatSignature(sig: Uint8Array, encoding: 'hex' | 'base64'): string {
  return encoding === 'hex' ? bytesToHex(sig) : bytesToBase64(sig);
}

function parseSignature(input: string, encoding: 'hex' | 'base64'): Uint8Array {
  return encoding === 'hex' ? hexToBytes(input) : base64ToBytes(input);
}

export default function Sign() {
  const [activeTab, setActiveTab] = useState('sign');
  const [algorithm, setAlgorithm] = useState<SignatureAlgorithm>('RSA-PSS');
  const [hashAlgo, setHashAlgo] = useState('SHA-256');
  const [sigEncoding, setSigEncoding] = useState<'hex' | 'base64'>('hex');

  const [signMessage, setSignMessage] = useState('');
  const [signKeySource, setSignKeySource] = useState('paste');
  const [signPrivateKeyPEM, setSignPrivateKeyPEM] = useState('');
  const [signKeyStoreKey, setSignKeyStoreKey] = useState('');

  const [verifyMessage, setVerifyMessage] = useState('');
  const [verifySignatureInput, setVerifySignatureInput] = useState('');
  const [verifyKeySource, setVerifyKeySource] = useState('paste');
  const [verifyPublicKeyPEM, setVerifyPublicKeyPEM] = useState('');
  const [verifyKeyStoreKey, setVerifyKeyStoreKey] = useState('');

  const signOp = useCryptoOperation<Uint8Array>();
  const verifyOp = useCryptoOperation<boolean>();

  const { keys, getKeys, currentNamespace } = useKeyStore();

  const handleLoadKeys = useCallback(async () => {
    if (currentNamespace) {
      await getKeys(currentNamespace);
    }
  }, [currentNamespace, getKeys]);

  const handleSign = useCallback(async () => {
    if (!signMessage) return;
    await signOp.execute(
      async () => {
        const data = textToBytes(signMessage);
        let privateKey: CryptoKey | Uint8Array;

        if (signKeySource === 'paste') {
          if (algorithm === 'Ed25519') {
            throw new Error('Ed25519 does not support PEM key import via Web Crypto. Use key generation instead.');
          }
          privateKey = await importPrivateKeyPEM(signPrivateKeyPEM);
        } else {
          const record = keys.find((k) => k.id === signKeyStoreKey);
          if (!record) throw new Error('Key not found in store');
          if (algorithm === 'Ed25519') {
            privateKey = new Uint8Array(record.wrappedKeyData);
          } else {
            const algoName = algorithm === 'RSA-PSS' ? 'RSA-PSS' : algorithm === 'RSASSA-PKCS1-v1_5' ? 'RSASSA-PKCS1-v1_5' : 'ECDSA';
            const importParams = algoName === 'ECDSA'
              ? { name: 'ECDSA', namedCurve: hashAlgo === 'SHA-384' ? 'P-384' : 'P-256', hash: { name: hashAlgo } }
              : { name: algoName, hash: { name: hashAlgo } };
            privateKey = await crypto.subtle.importKey('pkcs8', record.wrappedKeyData, importParams, true, ['sign']);
          }
        }

        return signData(data, privateKey, algorithm);
      },
      {
        operation: 'sign',
        algorithm: isRSAAlgo(algorithm) ? `${algorithm}-${hashAlgo}` : algorithm,
        inputSummary: `Message: ${signMessage.slice(0, 50)}`,
      },
    );
  }, [signMessage, signKeySource, signPrivateKeyPEM, signKeyStoreKey, algorithm, hashAlgo, keys, signOp]);

  const handleVerify = useCallback(async () => {
    if (!verifyMessage || !verifySignatureInput) return;
    await verifyOp.execute(
      async () => {
        const data = textToBytes(verifyMessage);
        const signature = parseSignature(verifySignatureInput, sigEncoding);
        let publicKey: CryptoKey | Uint8Array;

        if (verifyKeySource === 'paste') {
          if (algorithm === 'Ed25519') {
            throw new Error('Ed25519 does not support PEM key import via Web Crypto. Use key generation instead.');
          }
          publicKey = await importPublicKeyPEM(verifyPublicKeyPEM);
        } else {
          const record = keys.find((k) => k.id === verifyKeyStoreKey);
          if (!record) throw new Error('Key not found in store');
          if (algorithm === 'Ed25519') {
            publicKey = new Uint8Array(record.wrappedKeyData);
          } else {
            const algoName = algorithm === 'RSA-PSS' ? 'RSA-PSS' : algorithm === 'RSASSA-PKCS1-v1_5' ? 'RSASSA-PKCS1-v1_5' : 'ECDSA';
            const importParams = algoName === 'ECDSA'
              ? { name: 'ECDSA', namedCurve: hashAlgo === 'SHA-384' ? 'P-384' : 'P-256', hash: { name: hashAlgo } }
              : { name: algoName, hash: { name: hashAlgo } };
            publicKey = await crypto.subtle.importKey('spki', record.wrappedKeyData, importParams, true, ['verify']);
          }
        }

        return verifySignature(data, signature, publicKey, algorithm);
      },
      {
        operation: 'verify',
        algorithm: isRSAAlgo(algorithm) ? `${algorithm}-${hashAlgo}` : algorithm,
        inputSummary: `Message: ${verifyMessage.slice(0, 50)}`,
      },
    );
  }, [verifyMessage, verifySignatureInput, verifyKeySource, verifyPublicKeyPEM, verifyKeyStoreKey, algorithm, hashAlgo, sigEncoding, keys, verifyOp]);

  const handleSignFileDrop = useCallback((content: string) => {
    setSignMessage(content);
  }, []);

  const handleVerifyFileDrop = useCallback((content: string) => {
    setVerifyMessage(content);
  }, []);

  const privateKeys = keys.filter((k) => k.type === 'private');
  const publicKeys = keys.filter((k) => k.type === 'public');

  return (
    <div className="space-y-6">
      <Tabs tabs={SIGN_TABS} activeTab={activeTab} onChange={setActiveTab} />

      <Card>
        <div className="space-y-4">
          <div className="flex flex-wrap gap-4">
            <div className="min-w-[180px] flex-1">
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">签名算法</label>
              <Select
                options={ALGO_OPTIONS}
                value={algorithm}
                onChange={(v) => setAlgorithm(v as SignatureAlgorithm)}
              />
            </div>
            {isRSAAlgo(algorithm) && (
              <div className="min-w-[150px] flex-1">
                <label className="mb-1.5 block text-sm font-medium text-text-secondary">哈希算法</label>
                <Select
                  options={HASH_OPTIONS}
                  value={hashAlgo}
                  onChange={setHashAlgo}
                />
              </div>
            )}
          </div>
        </div>
      </Card>

      {activeTab === 'sign' && (
        <Card title="签名">
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">消息</label>
              <TextArea
                value={signMessage}
                onChange={(e) => setSignMessage(e.target.value)}
                onFileDrop={handleSignFileDrop}
                placeholder="输入要签名的消息，或拖放文件..."
                rows={4}
              />
            </div>

            <div className="min-w-[180px]">
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">密钥来源</label>
              <Select
                options={KEY_SOURCE_OPTIONS}
                value={signKeySource}
                onChange={async (v) => {
                  setSignKeySource(v);
                  if (v === 'store') await handleLoadKeys();
                }}
              />
            </div>

            {signKeySource === 'paste' ? (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-text-secondary">私钥 PEM</label>
                <TextArea
                  value={signPrivateKeyPEM}
                  onChange={(e) => setSignPrivateKeyPEM(e.target.value)}
                  placeholder="粘贴私钥 PEM..."
                  rows={4}
                />
              </div>
            ) : (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-text-secondary">选择私钥</label>
                <Select
                  options={[
                    { value: '', label: '-- 选择密钥 --' },
                    ...privateKeys.map((k) => ({ value: k.id, label: k.alias })),
                  ]}
                  value={signKeyStoreKey}
                  onChange={setSignKeyStoreKey}
                />
              </div>
            )}

            <Button
              size="lg"
              onClick={handleSign}
              disabled={!signMessage || signOp.loading || (signKeySource === 'paste' && !signPrivateKeyPEM) || (signKeySource === 'store' && !signKeyStoreKey)}
              className="w-full"
            >
              {signOp.loading ? '签名中...' : '签名'}
            </Button>

            {signOp.error && (
              <p className="text-sm text-danger">{signOp.error}</p>
            )}

            {signOp.result && (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-text-secondary">签名结果</label>
                <CodeBlock
                  value={formatSignature(signOp.result, sigEncoding)}
                  encoding={sigEncoding}
                  onEncodingChange={setSigEncoding}
                />
              </div>
            )}
          </div>
        </Card>
      )}

      {activeTab === 'verify' && (
        <Card title="验证">
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">消息</label>
              <TextArea
                value={verifyMessage}
                onChange={(e) => setVerifyMessage(e.target.value)}
                onFileDrop={handleVerifyFileDrop}
                placeholder="输入要验证的消息，或拖放文件..."
                rows={4}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">签名 ({sigEncoding.toUpperCase()})</label>
              <TextArea
                value={verifySignatureInput}
                onChange={(e) => setVerifySignatureInput(e.target.value)}
                placeholder={`粘贴 ${sigEncoding.toUpperCase()} 格式的签名...`}
                rows={4}
              />
            </div>

            <div className="min-w-[180px]">
              <label className="mb-1.5 block text-sm font-medium text-text-secondary">密钥来源</label>
              <Select
                options={KEY_SOURCE_OPTIONS}
                value={verifyKeySource}
                onChange={async (v) => {
                  setVerifyKeySource(v);
                  if (v === 'store') await handleLoadKeys();
                }}
              />
            </div>

            {verifyKeySource === 'paste' ? (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-text-secondary">公钥 PEM</label>
                <TextArea
                  value={verifyPublicKeyPEM}
                  onChange={(e) => setVerifyPublicKeyPEM(e.target.value)}
                  placeholder="粘贴公钥 PEM..."
                  rows={4}
                />
              </div>
            ) : (
              <div>
                <label className="mb-1.5 block text-sm font-medium text-text-secondary">选择公钥</label>
                <Select
                  options={[
                    { value: '', label: '-- 选择密钥 --' },
                    ...publicKeys.map((k) => ({ value: k.id, label: k.alias })),
                  ]}
                  value={verifyKeyStoreKey}
                  onChange={setVerifyKeyStoreKey}
                />
              </div>
            )}

            <Button
              size="lg"
              onClick={handleVerify}
              disabled={!verifyMessage || !verifySignatureInput || verifyOp.loading || (verifyKeySource === 'paste' && !verifyPublicKeyPEM) || (verifyKeySource === 'store' && !verifyKeyStoreKey)}
              className="w-full"
            >
              {verifyOp.loading ? '验证中...' : '验证'}
            </Button>

            {verifyOp.error && (
              <p className="text-sm text-danger">{verifyOp.error}</p>
            )}

            {verifyOp.result !== null && verifyOp.result !== undefined && !verifyOp.loading && !verifyOp.error && (
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium text-text-secondary">验证结果:</span>
                {verifyOp.result ? (
                  <Badge variant="success">签名有效</Badge>
                ) : (
                  <Badge variant="error">签名无效</Badge>
                )}
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
