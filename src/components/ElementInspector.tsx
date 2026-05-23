import type { ElementPath, ElementSnapshot } from '../types';
import { colorInputValue } from '../utils/htmlUtils';

interface ElementInspectorProps {
  snapshot: ElementSnapshot | null;
  onStyleChange: (property: string, value: string) => void;
  onTextChange: (value: string) => void;
  onAttributeChange: (name: string, value: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMove: (direction: 'up' | 'down') => void;
  onSelectParent: () => void;
  onSelectPath: (path: ElementPath) => void;
}

export function ElementInspector({
  snapshot,
  onStyleChange,
  onTextChange,
  onAttributeChange,
  onDuplicate,
  onDelete,
  onMove,
  onSelectParent,
  onSelectPath,
}: ElementInspectorProps) {
  if (!snapshot) {
    return (
      <aside className="inspector">
        <div className="panel-header">
          <h2>선택한 요소</h2>
        </div>
        <div className="empty-state">미리보기에서 텍스트나 요소를 클릭하세요.</div>
      </aside>
    );
  }

  const isLink = snapshot.tagName === 'a';
  const isImage = snapshot.tagName === 'img';
  const isButton = snapshot.tagName === 'button';
  const isBody = snapshot.path.length === 0;

  return (
    <aside className="inspector">
      <div className="panel-header">
        <h2>선택한 요소</h2>
        <code>{snapshot.tagName}</code>
      </div>

      <div className="inspector-actions">
        <button className="button" type="button" onClick={onDuplicate} disabled={isBody}>
          복사
        </button>
        <button className="button" type="button" onClick={() => onMove('up')} disabled={isBody}>
          위로 이동
        </button>
        <button className="button" type="button" onClick={() => onMove('down')} disabled={isBody}>
          아래로 이동
        </button>
        <button className="button button-danger" type="button" onClick={onDelete} disabled={isBody}>
          삭제
        </button>
      </div>

      <button className="button full-width" type="button" onClick={onSelectParent} disabled={isBody}>
        부모 요소 선택
      </button>

      <div className="field-group">
        <label>
          텍스트 내용
          <textarea value={snapshot.text} onChange={(event) => onTextChange(event.target.value)} rows={4} />
        </label>
        {isButton && (
          <label>
            버튼 텍스트
            <input value={snapshot.text} onChange={(event) => onTextChange(event.target.value)} />
          </label>
        )}
      </div>

      <div className="field-grid">
        <label>
          글자 크기
          <input value={snapshot.style.fontSize} placeholder="16px" onChange={(event) => onStyleChange('font-size', event.target.value)} />
        </label>
        <label>
          폰트 패밀리
          <input
            value={snapshot.style.fontFamily}
            placeholder="Arial, sans-serif"
            onChange={(event) => onStyleChange('font-family', event.target.value)}
          />
        </label>
        <label>
          글자 색상
          <input
            type="color"
            value={colorInputValue(snapshot.style.color, '#111827')}
            onChange={(event) => onStyleChange('color', event.target.value)}
          />
        </label>
        <label>
          배경색
          <input
            type="color"
            value={colorInputValue(snapshot.style.backgroundColor, '#ffffff')}
            onChange={(event) => onStyleChange('background-color', event.target.value)}
          />
        </label>
      </div>

      <div className="toggle-row">
        <label>
          <input
            type="checkbox"
            checked={snapshot.style.fontWeight === '700' || snapshot.style.fontWeight === 'bold'}
            onChange={(event) => onStyleChange('font-weight', event.target.checked ? '700' : '400')}
          />
          굵게
        </label>
        <label>
          <input
            type="checkbox"
            checked={snapshot.style.fontStyle === 'italic'}
            onChange={(event) => onStyleChange('font-style', event.target.checked ? 'italic' : 'normal')}
          />
          기울임
        </label>
        <label>
          <input
            type="checkbox"
            checked={snapshot.style.textDecoration.includes('underline')}
            onChange={(event) => onStyleChange('text-decoration', event.target.checked ? 'underline' : 'none')}
          />
          밑줄
        </label>
      </div>

      <label>
        텍스트 정렬
        <select value={snapshot.style.textAlign || 'start'} onChange={(event) => onStyleChange('text-align', event.target.value)}>
          <option value="start">기본</option>
          <option value="left">왼쪽</option>
          <option value="center">가운데</option>
          <option value="right">오른쪽</option>
          <option value="justify">양쪽</option>
        </select>
      </label>

      <div className="field-grid">
        <label>
          너비
          <input value={snapshot.style.width} placeholder="auto 또는 320px" onChange={(event) => onStyleChange('width', event.target.value)} />
        </label>
        <label>
          높이
          <input value={snapshot.style.height} placeholder="auto 또는 120px" onChange={(event) => onStyleChange('height', event.target.value)} />
        </label>
        <label>
          margin
          <input value={snapshot.style.margin} placeholder="0 0 16px" onChange={(event) => onStyleChange('margin', event.target.value)} />
        </label>
        <label>
          padding
          <input value={snapshot.style.padding} placeholder="12px 16px" onChange={(event) => onStyleChange('padding', event.target.value)} />
        </label>
        <label>
          border
          <input value={snapshot.style.border} placeholder="1px solid #ddd" onChange={(event) => onStyleChange('border', event.target.value)} />
        </label>
        <label>
          border-radius
          <input
            value={snapshot.style.borderRadius}
            placeholder="8px"
            onChange={(event) => onStyleChange('border-radius', event.target.value)}
          />
        </label>
      </div>

      <div className="field-group">
        <label>
          링크 href
          <input value={snapshot.href} disabled={!isLink} onChange={(event) => onAttributeChange('href', event.target.value)} />
        </label>
        <label>
          이미지 src
          <input value={snapshot.src} disabled={!isImage} onChange={(event) => onAttributeChange('src', event.target.value)} />
        </label>
        <label>
          이미지 alt
          <input value={snapshot.alt} disabled={!isImage} onChange={(event) => onAttributeChange('alt', event.target.value)} />
        </label>
      </div>

      <div className="field-grid">
        <label>
          class
          <input value={snapshot.className} onChange={(event) => onAttributeChange('class', event.target.value)} />
        </label>
        <label>
          id
          <input value={snapshot.id} onChange={(event) => onAttributeChange('id', event.target.value)} />
        </label>
      </div>

      <div className="children-list">
        <div className="section-title">자식 요소</div>
        {snapshot.children.length === 0 ? (
          <div className="muted">자식 요소 없음</div>
        ) : (
          snapshot.children.map((child) => (
            <button key={child.path.join('-')} type="button" onClick={() => onSelectPath(child.path)}>
              {child.label}
            </button>
          ))
        )}
      </div>
    </aside>
  );
}
