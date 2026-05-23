import { useRef, useState } from 'react';
import type { DocumentParts } from '../types';
import { parseHtmlFile } from '../utils/htmlUtils';

interface FileUploaderProps {
  onLoad: (parts: DocumentParts, filename: string) => void;
  onError: (message: string) => void;
}

export function FileUploader({ onLoad, onError }: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [filename, setFilename] = useState('');

  const handleChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const parts = await parseHtmlFile(file);
      setFilename(file.name);
      onLoad(parts, file.name);
    } catch (error) {
      onError(error instanceof Error ? error.message : '파일 업로드 중 오류가 발생했습니다.');
    } finally {
      event.target.value = '';
    }
  };

  return (
    <div className="file-uploader">
      <button className="button button-primary" type="button" onClick={() => inputRef.current?.click()}>
        파일 업로드
      </button>
      <input ref={inputRef} className="visually-hidden" type="file" accept=".html,text/html" onChange={handleChange} />
      <span className="filename" title={filename}>
        {filename || '업로드된 파일 없음'}
      </span>
    </div>
  );
}
