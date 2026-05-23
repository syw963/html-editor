import type { CodeTab, DocumentParts } from '../types';

interface CodeEditorPanelProps {
  activeTab: CodeTab;
  parts: DocumentParts;
  onTabChange: (tab: CodeTab) => void;
  onChange: (tab: CodeTab, value: string) => void;
}

const tabLabels: Record<CodeTab, string> = {
  html: 'HTML 코드',
  css: 'CSS 코드',
  js: 'JS 코드',
};

export function CodeEditorPanel({ activeTab, parts, onTabChange, onChange }: CodeEditorPanelProps) {
  const value = activeTab === 'html' ? parts.html : activeTab === 'css' ? parts.css : parts.js;

  return (
    <section className="code-panel" aria-label="코드 보기">
      <div className="panel-header">
        <h2>코드 보기</h2>
        <div className="code-tabs">
          {(Object.keys(tabLabels) as CodeTab[]).map((tab) => (
            <button className={activeTab === tab ? 'active' : ''} type="button" key={tab} onClick={() => onTabChange(tab)}>
              {tabLabels[tab]}
            </button>
          ))}
        </div>
      </div>
      <textarea
        className="code-editor"
        spellCheck={false}
        value={value}
        onChange={(event) => onChange(activeTab, event.target.value)}
      />
    </section>
  );
}
