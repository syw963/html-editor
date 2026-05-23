# 한국어 HTML 시각 편집기

브라우저에서 실행되는 React + TypeScript + Vite 기반 HTML 편집기입니다. HTML 파일을 업로드하면 스크립트 실행을 막은 미리보기 iframe에 렌더링하고, 요소 선택, 인라인 텍스트 편집, 속성 패널 편집, 코드 편집, 분리 다운로드를 지원합니다.

## 실행 방법

```bash
npm install
npm run dev
```

빌드 확인:

```bash
npm run build
```

## GitHub Pages 배포

이 프로젝트는 Vite 빌드 결과물인 `dist`를 배포해야 합니다. 저장소 루트의 `index.html`을 그대로 GitHub Pages에 올리면 브라우저가 `/src/main.tsx`를 직접 읽게 되어 앱이 열리지 않습니다.

포함된 GitHub Actions 워크플로는 `main` 브랜치에 push하면 자동으로 `npm ci`, `npm run build`를 실행하고 `dist` 폴더를 GitHub Pages에 배포합니다. 저장소 설정에서 Pages Source를 `GitHub Actions`로 선택하세요.

## 주요 기능

- `.html` 파일 업로드 및 내부 파싱
- `script` 태그 추출 및 미리보기 실행 차단
- 실제 웹페이지 형태의 iframe 미리보기
- 클릭한 요소 하이라이트 및 인라인 텍스트 편집
- 오른쪽 패널에서 텍스트, 색상, 글자 크기, 여백, 테두리, 링크, 이미지, class, id 편집
- 요소 복사, 삭제, 부모 선택, 자식 요소 목록, 위/아래 이동
- HTML/CSS/JS 코드 탭 직접 수정
- `index.html`, `style.css`, `script.js`, ZIP 다운로드
- 되돌리기/다시 실행 버튼 및 Ctrl+Z/Ctrl+Y 단축키

## 보안 메모

미리보기 iframe은 `sandbox`를 사용하며 `allow-scripts`를 부여하지 않습니다. 업로드된 HTML의 `script` 태그는 파싱 시 JS 코드로 분리되고, 미리보기에서는 실행되지 않습니다. 다운로드할 때는 분리된 `script.js`로 연결됩니다.
