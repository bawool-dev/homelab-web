// 홈 화면의 "나" 소개 콘텐츠 (데모용 예시 문구 — 실제 내용으로 바꿔 주세요).
// 추후 관리자 화면에서 수정하려면 profile 테이블 확장(Flyway V2) 후 API로 옮기면 됩니다.

export type Tone = 'marigold' | 'sage' | 'blush' | 'sky';

/** 히어로 아래 짧은 자기소개 */
export const intro =
  '문제는 원인부터, 기술은 원리부터 이해해야 마음이 놓입니다. 스스로 납득할 수 있는 수준까지 파고든 기록을 이곳에 모아 둡니다.';

/** 히어로 문장 "○○하는 BW입니다"에 돌아가며 들어가는 모습들 */
export const facets: string[] = [
  '원인을 끝까지 파고드는',
  '스스로 납득할 때까지 검증하는',
  '근거 있는 반대 의견을 반기는',
  '결과보다 원리가 궁금한',
  '더 나은 방법이 보이면 다시 고치는',
];

/** 히어로 데이터시트 — 강점과 그 대가를 나란히 적는다 (좋은 면만 적지 않는 것도 성격의 일부) */
export const traits: Array<{ trait: string; strength: string; tradeoff: string }> = [
  { trait: '분석', strength: '표면보다 근본 원인을 해결', tradeoff: '검증이 길어질 때가 있음' },
  { trait: '기준', strength: '더 나은 방법을 끝까지 비교', tradeoff: '결정 뒤에도 다시 따져 봄' },
  { trait: '책임', strength: '맡은 일은 끝까지 마무리', tradeoff: '책임 범위를 스스로 넓힘' },
  { trait: '공정', strength: '근거 있는 의견은 수용', tradeoff: '부당한 상황엔 에너지를 씀' },
  { trait: '자율', strength: '스스로 판단하고 결정', tradeoff: '권한 없는 책임은 힘들어함' },
  { trait: '학습', strength: '원리를 이해하고 넘어감', tradeoff: '성취 후 만족이 짧은 편' },
];

/** 스크롤하면 단어가 차례로 진해지는 선언 문장 (줄 단위) */
export const manifesto: string[] = [
  '근거로 이야기하고,',
  '원리를 이해한 뒤에 넘어가며,',
  '오래 갈 수 있는 속도로 일합니다.',
];

/** 일하는 기준 */
export const principles: Array<{ no: string; title: string; body: string }> = [
  { no: '01', title: '근거로 이야기합니다', body: '의견이 달라도 근거가 있으면 받아들이고, 저도 근거를 먼저 내놓습니다.' },
  { no: '02', title: '권한과 책임은 함께', body: '결정할 수 있는 범위만큼 책임지는 환경에서 가장 잘 일합니다.' },
  { no: '03', title: '원리를 이해하고 넘어갑니다', body: '돌아가는 것보다 왜 돌아가는지가 중요합니다. 그래서 직접 만들어 봅니다.' },
  { no: '04', title: '오래 갈 수 있는 속도로', body: '큰 성공보다 안정적이고 여유 있는 일상이 목표입니다. 지속 가능한 방식을 고릅니다.' },
];

/** 일하는 방식 — 세 단계 카드. glow는 카드 배경 빛번짐 위치(%) */
export const approach: Array<{ no: string; word: string; title: string; body: string; glow: string }> = [
  {
    no: '01',
    word: 'Dig',
    title: '원인까지 파고들기',
    body: '증상을 고치기 전에 왜 생겼는지부터 봅니다. 로그와 재현으로 근본 원인을 찾습니다.',
    glow: '20% 15%',
  },
  {
    no: '02',
    word: 'Verify',
    title: '납득할 때까지 검증하기',
    body: '돌아간다고 끝내지 않습니다. 테스트와 비교로 왜 맞는지 확인하고 넘어갑니다.',
    glow: '80% 35%',
  },
  {
    no: '03',
    word: 'Apply',
    title: '오래 가게 적용하기',
    body: '배운 것을 운영할 수 있는 형태로 남깁니다. 자동화하고, 문서로 정리합니다.',
    glow: '45% 85%',
  },
];

