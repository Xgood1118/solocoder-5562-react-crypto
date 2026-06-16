import { useState, useCallback } from 'react';
import forge from 'node-forge';
import { Download, FileUp } from 'lucide-react';
import Card from '@/components/Card';
import Button from '@/components/Button';
import Input from '@/components/Input';
import TextArea from '@/components/TextArea';
import Select from '@/components/Select';
import CodeBlock from '@/components/CodeBlock';
import Tabs from '@/components/Tabs';
import Badge from '@/components/Badge';
import { useCryptoOperation } from '@/hooks/useCryptoOperation';

const KEY_TYPE_OPTIONS = [
  { value: '2048', label: 'RSA 2048' },
  { value: '4096', label: 'RSA 4096' },
];

const VALIDITY_OPTIONS = [
  { value: '365', label: '1 年' },
  { value: '730', label: '2 年' },
  { value: '1825', label: '5 年' },
  { value: '3650', label: '10 年' },
];

const TABS = [
  { id: 'generate', label: '生成证书' },
  { id: 'parse', label: '解析证书' },
];

interface CertResult {
  certPem: string;
  privateKeyPem: string;
}

interface ParsedCert {
  issuer: string;
  subject: string;
  notBefore: string;
  notAfter: string;
  publicKeyAlg: string;
  keySize: number;
  serialNumber: string;
  signatureAlgorithm: string;
  extensions: string[];
}

function formatDN(attrs: { name?: string; value?: string | string[]; type?: string }[]): string {
  return attrs
    .filter((a) => a.name && a.value && typeof a.value === 'string')
    .map((a) => `${a.name}=${a.value}`)
    .join(', ');
}

