# BW.lab 로컬 AI Buddies 연동 가이드 (Magnitude / Ollama · Proxmox 64GB RAM)

> 대상 하드웨어: FIREBAT F2 (Intel) + 64GB RAM (Proxmox VE)  
> 연동 방식: Spring Boot OpenAI 호환 클라이언트 → 내부망 Magnitude(`:10100/inference/v1`) 또는 Ollama(`:11434/v1`)

---

## 1. 권장 아키텍처 (리소스 격리)

```text
[브라우저] ──HTTPS(443)──▶ [Nginx (SSE buffering off + 10r/m)]
                               │
                               ▼
                   [Spring Boot (/api/v1/ai/chat/stream)]
                    ├─ MariaDB 경량 RAG (공개 profile/post/project 상위 매칭)
                    ├─ Semaphore 동시성 제한 (기본 2건, 초과 시 429)
                    └─ OpenAI 호환 호출 (내부 사설 IP만 허용)
                               │
                               ▼
         [Proxmox 별도 LXC/VM: Magnitude (:10100) 또는 Ollama (:11434)]
```

- **웹 VM과 AI LXC/VM 분리 권장**: 64GB RAM 중 AI 전용 LXC/VM에 **16~32GB RAM**과 CPU 코어 일부만 할당하면, AI 추론이 CPU 100%를 사용해도 웹·MariaDB VM은 전혀 느려지지 않습니다.
- **절대 외부 포트포워딩 금지**: 공유기에서 `10100` / `11434` 포트는 외부로 열지 말고, AI LXC/VM 방화벽(UFW)에서도 **웹 VM 내부 IP만 허용**하세요.

---

## 2. 추천 모델 (FIREBAT F2 CPU + 64GB RAM 기준)

| 구분 | 추천 모델 예시 | 특징 |
| :--- | :--- | :--- |
| **1순위 (지능+속도 균형 · MoE)** | `Qwen3-30B-A3B` (GGUF Q4_K_M) | 전체 30B지만 토큰당 활성 3B → 64GB RAM을 최대한 활용하면서도 CPU 속도가 쾌적 |
| **2순위 (가장 빠른 응답)** | `Qwen3-4B` / `Qwen2.5-3B` / `Gemma-3-4B` | CPU-only에서도 초당 10~20토큰, 방문자 체감 응답 가장 빠름 |
| **3순위 (고품질 Dense 실험)** | `Gemma-3-12B` / `Qwen2.5-7B` | SSE 스트리밍으로 대기 체감 완화, 실제 속도 측정 후 선택 |

> 참고: Qwen3 등 추론 모델이 출력하는 `<think>...</think>` 블록은 Spring Boot의 `ThinkTagStreamFilter`가 실시간으로 자동 제거합니다.

---

## 3. 집 Proxmox 서버(AI LXC/VM) 설치 절차

### 방법 A: Magnitude 설치 및 실행 (추천)
```bash
# 1) Magnitude CLI 설치 (Ubuntu 24.04 LXC/VM)
curl -fsSL https://magnitude.dev/install.sh | sh

# 2) 내부망에서 웹 VM이 접속할 수 있게 바인딩 후 실행
# (실제 바인딩 옵션은 설치된 magnitude 버전에 맞춰 magnitude serve --help 확인)
magnitude serve --host 0.0.0.0 --port 10100

# 3) 설치된 모델 ID 확인
curl -s http://127.0.0.1:10100/inference/v1/models
```

### 방법 B: Ollama로 교체/테스트할 때
```bash
curl -fsSL https://ollama.com/install.sh | sh
ollama pull qwen3:4b   # 또는 gemma3:4b, qwen3:30b-a3b

# systemd override에 OLLAMA_HOST=0.0.0.0:11434 설정 후 재시작
```

### 필수 보안: UFW 방화벽 (AI LXC/VM에서 실행)
```bash
# 웹 VM 내부 IP가 예: 192.168.10.10 인 경우
sudo ufw allow from 192.168.10.10 to any port 10100 proto tcp
# Ollama를 쓰는 경우:
# sudo ufw allow from 192.168.10.10 to any port 11434 proto tcp
sudo ufw enable
```

---

## 4. 웹 VM `.env` 연결 및 배포

1. 웹 VM의 `.env` 파일에 아래 항목을 추가(또는 수정)합니다.
   ```env
   AI_ENABLED=true
   # Magnitude 사용 시:
   AI_BASE_URL=http://<AI-LXC-내부IP>:10100/inference/v1
   # Ollama 사용 시: http://<AI-LXC-내부IP>:11434/v1
   AI_MODEL=<GET /models 에서 확인한 모델 ID>
   AI_TIMEOUT_SECONDS=120
   AI_MAX_TOKENS=512
   AI_MAX_CONCURRENT=2
   ```
2. 최신 코드 반영 및 재배포:
   ```bash
   git pull origin main
   ./infra/scripts/deploy.sh
   ```

---

## 5. 동작 검증 명령어

```bash
# 1) AI 상태 확인 (enabled: true, model명 확인)
curl -s https://<내-도메인>/api/v1/ai/status

# 2) SSE 실시간 스트리밍 테스트
curl -N -X POST https://<내-도메인>/api/v1/ai/chat/stream \
  -H "Content-Type: application/json" \
  -d '{"message":"BW.lab 홈랩 서버 구조 알려줘","buddyId":"buggy"}'
```

- 만약 AI LXC/VM을 꺼두거나 `AI_ENABLED=false`로 두면, 프론트엔드 AI Buddies는 에러 화면 대신 자동으로 기존 `mock-router` 응답으로 부드럽게 폴백합니다.
