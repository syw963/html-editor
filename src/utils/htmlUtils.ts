import type { ChildElementSummary, DocumentParts, ElementPath, ElementSnapshot, DownloadParts } from '../types';

const DEFAULT_HTML = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>새 HTML 문서</title>
  </head>
  <body>
    <main style="max-width: 720px; margin: 80px auto; padding: 32px; font-family: Arial, sans-serif;">
      <h1>HTML 파일을 업로드하세요</h1>
      <p>업로드한 문서는 이 영역에서 실제 웹페이지처럼 표시됩니다.</p>
      <a href="https://example.com">예시 링크</a>
    </main>
  </body>
</html>`;

export const initialDocument: DocumentParts = {
  html: DEFAULT_HTML,
  css: '',
  js: '',
};

export function parseHtmlFile(file: File): Promise<DocumentParts> {
  return new Promise((resolve, reject) => {
    if (!file.name.toLowerCase().endsWith('.html') && file.type !== 'text/html') {
      reject(new Error('HTML 파일만 업로드할 수 있습니다.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        resolve(parseHtmlSource(String(reader.result ?? '')));
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = () => reject(new Error('파일을 읽는 중 오류가 발생했습니다.'));
    reader.readAsText(file);
  });
}

export function parseHtmlSource(source: string): DocumentParts {
  const parser = new DOMParser();
  const doc = parser.parseFromString(source || DEFAULT_HTML, 'text/html');
  const cssChunks: string[] = [];
  const jsChunks: string[] = [];

  doc.querySelectorAll('style').forEach((style, index) => {
    const content = style.textContent?.trim();
    if (content) {
      cssChunks.push(`/* style 태그 ${index + 1} */\n${content}`);
    }
    style.remove();
  });

  doc.querySelectorAll('script').forEach((script, index) => {
    const src = script.getAttribute('src');
    if (src) {
      jsChunks.push(`// 외부 스크립트 ${index + 1}: ${src}`);
    }
    const content = script.textContent?.trim();
    if (content) {
      jsChunks.push(`// script 태그 ${index + 1}\n${content}`);
    }
    script.remove();
  });

  return {
    html: serializeDocument(doc),
    css: cssChunks.join('\n\n'),
    js: jsChunks.join('\n\n'),
  };
}

export function buildPreviewSrcDoc(parts: DocumentParts, selectedPath: ElementPath | null = null, allowScripts = false): string {
  try {
    const doc = parseDocument(parts.html);
    if (!allowScripts) {
      doc.querySelectorAll('script').forEach((script) => script.remove());
    }

    const style = doc.createElement('style');
    style.setAttribute('data-editor-style', 'true');
    style.textContent = parts.css;
    doc.head.appendChild(style);

    applyStaticPreviewFallbacks(doc);

    if (selectedPath) {
      const selected = getElementByPath(doc, selectedPath);
      selected?.setAttribute('data-editor-selected', 'true');
    }

    if (allowScripts) {
      appendExecutableScripts(doc, parts.js);
    }

    return serializeDocument(doc);
  } catch {
    return `<!doctype html><html lang="ko"><head><meta charset="UTF-8"></head><body><pre>미리보기를 렌더링할 수 없습니다.</pre></body></html>`;
  }
}

export function applyStaticPreviewFallbacks(doc: Document): void {
  const slides = Array.from(doc.querySelectorAll<HTMLElement>('.slide'));
  if (!slides.length) {
    return;
  }

  let activeIndex = slides.findIndex((slide) => slide.classList.contains('active'));
  if (activeIndex < 0) {
    activeIndex = 0;
    slides[0].classList.add('active');
  }

  slides.forEach((slide, index) => {
    if (index !== activeIndex) {
      slide.classList.remove('active', 'exit');
    }
  });

  updateStaticSlideIndicators(doc, activeIndex, slides.length);
}

export function showStaticSlide(doc: Document, nextIndex: number): void {
  const slides = Array.from(doc.querySelectorAll<HTMLElement>('.slide'));
  if (!slides.length) {
    return;
  }

  const safeIndex = Math.max(0, Math.min(nextIndex, slides.length - 1));
  slides.forEach((slide, index) => {
    slide.classList.toggle('active', index === safeIndex);
    slide.classList.remove('exit');
  });
  updateStaticSlideIndicators(doc, safeIndex, slides.length);
}

function updateStaticSlideIndicators(doc: Document, activeIndex: number, total: number): void {
  const counter = doc.getElementById('counter');
  if (counter) {
    counter.textContent = `${activeIndex + 1} / ${total}`;
  }

  const progress = doc.getElementById('pFill') as HTMLElement | null;
  if (progress) {
    progress.style.width = `${((activeIndex + 1) / total) * 100}%`;
  }
}

