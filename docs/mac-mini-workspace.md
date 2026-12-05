# 맥 미니 관리자 작업실

공개 홈페이지와 산책은 Cloudflare Pages에서 실행된다. 공개 관제는 기본적으로 샘플을 보여준다. 로그인·비공개 상태 조회는 맥 미니의 별도 읽기 전용 서버가 맡는다. 손님의 브라우저에는 운영 서버 주소나 실행 기록을 전송하지 않는다.

## 관리자 서버

Python 3.10 이상으로 실행한다. 먼저 배포 폴더 밖에 소유자만 읽을 수 있는 비밀번호 파일을 만들고, 아래 명령의 경로를 지정한다.

```sh
node scripts/build-site.mjs
python3 scripts/owner-server.py --root _site --password-file /private/path/owner-password --feed-file /private/path/agents.json --port 4196
```

서버는 루프백에 바인딩한다. 같은 컴퓨터에서 `http://127.0.0.1:4196/?owner=1`을 연다. 브라우저는 HttpOnly 세션 쿠키를 쓰고, 관리자 로그아웃은 서버 세션을 폐기한다. 비밀번호 파일의 권한은 600 또는 400이어야 한다. 상태 파일을 생략하면 세 도구가 연결 대기로 표시된다.

개인 HTTPS 주소를 마련하면 역방향 프록시가 Host와 Origin을 보존하도록 구성하고 `--public-origin`에 해당 HTTPS origin을 전달한다. 공개 호스트의 `config/site.json`에 `ownerUrl`을 그 작업실 로그인 페이지로 지정하고 메타데이터를 동기화한다. 연결 전 공개 사이트는 대기 안내만 표시한다.

## 에이전트 연결

각 도구의 수집기가 아래 형식으로 최근 관측값을 기록한다. 파일은 임시 파일에 완성한 뒤 rename으로 교체한다. 아래 시각과 상태는 형식 예시다.

```json
{
  "providers": {
    "orca": {
      "observedAt": "2026-12-05T00:00:00Z",
      "agents": { "rodi": "working", "jarvis": "idle" }
    },
    "paseo": { "agents": {} },
    "herdr": { "agents": {} }
  }
}
```

수집기는 주민 키 `rodi`, `jarvis`, `yul`, `ludwig`, `anne`, `argos`와 상태 `idle`, `working`, `review`, `offline`을 사용한다. 각 도구의 선택 필드 `url`에는 관리자가 열 수 있는 HTTPS 작업실 주소를 지정한다. 서버는 파일에 포함된 다른 필드를 제외한다. 시간대가 있는 관측 시각을 기준으로 3분이 지난 기록은 갱신 지연으로 표시한다. 도구별 실제 수집기는 해당 환경의 데이터 소스가 정해진 뒤 연결한다.

공개 관제에 보낼 데이터는 별도 [공개 상태 계약](dashboard-contract.md)을 따른다. 비공개 상태 파일과 관리자 API는 공개 관제의 입력으로 사용하지 않는다.
