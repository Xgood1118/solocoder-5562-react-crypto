import { type TextareaHTMLAttributes, useState, useCallback } from 'react';
import { cn } from '@/lib/utils';

interface TextAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
  onFileDrop?: (content: string) => void;
  placeholder?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  monospace?: boolean;
}

export default function TextArea({
  onFileDrop,
  placeholder,
  value,
  onChange,
  monospace = true,
  className,
  ...props
}: TextAreaProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file && onFileDrop) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const text = ev.target?.result;
          if (typeof text === 'string') {
            onFileDrop(text);
          }
        };
        reader.readAsText(file);
      }
    },
    [onFileDrop],
  );

  return (
    <textarea
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        'min-h-[120px] w-full rounded-md border border-border-custom bg-surface-input px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary/50 transition-colors duration-200 focus:outline-none focus:border-neon focus:shadow-[0_0_8px_rgba(0,255,136,0.2)] resize-y',
        monospace && 'font-mono',
        isDragging && 'border-neon shadow-[0_0_12px_rgba(0,255,136,0.3)]',
        className,
      )}
      {...props}
    />
  );
}