function appendExecutableScripts(doc: Document, js: string): void {
  parsePreviewScriptEntries(js).forEach((entry) => {
    const script = doc.createElement('script');
    if (entry.type === 'external') {
      script.src = entry.src;
      script.async = false;
    } else {
      script.textContent = entry.content;
    }
    doc.body.appendChild(script);
  });
}

function parsePreviewScriptEntries(js: string): Array<{ type: 'external'; src: string } | { type: 'inline'; content: string }> {
  const entries: Array<{ type: 'external'; src: string } | { type: 'inline'; content: string }> = [];
  const looseLines: string[] = [];
  let inlineLines: string[] | null = null;

  const flushInline = () => {
    if (inlineLines && inlineLines.join('\n').trim()) {
      entries.push({ type: 'inline', content: inlineLines.join('\n').trim() });
    }
    inlineLines = null;
  };

  js.split('\n').forEach((line) => {
    const externalMatch = line.match(/^\/\/\s*외부 스크립트\s+\d+:\s*(.+)$/);
    if (externalMatch) {
      flushInline();
      entries.push({ type: 'external', src: externalMatch[1].trim() });
      return;
    }

    if (/^\/\/\s*script 태그\s+\d+/.test(line)) {
      flushInline();
      inlineLines = [];
      return;
    }

    if (inlineLines) {
      inlineLines.push(line);
    } else {
      looseLines.push(line);
    }
  });

  flushInline();

  const looseCode = looseLines.join('\n').trim();
  if (looseCode && !entries.length) {
    entries.push({ type: 'inline', content: looseCode });
  }

  return entries;
}

export function parseDocument(html: string): Document {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html || DEFAULT_HTML, 'text/html');
  if (!doc.documentElement || !doc.body) {
    throw new Error('HTML 문서 구조를 해석할 수 없습니다.');
  }
  return doc;
}

export function serializeDocument(doc: Document): string {
  const html = doc.documentElement.outerHTML;
  return `<!doctype html>\n${html}`;
}

export function getElementByPath(doc: Document, path: ElementPath): HTMLElement | null {
  let current: Element | null = doc.body;
  for (const index of path) {
    if (!current || index < 0 || index >= current.children.length) {
      return null;
    }
    current = current.children.item(index);
  }
  return current ? (current as HTMLElement) : null;
}

export function getPathForElement(element: Element, root: Element): ElementPath {
  const path: number[] = [];
  let current: Element | null = element;

  while (current && current !== root) {
    const parent: Element | null = current.parentElement;
    if (!parent) {
      break;
    }
    path.unshift(Array.from(parent.children).indexOf(current));
    current = parent;
  }

  return path;
}

export function updateElementAtPath(
  html: string,
  path: ElementPath,
  updater: (element: HTMLElement, doc: Document) => void,
): string {
  const doc = parseDocument(html);
  const element = getElementByPath(doc, path);
  if (!element) {
    throw new Error('선택한 요소를 찾을 수 없습니다.');
  }
  updater(element, doc);
  return serializeDocument(doc);
}

export function duplicateElementAtPath(html: string, path: ElementPath): string {
  return updateElementAtPath(html, path, (element) => {
    const clone = element.cloneNode(true);
    element.after(clone);
  });
}

export function deleteElementAtPath(html: string, path: ElementPath): string {
  if (path.length === 0) {
    throw new Error('body 요소는 삭제할 수 없습니다.');
  }
  return updateElementAtPath(html, path, (element) => {
    element.remove();
  });
}

export function moveElementAtPath(html: string, path: ElementPath, direction: 'up' | 'down'): string {
  if (path.length === 0) {
    throw new Error('body 요소는 이동할 수 없습니다.');
  }
  return updateElementAtPath(html, path, (element) => {
    const sibling = direction === 'up' ? element.previousElementSibling : element.nextElementSibling;
    if (!sibling) {
      return;
    }
    if (direction === 'up') {
      element.parentElement?.insertBefore(element, sibling);
    } else {
      sibling.after(element);
    }
  });
}

export function getElementSnapshotFromHtml(html: string, path: ElementPath): ElementSnapshot | null {
  try {
    const doc = parseDocument(html);
    const element = getElementByPath(doc, path);
    if (!element) {
      return null;
    }
    return makeElementSnapshot(element, path);
  } catch {
    return null;
  }
}

