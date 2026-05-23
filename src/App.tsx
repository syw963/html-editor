import { useCallback, useEffect, useRef, useState } from 'react';
import type { CodeTab, DocumentParts, ElementPath, ElementSnapshot, ViewMode } from './types';
import { CodeEditorPanel } from './components/CodeEditorPanel';
import { ElementInspector } from './components/ElementInspector';
import { PreviewCanvas } from './components/PreviewCanvas';
import { Toolbar } from './components/Toolbar';
import {
  deleteElementAtPath,
  duplicateElementAtPath,
  getElementSnapshotFromHtml,
  initialDocument,
  moveElementAtPath,
  updateElementAtPath,
} from './utils/htmlUtils';

interface HistoryState {
  past: DocumentParts[];
  future: DocumentParts[];
}

const HISTORY_LIMIT = 80;

export default function App() {
  const [parts, setParts] = useState<DocumentParts>(initialDocument);
  const [history, setHistory] = useState<HistoryState>({ past: [], future: [] });
  const [selectedPath, setSelectedPath] = useState<ElementPath | null>(null);
  const [selectedSnapshot, setSelectedSnapshot] = useState<ElementSnapshot | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [activeCodeTab, setActiveCodeTab] = useState<CodeTab>('html');
  const [allowPreviewScripts, setAllowPreviewScripts] = useState(false);
  const [message, setMessage] = useState('HTML 파일을 업로드하거나 기본 문서를 바로 편집할 수 있습니다.');
  const partsRef = useRef(parts);
  const historyRef = useRef(history);

  useEffect(() => {
    partsRef.current = parts;
    if (selectedPath) {
      setSelectedSnapshot(getElementSnapshotFromHtml(parts.html, selectedPath));
    }
  }, [parts, selectedPath]);

  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  const commitParts = useCallback((nextParts: DocumentParts, nextSelectedPath = selectedPath) => {
    const current = partsRef.current;
    const nextHistory = {
      past: [...historyRef.current.past, current].slice(-HISTORY_LIMIT),
      future: [],
    };
    historyRef.current = nextHistory;
    setHistory(nextHistory);
    partsRef.current = nextParts;
    setParts(nextParts);
    setSelectedPath(nextSelectedPath);
    setSelectedSnapshot(nextSelectedPath ? getElementSnapshotFromHtml(nextParts.html, nextSelectedPath) : null);
  }, [selectedPath]);

  const handleLoad = useCallback((nextParts: DocumentParts, filename: string) => {
    commitParts(nextParts, null);
    setAllowPreviewScripts(false);
    setMessage(`${filename} 파일을 불러왔습니다. 미리보기에서 요소를 클릭해 편집하세요.`);
  }, [commitParts]);

  const handleSelect = useCallback((path: ElementPath, snapshot: ElementSnapshot) => {
    setSelectedPath(path);
    setSelectedSnapshot(snapshot);
    setMessage(`${snapshot.tagName} 요소가 선택되었습니다.`);
  }, []);

  const handleSelectPath = useCallback((path: ElementPath) => {
    setSelectedPath(path);
    setSelectedSnapshot(getElementSnapshotFromHtml(partsRef.current.html, path));
  }, []);

  const handleHtmlCommit = useCallback((html: string, path: ElementPath) => {
    commitParts({ ...partsRef.current, html }, path);
    setMessage('미리보기에서 수정한 내용이 HTML 코드에 반영되었습니다.');
  }, [commitParts]);

  const updateSelectedElement = useCallback((updater: Parameters<typeof updateElementAtPath>[2]) => {
    if (!selectedPath) {
      setMessage('먼저 요소를 선택하세요.');
      return;
    }
    try {
      const nextHtml = updateElementAtPath(partsRef.current.html, selectedPath, updater);
      commitParts({ ...partsRef.current, html: nextHtml }, selectedPath);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '요소를 수정할 수 없습니다.');
    }
  }, [commitParts, selectedPath]);

  const handleTextChange = useCallback((value: string) => {
    updateSelectedElement((element) => {
      element.textContent = value;
    });
  }, [updateSelectedElement]);

  const handleStyleChange = useCallback((property: string, value: string) => {
    updateSelectedElement((element) => {
      if (value.trim()) {
        element.style.setProperty(property, value);
      } else {
        element.style.removeProperty(property);
      }
    });
  }, [updateSelectedElement]);

  const handleAttributeChange = useCallback((name: string, value: string) => {
    updateSelectedElement((element) => {
      if (value.trim()) {
        element.setAttribute(name, value);
      } else {
        element.removeAttribute(name);
      }
    });
  }, [updateSelectedElement]);

  const handleDuplicate = useCallback(() => {
    if (!selectedPath || selectedPath.length === 0) {
      setMessage('body 요소는 복사할 수 없습니다.');
      return;
    }
    try {
      const nextHtml = duplicateElementAtPath(partsRef.current.html, selectedPath);
      const nextPath = [...selectedPath.slice(0, -1), selectedPath[selectedPath.length - 1] + 1];
      commitParts({ ...partsRef.current, html: nextHtml }, nextPath);
      setMessage('선택한 요소를 복사했습니다.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '요소를 복사할 수 없습니다.');
    }
  }, [commitParts, selectedPath]);

  const handleDelete = useCallback(() => {
    if (!selectedPath || selectedPath.length === 0) {
      setMessage('body 요소는 삭제할 수 없습니다.');
      return;
    }
    try {
      const parentPath = selectedPath.slice(0, -1);
      const nextHtml = deleteElementAtPath(partsRef.current.html, selectedPath);
      commitParts({ ...partsRef.current, html: nextHtml }, parentPath);
      setMessage('선택한 요소를 삭제했습니다.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '요소를 삭제할 수 없습니다.');
    }
  }, [commitParts, selectedPath]);

  const handleMove = useCallback((direction: 'up' | 'down') => {
    if (!selectedPath || selectedPath.length === 0) {
      setMessage('body 요소는 이동할 수 없습니다.');
      return;
    }

    try {
      const currentIndex = selectedPath[selectedPath.length - 1];
      const nextIndex = direction === 'up' ? Math.max(0, currentIndex - 1) : currentIndex + 1;
      const nextHtml = moveElementAtPath(partsRef.current.html, selectedPath, direction);
      commitParts({ ...partsRef.current, html: nextHtml }, [...selectedPath.slice(0, -1), nextIndex]);
      setMessage(direction === 'up' ? '선택한 요소를 위로 이동했습니다.' : '선택한 요소를 아래로 이동했습니다.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '요소를 이동할 수 없습니다.');
    }
  }, [commitParts, selectedPath]);

  const handleSelectParent = useCallback(() => {
    if (!selectedPath || selectedPath.length === 0) {
      return;
    }
    handleSelectPath(selectedPath.slice(0, -1));
  }, [handleSelectPath, selectedPath]);

  const handleCodeChange = useCallback((tab: CodeTab, value: string) => {
    const nextParts = {
      ...partsRef.current,
      html: tab === 'html' ? value : partsRef.current.html,
      css: tab === 'css' ? value : partsRef.current.css,
      js: tab === 'js' ? value : partsRef.current.js,
    };
    commitParts(nextParts, selectedPath);
  }, [commitParts, selectedPath]);

  const undo = useCallback(() => {
    const previous = historyRef.current;
    const prior = previous.past.at(-1);
    if (!prior) {
      return;
    }
    const current = partsRef.current;
    const nextHistory = {
      past: previous.past.slice(0, -1),
      future: [current, ...previous.future],
    };
    historyRef.current = nextHistory;
    partsRef.current = prior;
    setHistory(nextHistory);
    setParts(prior);
    setSelectedPath(null);
    setSelectedSnapshot(null);
    setMessage('되돌리기를 실행했습니다.');
  }, []);

  const redo = useCallback(() => {
    const previous = historyRef.current;
    const next = previous.future[0];
    if (!next) {
      return;
    }
    const current = partsRef.current;
    const nextHistory = {
      past: [...previous.past, current].slice(-HISTORY_LIMIT),
      future: previous.future.slice(1),
    };
    historyRef.current = nextHistory;
    partsRef.current = next;
    setHistory(nextHistory);
    setParts(next);
    setSelectedPath(null);
    setSelectedSnapshot(null);
    setMessage('다시 실행을 실행했습니다.');
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const isModifier = event.ctrlKey || event.metaKey;
      if (!isModifier) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
      }
      if (key === 'y' || (key === 'z' && event.shiftKey)) {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [redo, undo]);

  return (
    <div className="app-shell">
      <Toolbar
        parts={parts}
        viewMode={viewMode}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onViewModeChange={setViewMode}
        onUndo={undo}
        onRedo={redo}
        onLoad={handleLoad}
        onError={setMessage}
      />

      <main className={`workspace workspace-${viewMode}`}>
        <div className="main-column">
          {viewMode !== 'code' && (
            <PreviewCanvas
              parts={parts}
              selectedPath={selectedPath}
              allowScripts={allowPreviewScripts}
              onSelect={handleSelect}
              onHtmlCommit={handleHtmlCommit}
              onError={setMessage}
              onToggleScripts={() => {
                setAllowPreviewScripts((current) => {
                  const next = !current;
                  setMessage(next ? '신뢰한 HTML에 한해 미리보기 스크립트를 실행합니다.' : '미리보기 스크립트 실행을 다시 차단했습니다.');
                  return next;
                });
              }}
            />
          )}
          {viewMode !== 'preview' && (
            <CodeEditorPanel
              activeTab={activeCodeTab}
              parts={parts}
              onTabChange={setActiveCodeTab}
              onChange={handleCodeChange}
            />
          )}
        </div>

        <ElementInspector
          snapshot={selectedSnapshot}
          onStyleChange={handleStyleChange}
          onTextChange={handleTextChange}
          onAttributeChange={handleAttributeChange}
          onDuplicate={handleDuplicate}
          onDelete={handleDelete}
          onMove={handleMove}
          onSelectParent={handleSelectParent}
          onSelectPath={handleSelectPath}
        />
      </main>

      <footer className="status-bar" role="status">
        {message}
      </footer>
    </div>
  );
}
