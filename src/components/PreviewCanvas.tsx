import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { DocumentParts, ElementPath, ElementSnapshot } from '../types';
import {
  buildPreviewSrcDoc,
  applyStaticPreviewFallbacks,
  getElementByPath,
  getPathForElement,
  makeElementSnapshot,
  showStaticSlide,
  updateElementAtPath,
} from '../utils/htmlUtils';

interface PreviewCanvasProps {
  parts: DocumentParts;
  selectedPath: ElementPath | null;
  allowScripts: boolean;
  onSelect: (path: ElementPath, snapshot: ElementSnapshot) => void;
  onHtmlCommit: (html: string, path: ElementPath) => void;
  onError: (message: string) => void;
  onToggleScripts: () => void;
}

const NON_TEXT_EDITABLE = new Set(['img', 'video', 'audio', 'canvas', 'svg', 'iframe', 'input', 'textarea', 'select']);

export function PreviewCanvas({ parts, selectedPath, allowScripts, onSelect, onHtmlCommit, onError, onToggleScripts }: PreviewCanvasProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const latestPartsRef = useRef(parts);
  const selectedPathRef = useRef<ElementPath | null>(selectedPath);
  const inputCommitTimerRef = useRef<number | null>(null);
  const srcDoc = useMemo(() => buildPreviewSrcDoc(parts, null, allowScripts), [allowScripts, parts]);

  useEffect(() => {
    latestPartsRef.current = parts;
  }, [parts]);

  useEffect(() => {
    selectedPathRef.current = selectedPath;
    applySelection(iframeRef.current, selectedPath);
    const retryTimers = [50, 200].map((delay) => window.setTimeout(() => applySelection(iframeRef.current, selectedPath), delay));
    return () => retryTimers.forEach((timer) => window.clearTimeout(timer));
  }, [selectedPath]);

  const commitEditableContent = useCallback(() => {
    if (inputCommitTimerRef.current) {
      window.clearTimeout(inputCommitTimerRef.current);
      inputCommitTimerRef.current = null;
    }

    const iframe = iframeRef.current;
    const path = selectedPathRef.current;
    const frameDoc = iframe?.contentDocument;
    if (!frameDoc || !path) {
      return;
    }

    const liveElement = getElementByPath(frameDoc, path);
    if (!liveElement || liveElement.getAttribute('contenteditable') !== 'true') {
      return;
    }

    try {
      const nextHtml = updateElementAtPath(latestPartsRef.current.html, path, (element) => {
        element.innerHTML = liveElement.innerHTML;
      });
      if (nextHtml !== latestPartsRef.current.html) {
        onHtmlCommit(nextHtml, path);
      }
    } catch (error) {
      onError(error instanceof Error ? error.message : '인라인 편집 내용을 저장할 수 없습니다.');
    }
  }, [onError, onHtmlCommit]);

  const handleFrameLoad = useCallback(() => {
    const iframe = iframeRef.current;
    const frameDoc = iframe?.contentDocument;
    const frameWindow = iframe?.contentWindow;
    if (!iframe || !frameDoc || !frameWindow) {
      onError('미리보기 화면에 접근할 수 없습니다.');
      return;
    }

    injectEditorStyles(frameDoc);
    applyStaticPreviewFallbacks(frameDoc);
    applySelection(iframe, selectedPathRef.current);

    const handleClick = (event: MouseEvent) => {
      const target = event.target;
      const FrameHTMLElement = (frameWindow as Window & typeof globalThis).HTMLElement;
      if (!(target instanceof FrameHTMLElement)) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (handleStaticSlideNavigation(target, frameDoc)) {
        return;
      }

      const element: HTMLElement = target === frameDoc.documentElement ? frameDoc.body : target;
      const path = getPathForElement(element, frameDoc.body);
      const computed = frameWindow.getComputedStyle(element);
      onSelect(path, makeElementSnapshot(element, path, computed));
      window.setTimeout(() => applySelection(iframe, path), 0);
    };

    const handleBeforeUnload = () => commitEditableContent();
    const handleFocusOut = () => commitEditableContent();
    const handleInput = () => {
      if (inputCommitTimerRef.current) {
        window.clearTimeout(inputCommitTimerRef.current);
      }
      inputCommitTimerRef.current = window.setTimeout(() => commitEditableContent(), 600);
    };

    frameDoc.addEventListener('click', handleClick, true);
    frameDoc.addEventListener('keydown', handleStaticSlideKeydown, true);
    frameDoc.addEventListener('focusout', handleFocusOut, true);
    frameDoc.addEventListener('input', handleInput, true);
    frameWindow.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      frameDoc.removeEventListener('click', handleClick, true);
      frameDoc.removeEventListener('keydown', handleStaticSlideKeydown, true);
      frameDoc.removeEventListener('focusout', handleFocusOut, true);
      frameDoc.removeEventListener('input', handleInput, true);
      frameWindow.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [commitEditableContent, onError, onSelect]);

  return (
    <section className="preview-panel" aria-label="미리보기">
      <div className="panel-header">
        <h2>미리보기</h2>
        <div className="preview-controls">
          <span>{allowScripts ? '스크립트 실행 허용' : '스크립트 실행 차단'}</span>
          <button className={allowScripts ? 'script-toggle active' : 'script-toggle'} type="button" onClick={onToggleScripts}>
            {allowScripts ? '스크립트 끄기' : '스크립트 허용'}
          </button>
        </div>
      </div>
      <iframe
        key={allowScripts ? 'preview-scripts-on' : 'preview-scripts-off'}
        ref={iframeRef}
        className="preview-frame"
        title="HTML 미리보기"
        srcDoc={srcDoc}
        sandbox={allowScripts ? 'allow-same-origin allow-scripts allow-forms allow-popups' : 'allow-same-origin allow-forms allow-popups'}
        referrerPolicy="no-referrer"
        onLoad={handleFrameLoad}
      />
    </section>
  );
}

function handleStaticSlideNavigation(target: HTMLElement, doc: Document): boolean {
  const navButton = target.closest('#prevBtn, #nextBtn, .nav-btn');
  if (!navButton) {
    return false;
  }

  const slides = Array.from(doc.querySelectorAll<HTMLElement>('.slide'));
  if (!slides.length) {
    return false;
  }

  const current = Math.max(0, slides.findIndex((slide) => slide.classList.contains('active')));
  const label = navButton.textContent?.trim();
  const isPrevious = navButton.id === 'prevBtn' || label === '←';
  const isNext = navButton.id === 'nextBtn' || label === '→';

  if (!isPrevious && !isNext) {
    return false;
  }

  showStaticSlide(doc, current + (isNext ? 1 : -1));
  return true;
}

function handleStaticSlideKeydown(event: KeyboardEvent): void {
  if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key)) {
    return;
  }

  const doc = event.currentTarget instanceof Document ? event.currentTarget : null;
  if (!doc) {
    return;
  }

  const slides = Array.from(doc.querySelectorAll<HTMLElement>('.slide'));
  if (!slides.length) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  const current = Math.max(0, slides.findIndex((slide) => slide.classList.contains('active')));
  const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
  showStaticSlide(doc, current + direction);
}