export function makeElementSnapshot(element: HTMLElement, path: ElementPath, computed?: CSSStyleDeclaration): ElementSnapshot {
  const style = element.style;
  const get = (property: string, fallback = '') => style.getPropertyValue(property) || computed?.getPropertyValue(property) || fallback;
  const children: ChildElementSummary[] = Array.from(element.children).map((child, index) => {
    const childElement = child as HTMLElement;
    const childLabel = describeElement(childElement);
    return {
      path: [...path, index],
      label: childLabel,
    };
  });

  const tagName = element.tagName.toLowerCase();

  return {
    path,
    tagName,
    text: element.textContent ?? '',
    id: element.id,
    className: element.className,
    href: tagName === 'a' ? element.getAttribute('href') ?? '' : '',
    src: tagName === 'img' ? element.getAttribute('src') ?? '' : '',
    alt: tagName === 'img' ? element.getAttribute('alt') ?? '' : '',
    style: {
      fontSize: get('font-size'),
      color: normalizeColor(get('color')),
      backgroundColor: normalizeColor(get('background-color')),
      fontFamily: get('font-family'),
      fontWeight: get('font-weight'),
      fontStyle: get('font-style'),
      textDecoration: get('text-decoration-line') || get('text-decoration'),
      textAlign: get('text-align'),
      width: style.width || computed?.width || '',
      height: style.height || computed?.height || '',
      margin: style.margin || compactBoxValue('margin', computed),
      padding: style.padding || compactBoxValue('padding', computed),
      border: style.border || compactBorderValue(computed),
      borderRadius: get('border-radius'),
    },
    children,
  };
}

export function prepareDownloadParts(parts: DocumentParts): DownloadParts {
  const doc = parseDocument(parts.html);
  doc.querySelectorAll('style, script[data-editor-style]').forEach((node) => node.remove());
  doc.querySelectorAll('script').forEach((node) => node.remove());
  doc.querySelectorAll('link[href="style.css"], script[src="script.js"]').forEach((node) => node.remove());

  const extractedRules: string[] = [];
  const styleMap = new Map<string, string>();
  let styleIndex = 1;

  doc.querySelectorAll<HTMLElement>('[style]').forEach((element) => {
    const styleText = element.getAttribute('style')?.trim();
    if (!styleText) {
      element.removeAttribute('style');
      return;
    }
    const normalized = styleText.endsWith(';') ? styleText : `${styleText};`;
    let className = styleMap.get(normalized);
    if (!className) {
      className = `extracted-style-${styleIndex}`;
      styleMap.set(normalized, className);
      extractedRules.push(`.${className} {\n  ${normalized.replace(/;\s*/g, ';\n  ').trim()}\n}`);
      styleIndex += 1;
    }
    element.classList.add(className);
    element.removeAttribute('style');
  });

  if (parts.css.trim() || extractedRules.length) {
    const link = doc.createElement('link');
    link.setAttribute('rel', 'stylesheet');
    link.setAttribute('href', 'style.css');
    doc.head.appendChild(link);
  }

  if (parts.js.trim()) {
    const script = doc.createElement('script');
    script.setAttribute('src', 'script.js');
    doc.body.appendChild(script);
  }

  const styleCss = [parts.css.trim(), extractedRules.join('\n\n')].filter(Boolean).join('\n\n');

  return {
    indexHtml: serializeDocument(doc),
    styleCss,
    scriptJs: parts.js,
  };
}

export function normalizeColor(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'transparent' || trimmed === 'rgba(0, 0, 0, 0)') {
    return '';
  }
  const rgbMatch = trimmed.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (!rgbMatch) {
    return trimmed.startsWith('#') ? trimmed : '';
  }
  const [, r, g, b] = rgbMatch;
  return `#${[r, g, b].map((channel) => Number(channel).toString(16).padStart(2, '0')).join('')}`;
}

export function colorInputValue(value: string, fallback = '#ffffff'): string {
  return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

function describeElement(element: HTMLElement): string {
  const id = element.id ? `#${element.id}` : '';
  const className = element.className ? `.${String(element.className).trim().split(/\s+/).slice(0, 2).join('.')}` : '';
  const text = (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 28);
  return `${element.tagName.toLowerCase()}${id}${className}${text ? ` · ${text}` : ''}`;
}

function compactBoxValue(prefix: 'margin' | 'padding', computed?: CSSStyleDeclaration): string {
  if (!computed) {
    return '';
  }
  const top = computed.getPropertyValue(`${prefix}-top`);
  const right = computed.getPropertyValue(`${prefix}-right`);
  const bottom = computed.getPropertyValue(`${prefix}-bottom`);
  const left = computed.getPropertyValue(`${prefix}-left`);
  if (top === right && right === bottom && bottom === left) {
    return top;
  }
  return `${top} ${right} ${bottom} ${left}`.trim();
}

function compactBorderValue(computed?: CSSStyleDeclaration): string {
  if (!computed) {
    return '';
  }
  const width = computed.getPropertyValue('border-top-width');
  const style = computed.getPropertyValue('border-top-style');
  const color = computed.getPropertyValue('border-top-color');
  if (!width || style === 'none') {
    return '';
  }
  return `${width} ${style} ${color}`;
}
