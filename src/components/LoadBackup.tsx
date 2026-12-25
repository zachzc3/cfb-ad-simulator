import { Upload } from 'lucide-react';
import { useRef, useState } from 'react';

interface LoadBackupProps {
  /** Loads the file's text. Returns what went wrong, if anything. */
  onLoad: (text: string) => string | undefined;
}

export function LoadBackup({ onLoad }: LoadBackupProps) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setError(onLoad(await file.text()));
    } catch {
      setError('That file couldn’t be opened.');
    }
  };

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="Backup file"
        hidden
        onChange={(event) => {
          void handleFile(event.target.files?.[0]);
          // Lets the same file be picked again
          event.target.value = '';
        }}
      />
      <button type="button" className="btn-ghost" onClick={() => input.current?.click()}>
        <Upload size={14} />
        Load backup
      </button>
      {error && (
        <p className="backup-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