function downloadFile(content: string, filename: string) {
  const blob = new Blob([content], { type: 'application/x-pem-file' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Certificate() {
  const [activeTab, setActiveTab] = useState('generate');
  const [subject, setSubject] = useState({ CN: '', O: '', OU: '', C: '' });
  const [keyType, setKeyType] = useState('2048');
  const [validity, setValidity] = useState('365');
  const [parsePem, setParsePem] = useState('');
  const [parsedCert, setParsedCert] = useState<ParsedCert | null>(null);
  const [parseError, setParseError] = useState('');

  const certOp = useCryptoOperation<CertResult>();

  const handleGenerate = async () => {
    await certOp.execute(
      () =>
        new Promise((resolve) => {
          const keys = forge.pki.rsa.generateKeyPair({ bits: +keyType, workers: -1 });
          const cert = forge.pki.createCertificate();
          cert.publicKey = keys.publicKey;
          cert.serialNumber = '01';
          cert.validity.notBefore = new Date();
          cert.validity.notAfter = new Date();
          cert.validity.notAfter.setDate(cert.validity.notAfter.getDate() + +validity);

          const attrs = [
            ...(subject.CN ? [{ name: 'commonName', value: subject.CN }] : []),
            ...(subject.O ? [{ name: 'organizationName', value: subject.O }] : []),
            ...(subject.OU ? [{ name: 'organizationalUnitName', value: subject.OU }] : []),
            ...(subject.C ? [{ name: 'countryName', value: subject.C }] : []),
          ];

          cert.setSubject(attrs);
          cert.setIssuer(attrs);
          cert.sign(keys.privateKey, forge.md.sha256.create());

          resolve({
            certPem: forge.pki.certificateToPem(cert),
            privateKeyPem: forge.pki.privateKeyToPem(keys.privateKey),
          });
        }),
      {
        operation: 'certgen',
        algorithm: `RSA-${keyType}`,
        inputSummary: `CN=${subject.CN || 'N/A'}`,
      },
    );
  };

  const handleParse = useCallback(() => {
    setParseError('');
    setParsedCert(null);
    try {
      const cert = forge.pki.certificateFromPem(parsePem);
      let alg = 'Unknown';
      let keySize = 0;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const pubKey = cert.publicKey as any;
      if (pubKey && pubKey.n && typeof pubKey.n.bitLength === 'function') {
        alg = 'RSA';
        keySize = pubKey.n.bitLength();
      }

      const extensions: string[] = [];
      if (cert.extensions) {
        for (const ext of cert.extensions) {
          extensions.push(ext.name || ext.id || 'Unknown');
        }
      }

      setParsedCert({
        issuer: formatDN(cert.issuer.attributes),
        subject: formatDN(cert.subject.attributes),
        notBefore: cert.validity.notBefore.toISOString().split('T')[0],
        notAfter: cert.validity.notAfter.toISOString().split('T')[0],
        publicKeyAlg: alg,
        keySize,
        serialNumber: cert.serialNumber,
        signatureAlgorithm: cert.siginfo ? String(cert.siginfo.algorithmOid || 'SHA-256 with RSA') : 'SHA-256 with RSA',
        extensions,
      });
    } catch {
      setParseError('无法解析证书，请确认 PEM 格式正确');
    }
  }, [parsePem]);

  const handleFileDrop = (content: string) => {
    setParsePem(content);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <h1 className="text-2xl font-bold text-text-primary">X.509 证书</h1>

      <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === 'generate' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card title="证书信息">
            <div className="space-y-4">
              <Input
                label="Common Name (CN)"
                value={subject.CN}
                onChange={(e) => setSubject((s) => ({ ...s, CN: e.target.value }))}
                placeholder="example.com"
              />
              <Input
                label="Organization (O)"
                value={subject.O}
                onChange={(e) => setSubject((s) => ({ ...s, O: e.target.value }))}
                placeholder="My Organization"
              />
              <Input
                label="Organizational Unit (OU)"
                value={subject.OU}
                onChange={(e) => setSubject((s) => ({ ...s, OU: e.target.value }))}
                placeholder="IT Department"
              />
              <Input
                label="Country (C)"
                value={subject.C}
                onChange={(e) => setSubject((s) => ({ ...s, C: e.target.value }))}
                placeholder="CN"
              />
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-text-secondary">密钥类型</label>
                  <Select options={KEY_TYPE_OPTIONS} value={keyType} onChange={setKeyType} />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-text-secondary">有效期</label>
                  <Select options={VALIDITY_OPTIONS} value={validity} onChange={setValidity} />
                </div>
              </div>
              <Button onClick={handleGenerate} disabled={certOp.loading} className="w-full">
                {certOp.loading ? '生成中...' : '生成证书'}
              </Button>
            </div>
          </Card>

          <div className="space-y-4">
            {certOp.result && (
              <>
                <Card title="证书 PEM">
                  <CodeBlock value={certOp.result.certPem} />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-3"
                    onClick={() => downloadFile(certOp.result!.certPem, 'certificate.pem')}
                  >
                    <Download size={14} />
                    下载证书
                  </Button>
                </Card>
                <Card title="私钥 PEM">
                  <CodeBlock value={certOp.result.privateKeyPem} />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-3"
                    onClick={() => downloadFile(certOp.result!.privateKeyPem, 'private-key.pem')}
                  >
                    <Download size={14} />
                    下载私钥
                  </Button>
                </Card>
              </>
            )}
            {certOp.error && (
              <div className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
                {certOp.error}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'parse' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card title="输入证书">
            <div className="space-y-4">
              <div className="relative">
                <TextArea
                  value={parsePem}
                  onChange={(e) => setParsePem(e.target.value)}
                  onFileDrop={handleFileDrop}
                  placeholder="粘贴 PEM 格式证书，或拖放 .pem / .crt 文件..."
                />
                <div className="mt-2 flex items-center gap-2 text-xs text-text-secondary">
                  <FileUp size={12} />
                  支持拖放 .pem / .crt 文件
                </div>
              </div>
              <Button onClick={handleParse} disabled={!parsePem.trim()}>
                解析证书
              </Button>
              {parseError && (
                <div className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
                  {parseError}
                </div>
              )}
            </div>
          </Card>

          {parsedCert && (
            <Card title="解析结果">
              <div className="space-y-3">
                {[
                  ['签发者', parsedCert.issuer],
                  ['使用者', parsedCert.subject],
                  ['生效日期', parsedCert.notBefore],
                  ['过期日期', parsedCert.notAfter],
                  ['公钥算法', parsedCert.publicKeyAlg],
                  ['密钥长度', `${parsedCert.keySize} bits`],
                  ['序列号', parsedCert.serialNumber],
                  ['签名算法', parsedCert.signatureAlgorithm],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-4 border-b border-border-custom/50 pb-2">
                    <span className="shrink-0 text-sm text-text-secondary">{label}</span>
                    <span className="text-right font-mono text-sm text-text-primary">{value}</span>
                  </div>
                ))}
                {parsedCert.extensions.length > 0 && (
                  <div>
                    <span className="text-sm text-text-secondary">扩展</span>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {parsedCert.extensions.map((ext, i) => (
                        <Badge key={i} variant="info">{ext}</Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