function injectEditorStyles(doc: Document): void {
  if (doc.getElementById('visual-editor-style')) {
    return;
  }
  const style = doc.createElement('style');
  style.id = 'visual-editor-style';
  style.textContent = `
    [data-editor-selected="true"] {
      outline: 2px solid #2563eb !important;
      outline-offset: 2px !important;
      box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.18) !important;
      cursor: text !important;
    }
    [contenteditable="true"] {
      min-height: 1em;
    }
  `;
  doc.head.appendChild(style);
}

function applySelection(iframe: HTMLIFrameElement | null, path: ElementPath | null): void {
  const frameDoc = iframe?.contentDocument;
  if (!frameDoc) {
    return;
  }

  frameDoc.querySelectorAll('[data-editor-selected="true"]').forEach((element) => {
    element.removeAttribute('data-editor-selected');
    if (element.getAttribute('data-editor-contenteditable') === 'true') {
      element.removeAttribute('contenteditable');
      element.removeAttribute('data-editor-contenteditable');
    }
  });

  if (!path) {
    return;
  }

  const selected = getElementByPath(frameDoc, path);
  if (!selected) {
    return;
  }

  selected.setAttribute('data-editor-selected', 'true');
  const tagName = selected.tagName.toLowerCase();
  if (!NON_TEXT_EDITABLE.has(tagName)) {
    selected.setAttribute('contenteditable', 'true');
    selected.setAttribute('data-editor-contenteditable', 'true');
  }
}
