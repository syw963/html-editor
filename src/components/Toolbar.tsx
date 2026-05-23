import type { DocumentParts, ViewMode } from '../types';
import { prepareDownloadParts } from '../utils/htmlUtils';
import { downloadSeparatedFile, downloadZip } from '../utils/download';
import { FileUploader } from './FileUploader';

interface ToolbarProps {
  parts: DocumentParts;
  viewMode: ViewMode;
  canUndo: boolean;
  canRedo: boolean;
  onViewModeChange: (mode: ViewMode) => void;
  onUndo: () => void;
  onRedo: () => void;
  onLoad: (parts: DocumentParts, filename: string) => void;
  onError: (message: string) => void;
}

export function Toolbar({
  parts,
  viewMode,
  canUndo,
  canRedo,
  onViewModeChange,
  onUndo,
  onRedo,
  onLoad,
  onError,
}: ToolbarProps) {
  const downloadParts = () => prepareDownloadParts(parts);

  return (
    <header className="toolbar">
      <div className="toolbar-left">
        <FileUploader onLoad={onLoad} onError={onError} />
        <div className="divider" />
        <div className="segmented" aria-label="보기 전환">
          <button className={viewMode === 'split' ? 'active' : ''} type="button" onClick={() => onViewModeChange('split')}>
            분할 보기
          </button>
          <button className={viewMode === 'preview' ? 'active' : ''} type="button" onClick={() => onViewModeChange('preview')}>
            미리보기
          </button>
          <button className={viewMode === 'code' ? 'active' : ''} type="button" onClick={() => onViewModeChange('code')}>
            코드 보기
          </button>
        </div>
        <div className="history-buttons">
          <button className="button button-ghost" type="button" onClick={onUndo} disabled={!canUndo} title="되돌리기">
            되돌리기
          </button>
          <button className="button button-ghost" type="button" onClick={onRedo} disabled={!canRedo} title="다시 실행">
            다시 실행
          </button>
        </div>
      </div>

      <div className="download-actions" aria-label="다운로드">
        <button className="button" type="button" onClick={() => downloadSeparatedFile('indexHtml', downloadParts())}>
          HTML 다운로드
        </button>
        <button className="button" type="button" onClick={() => downloadSeparatedFile('styleCss', downloadParts())}>
          CSS 다운로드
        </button>
        <button className="button" type="button" onClick={() => downloadSeparatedFile('scriptJs', downloadParts())}>
          JS 다운로드
        </button>
        <button className="button button-primary" type="button" onClick={() => downloadZip(downloadParts())}>
          ZIP 다운로드
        </button>
      </div>
    </header>
  );
}
