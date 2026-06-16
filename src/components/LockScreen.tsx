import { useState, useMemo } from 'react';
import { Shield, Eye, EyeOff } from 'lucide-react';
import Button from '@/components/Button';
import Input from '@/components/Input';
import { useAppStore } from '@/store';

interface LockScreenProps {
  onUnlock: (password: string) => Promise<boolean>;
}

function GridBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden opacity-[0.04]">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `
            linear-gradient(var(--color-neon) 1px, transparent 1px),
            linear-gradient(90deg, var(--color-neon) 1px, transparent 1px)
          `,
          backgroundSize: '60px 60px',
        }}
      />
    </div>
  );
}

export default function LockScreen({ onUnlock }: LockScreenProps) {
  const { isFirstTime } = useAppStore();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const particles = useMemo(() => {
    return Array.from({ length: 20 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      size: 1 + Math.random() * 2,
      duration: 3 + Math.random() * 4,
      delay: Math.random() * 3,
    }));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!password) {
      setError('请输入密码');
      return;
    }
    
    if (isFirstTime) {
      if (password.length < 8) {
        setError('密码长度至少 8 位');
        return;
      }
      if (password !== confirmPassword) {
        setError('两次输入的密码不一致');
        return;
      }
    }
    
    setIsLoading(true);
    try {
      const success = await onUnlock(password);
      if (!success) {
        setError('密码错误，请重试');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '解锁失败');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg overflow-hidden">
      <GridBackground />

      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute rounded-full bg-neon/20 animate-pulse-dot"
          style={{
            left: p.left,
            top: p.top,
            width: p.size,
            height: p.size,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}

      <div className="relative z-10 w-full max-w-sm mx-4 rounded-2xl border border-border-custom bg-surface/90 backdrop-blur-md p-8 shadow-[0_0_60px_rgba(0,255,136,0.04)]">
        <div className="mb-8 flex flex-col items-center">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-neon/20 bg-neon/5 shadow-[0_0_30px_rgba(0,255,136,0.1)]">
            <Shield size={26} className="text-neon" />
          </div>
          <h1 className="text-xl font-bold text-text-primary">CryptoVault</h1>
          <p className="mt-1 text-sm text-text-secondary">
            {isFirstTime ? '设置主密码以开始使用' : '输入主密码解锁'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="relative">
            <Input
              type={showPassword ? 'text' : 'password'}
              placeholder={isFirstTime ? '设置主密码 (至少 8 位)...' : '输入主密码...'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={error}
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {isFirstTime && (
            <div className="relative">
              <Input
                type={showConfirmPassword ? 'text' : 'password'}
                placeholder="确认主密码..."
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary"
              >
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
            {isLoading ? '处理中...' : isFirstTime ? '设置密码' : '解锁'}
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-text-secondary/60">
          所有运算在浏览器本地完成 · 密钥永不上传
        </p>
      </div>
    </div>
  );
}
