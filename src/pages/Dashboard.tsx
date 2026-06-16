import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, KeyRound, PenTool, Hash, FolderLock, ShieldCheck, Shield, Activity } from 'lucide-react';
import Card from '@/components/Card';
import Badge from '@/components/Badge';
import { useKeyStore } from '@/hooks/useKeyStore';
import { useAppStore } from '@/store';
import { getAuditEntries, type AuditEntry } from '@/db';

const shortcuts = [
  { path: '/encrypt', icon: Lock, title: 'Encrypt', desc: 'AES / ChaCha20 / RC4', color: 'neon' },
  { path: '/rsa', icon: KeyRound, title: 'RSA Keys', desc: 'Generate & manage key pairs', color: 'neon-blue' },
  { path: '/sign', icon: PenTool, title: 'Sign', desc: 'Digital signatures', color: 'neon' },
  { path: '/hash', icon: Hash, title: 'Hash', desc: 'SHA & HMAC digests', color: 'neon-blue' },
  { path: '/hybrid', icon: FolderLock, title: 'Hybrid', desc: 'RSA + AES encryption', color: 'neon' },
  { path: '/password', icon: ShieldCheck, title: 'Password', desc: 'Generator & strength', color: 'neon-blue' },
];

function formatTimestamp(ts: number): string {
  return new Date(ts).toLocaleString();
}

function StatCard({ icon: Icon, label, value, color }: { icon: React.ElementType; label: string; value: string | number; color: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border-custom bg-surface p-4 animate-border-glow">
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${color === 'neon' ? 'bg-neon/10 text-neon' : 'bg-neon-blue/10 text-neon-blue'}`}>
        <Icon size={18} />
      </div>
      <div>
        <div className="text-lg font-bold text-text-primary">{value}</div>
        <div className="text-xs text-text-secondary">{label}</div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const isLocked = useAppStore((s) => s.isLocked);
  const { keys, getNamespaces, getKeys, namespaces } = useKeyStore();
  const [entries, setEntries] = useState<AuditEntry[]>([]);

  useEffect(() => {
    getNamespaces();
  }, [getNamespaces]);

  useEffect(() => {
    if (namespaces.length > 0 && namespaces[0]) {
      getKeys(namespaces[0].id);
    }
  }, [namespaces, getKeys]);

  useEffect(() => {
    getAuditEntries().then((all) => {
      const sorted = all.sort((a, b) => b.timestamp - a.timestamp);
      setEntries(sorted.slice(0, 10));
    });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neon/10 shadow-[0_0_20px_rgba(0,255,136,0.15)]">
            <Shield size={22} className="text-neon" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-text-primary">CryptoVault</h1>
            <div className="flex items-center gap-2">
              <div
                className={`h-1.5 w-1.5 rounded-full ${
                  isLocked
                    ? 'bg-danger animate-pulse'
                    : 'bg-neon shadow-[0_0_6px_rgba(0,255,136,0.6)]'
                }`}
              />
              <span className="text-xs text-text-secondary">
                {isLocked ? 'Vault Locked' : 'All systems secure'}
              </span>
            </div>
          </div>
        </div>
        <Badge variant={isLocked ? 'error' : 'success'}>
          {isLocked ? 'Locked' : 'Secure'}
        </Badge>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard icon={KeyRound} label="密钥数量" value={keys.length} color="neon" />
        <StatCard icon={Activity} label="审计条目" value={entries.length} color="neon-blue" />
        <StatCard icon={ShieldCheck} label="命名空间" value={namespaces.length} color="neon" />
        <StatCard icon={Lock} label="安全等级" value="AES-256" color="neon-blue" />
      </div>

      <div>
        <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider mb-3">快捷操作</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {shortcuts.map((s, i) => (
            <Link key={s.path} to={s.path} className="block group">
              <Card
                glow
                className="flex items-start gap-4 h-full cursor-pointer animate-fade-slide-up"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-all duration-300 group-hover:scale-110 ${
                  s.color === 'neon'
                    ? 'bg-neon/10 text-neon group-hover:bg-neon/20 group-hover:shadow-[0_0_12px_rgba(0,255,136,0.3)]'
                    : 'bg-neon-blue/10 text-neon-blue group-hover:bg-neon-blue/20 group-hover:shadow-[0_0_12px_rgba(0,212,255,0.3)]'
                }`}>
                  <s.icon size={20} />
                </div>
                <div>
                  <h4 className="font-semibold text-text-primary group-hover:text-neon transition-colors duration-200">{s.title}</h4>
                  <p className="text-xs text-text-secondary mt-0.5">{s.desc}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      <Card title="Recent Audit Log">
        {entries.length === 0 ? (
          <div className="flex flex-col items-center py-8 text-text-secondary">
            <Activity size={32} className="mb-2 opacity-30" />
            <p className="text-sm">No audit entries yet.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {entries.map((e) => (
              <div
                key={e.id}
                className="flex items-center justify-between border-b border-border-custom/50 pb-2 last:border-0 last:pb-0"
              >
                <div className="flex items-center gap-3">
                  <Badge variant={e.resultStatus === 'success' ? 'success' : 'error'}>
                    {e.operation}
                  </Badge>
                  <span className="text-sm text-text-primary font-mono">{e.algorithm}</span>
                  <span className="text-xs text-text-secondary truncate max-w-[200px]">
                    {e.inputSummary}
                  </span>
                </div>
                <span className="text-xs text-text-secondary shrink-0 ml-2">
                  {formatTimestamp(e.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
