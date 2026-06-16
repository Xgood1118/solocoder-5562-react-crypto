import { useState, useCallback } from 'react';

interface PasswordConfig {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
}

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()_+-=[]{}|;:,.<>?';

function buildCharset(config: PasswordConfig): string {
  let charset = '';
  if (config.uppercase) charset += UPPER;
  if (config.lowercase) charset += LOWER;
  if (config.numbers) charset += DIGITS;
  if (config.symbols) charset += SYMBOLS;
  return charset || LOWER;
}

function secureRandomIndex(max: number): number {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return array[0] % max;
}

function generateOne(config: PasswordConfig): string {
  const charset = buildCharset(config);
  const chars: string[] = [];
  for (let i = 0; i < config.length; i++) {
    chars.push(charset[secureRandomIndex(charset.length)]);
  }
  return chars.join('');
}

export function usePasswordGenerator() {
  const [password, setPassword] = useState('');
  const [config, setConfig] = useState<PasswordConfig>({
    length: 16,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: false,
  });

  const generate = useCallback(() => {
    const result = generateOne(config);
    setPassword(result);
    return result;
  }, [config]);

  const generateBatch = useCallback(
    (count: number): string[] => {
      const n = Math.min(Math.max(1, count), 100);
      const results: string[] = [];
      for (let i = 0; i < n; i++) {
        results.push(generateOne(config));
      }
      return results;
    },
    [config],
  );

  return { password, generate, generateBatch, config, setConfig };
}
