import { useState, useMemo } from 'react';
import zxcvbn from 'zxcvbn';
import { Copy, Check, RefreshCw, Download } from 'lucide-react';
import Card from '@/components/Card';
import Button from '@/components/Button';
import Input from '@/components/Input';
import StrengthMeter from '@/components/StrengthMeter';
import { usePasswordGenerator } from '@/hooks/usePasswordGenerator';

const STRENGTH_LABELS = ['很弱', '弱', '一般', '强', '很强'];

interface BatchRow {
  index: number;
  password: string;
  score: number;
}

export default function Password() {
  const { password, generate, generateBatch, config, setConfig } = usePasswordGenerator();
  const [batchCount, setBatchCount] = useState(5);
  const [batchResults, setBatchResults] = useState<BatchRow[]>([]);
  const [copied, setCopied] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const strength = useMemo(() => (password ? zxcvbn(password) : null), [password]);

  const handleGenerate = () => {
    generate();
  };

  const handleBatchGenerate = () => {
    const results = generateBatch(batchCount);
    setBatchResults(
      results.map((pw, i) => ({
        index: i + 1,
        password: pw,
        score: zxcvbn(pw).score,
      })),
    );
  };

  const handleCopy = async (text: string, index?: number) => {
    await navigator.clipboard.writeText(text);
    if (index !== undefined) {
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } else {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleExport = () => {
    const text = batchResults.map((r) => `${r.index}. ${r.password}`).join('\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'passwords.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleOption = (key: 'uppercase' | 'lowercase' | 'numbers' | 'symbols') => {
    setConfig((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <h1 className="text-2xl font-bold text-text-primary">密码生成器</h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="配置">
          <div className="space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-sm font-medium text-text-secondary">长度</label>
                <span className="font-mono text-neon">{config.length}</span>
              </div>
              <input
                type="range"
                min={8}
                max={128}
                value={config.length}
                onChange={(e) => setConfig((prev) => ({ ...prev, length: +e.target.value }))}
                className="w-full accent-neon"
              />
              <div className="mt-1 flex justify-between text-xs text-text-secondary">
                <span>8</span>
                <span>128</span>
              </div>
            </div>

            <div className="space-y-3">
              {([
                ['uppercase', '大写字母 (A-Z)'],
                ['lowercase', '小写字母 (a-z)'],
                ['numbers', '数字 (0-9)'],
                ['symbols', '符号 (!@#$...)'],
              ] as const).map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={config[key]}
                    onChange={() => toggleOption(key)}
                    className="h-4 w-4 rounded border-border-custom accent-neon"
                  />
                  <span className="text-sm text-text-primary">{label}</span>
                </label>
              ))}
            </div>

            <Input
              label="批量数量"
              type="number"
              min={1}
              max={100}
              value={batchCount}
              onChange={(e) => setBatchCount(Math.min(100, Math.max(1, +e.target.value)))}
            />

            <Button onClick={handleGenerate} className="w-full">
              <RefreshCw size={16} />
              生成密码
            </Button>
          </div>
        </Card>

        <Card title="结果">
          <div className="space-y-4">
            <div className="relative">
              <div className="min-h-[56px] rounded-md border border-border-custom bg-surface-input p-4 font-mono text-xl text-text-primary break-all">
                {password || <span className="text-text-secondary/50">点击生成按钮</span>}
              </div>
              {password && (
                <button
                  onClick={() => handleCopy(password)}
                  className="absolute right-3 top-3 rounded p-1.5 text-text-secondary transition-colors hover:text-neon hover:bg-neon/10"
                >
                  {copied ? <Check size={18} className="text-neon" /> : <Copy size={18} />}
                </button>
              )}
            </div>

            {strength && (
              <div className="space-y-2">
                <StrengthMeter score={strength.score} />
                <div className="flex items-center justify-between">
                  <span className="text-sm text-text-secondary">密码强度</span>
                  <span
                    className={`text-sm font-medium ${
                      strength.score >= 3
                        ? 'text-neon'
                        : strength.score >= 2
                          ? 'text-yellow-400'
                          : 'text-danger'
                    }`}
                  >
                    {STRENGTH_LABELS[strength.score]}
                  </span>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card title="批量生成">
        <div className="space-y-4">
          <div className="flex gap-3">
            <Button variant="secondary" onClick={handleBatchGenerate}>
              <RefreshCw size={16} />
              批量生成
            </Button>
            {batchResults.length > 0 && (
              <Button variant="ghost" onClick={handleExport}>
                <Download size={16} />
                导出全部
              </Button>
            )}
          </div>

          {batchResults.length > 0 && (
            <div className="max-h-[400px] overflow-auto rounded-md border border-border-custom">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-surface">
                  <tr className="border-b border-border-custom">
                    <th className="px-3 py-2 text-left text-text-secondary">#</th>
                    <th className="px-3 py-2 text-left text-text-secondary">密码</th>
                    <th className="px-3 py-2 text-left text-text-secondary">强度</th>
                    <th className="px-3 py-2 text-right text-text-secondary">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {batchResults.map((row) => (
                    <tr key={row.index} className="border-b border-border-custom/50 hover:bg-surface-input/50">
                      <td className="px-3 py-2 text-text-secondary">{row.index}</td>
                      <td className="px-3 py-2 font-mono text-text-primary">{row.password}</td>
                      <td className="px-3 py-2">
                        <StrengthMeter score={row.score} className="w-20" />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() => handleCopy(row.password, row.index)}
                          className="rounded p-1 text-text-secondary transition-colors hover:text-neon hover:bg-neon/10"
                        >
                          {copiedIndex === row.index ? (
                            <Check size={14} className="text-neon" />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
