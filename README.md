# 구역 뽑기

나이대별로 구역을 나누고, 성별과 예배/모임 참석률이 고르게 퍼지도록 사람들을 무작위로 배정한 뒤 한 구역씩 공개하는 웹사이트입니다.

- 사이트: https://jangwonlim.github.io/guyeok-draw/
- 데모(가상 인물): https://jangwonlim.github.io/guyeok-draw/?demo

## 개인정보

명단은 여는 사람의 브라우저 안에서만 처리하고 저장합니다. 서버로 보내지 않으며, 이 저장소에도 실제 명단이 없습니다. 엑셀과 CSV 파일은 `.gitignore`로 막아 두었습니다.

- 콘텐츠 보안 정책(CSP)으로 외부 연결을 막아 두었습니다.
- 마지막으로 바꾼 지 14일(1, 7, 30일로 변경 가능)이 지나면, 다음에 사이트를 열 때 저장된 내용을 지웁니다.
- 결과 엑셀에는 구역, 역할, 이름만 들어갑니다.

## 명단 파일

엑셀이나 CSV에서 `member_name`, `gender`(M/F), `birth_date`, `worship_pct`, `meeting_pct` 열을 읽습니다. 다른 열 이름이면 화면에서 직접 고를 수 있습니다.

## 실행과 테스트

`site/index.html`을 브라우저로 열면 됩니다. 설치할 것은 없습니다.

```bash
for t in test/*.js; do node "$t"; done
```

## 배포

`site` 폴더가 `gh-pages` 브랜치로 올라가고, GitHub Pages가 그 브랜치를 보여줍니다.

```bash
git subtree push --prefix site origin gh-pages
```

## 사용한 것

- [SheetJS](https://sheetjs.com) (Apache-2.0)
- Gasoek One, IBM Plex Sans KR (SIL Open Font License)
