export type CodeTab = 'html' | 'css' | 'js';

export type ViewMode = 'split' | 'preview' | 'code';

export type ElementPath = number[];

export interface DocumentParts {
  html: string;
  css: string;
  js: string;
}

export interface ChildElementSummary {
  path: ElementPath;
  label: string;
}

export interface ElementSnapshot {
  path: ElementPath;
  tagName: string;
  text: string;
  id: string;
  className: string;
  href: string;
  src: string;
  alt: string;
  style: Record<string, string>;
  children: ChildElementSummary[];
}

export interface DownloadParts {
  indexHtml: string;
  styleCss: string;
  scriptJs: string;
}