/** About 페이지 자주 받는 질문 */
export const faq: Array<{ q: string; a: string }> = [
  {
    q: '이 사이트는 무엇으로 만들었나요?',
    a: 'React와 Spring Boot로 직접 만들었고, 집에 있는 Proxmox 서버의 가상 머신에서 Docker로 돌리고 있습니다.',
  },
  {
    q: '홈랩은 어떻게 구성되어 있나요?',
    a: 'Proxmox 위에 서비스별 가상 머신을 나눠 두고, 백업과 복구를 주기적으로 연습합니다. 자세한 내용은 IT Lab에 정리해 두었어요.',
  },
  {
    q: 'IT Lab 글은 어떤 기준으로 쓰나요?',
    a: '직접 겪고 해결한 문제만 씁니다. 원인, 시도한 방법, 최종 해결과 그 이유를 순서대로 남깁니다.',
  },
  {
    q: '연락은 어떻게 하면 되나요?',
    a: '페이지 위쪽 연락처의 메일로 보내 주세요. 보통 하루 이틀 안에 답장합니다.',
  },
];

/** 요즘의 나 */
export const now = {
  asOf: '2026년 12월',
  items: [
    { label: '만드는 중', value: 'Proxmox 위에 개인 홈페이지 올리기' },
    { label: '배우는 중', value: 'React 인터랙션과 모션 디자인' },
    { label: '읽는 중', value: '『도둑맞은 집중력』' },
    { label: '빠져 있는 것', value: '핸드드립 원두 비교해 보기' },
  ],
};

/** 취미·관심사 — size: wide는 두 칸을 차지 */
export const interests: Array<{
  title: string;
  line: string;
  more: string;
  tone: Tone;
  wide?: boolean;
}> = [
  {
    title: '홈랩',
    line: '집 한쪽의 작은 서버실',
    more: '직접 굴려 봐야 이해가 되는 편이라, 회사에서 쓰는 기술을 집에서 작게 다시 만들어 봅니다. 이 사이트도 거기서 돌아가요.',
    tone: 'sage',
    wide: true,
  },
  {
    title: '커피',
    line: '원두마다 메모를 남겨요',
    more: '같은 원두도 물 온도와 분쇄도에 따라 맛이 달라지는 게 재미있어서, 내릴 때마다 기록합니다.',
    tone: 'marigold',
  },
  {
    title: '산책',
    line: '막힐 땐 일단 걷기',
    more: '풀리지 않는 문제는 책상보다 길 위에서 더 잘 풀리더라고요. 동네 골목을 자주 걷습니다.',
    tone: 'sky',
  },
  {
    title: '기록',
    line: '배운 건 글로 남기기',
    more: '트러블슈팅을 하고 나면 꼭 글로 정리합니다. 몇 달 뒤의 제가 가장 고마워하는 습관이에요.',
    tone: 'blush',
    wide: true,
  },
];

/** 걸어온 길 (오래된 순) */
export const journey: Array<{ year: string; title: string; note: string }> = [
  { year: '2019', title: '처음 서버를 만져 보다', note: '남는 노트북에 리눅스를 깔고 밤새 SSH 접속을 붙잡고 있었어요.' },
  { year: '2021', title: '개발을 업으로', note: '백엔드 개발자로 일을 시작했습니다. 운영까지 보는 게 좋았어요.' },
  { year: '2024', title: '집에 홈랩을 꾸리다', note: 'Proxmox로 가상화 환경을 만들고, 백업과 복구를 직접 겪어 봤습니다.' },
  { year: '2026', title: '이 사이트를 열다', note: '만들고 배운 것들을 한곳에 모으기로 했어요.' },
];
