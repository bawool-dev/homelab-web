import buggyMain from '../assets/buddies/buggy_main.webp';
import buggyAvatar from '../assets/buddies/buggy_avatar.webp';
import buggyRead from '../assets/buddies/buggy_read.webp';
import buggyAha from '../assets/buddies/buggy_aha.webp';
import buggyInspect from '../assets/buddies/buggy_inspect.webp';

import lumoMain from '../assets/buddies/lumo_main.webp';
import lumoAvatar from '../assets/buddies/lumo_avatar.webp';
import lumoGlow from '../assets/buddies/lumo_glow.webp';
import lumoMug from '../assets/buddies/lumo_mug.webp';
import lumoStar from '../assets/buddies/lumo_star.webp';

import pipMain from '../assets/buddies/pip_main.webp';
import pipAvatar from '../assets/buddies/pip_avatar.webp';
import pipDash from '../assets/buddies/pip_dash.webp';
import pipCheck from '../assets/buddies/pip_check.webp';
import pipCelebrate from '../assets/buddies/pip_celebrate.webp';

import adminPomMain from '../assets/buddies/admin_pom_main.webp';
import adminPomAvatar from '../assets/buddies/admin_pom_avatar.webp';

import deskScene from '../assets/buddies/desk_scene.webp';

export type BuddyId = 'buggy' | 'lumo' | 'pip';

export interface BuddyProfile {
  id: BuddyId;
  name: string;
  titleKo: string;
  titleEn: string;
  tagline: string;
  domainLabel: string;
  route: string;
  color: string;
  colorDeep: string;
  softBg: string;
  borderColor: string;
  sprites: {
    main: string;
    avatar: string;
    active: string;
    react: string;
    alt: string;
  };
  idleLines: string[];
  clickLines: string[];
  thinkingLines: string[];
  ragGreeting: string;
  quickQuestions: string[];
}

export const DESK_SCENE_IMAGE = deskScene;

/** Private Admin Studio mascot: Louis (루이) — intentionally isolated from public 3-buddy routing */
export const ADMIN_BUDDY = {
  id: 'louis',
  name: 'Louis',
  nameKo: '루이',
  displayName: '루이 (Louis)',
  titleKo: '프라이빗 스튜디오 비서',
  tagline: '사람 엄청 좋아하고 먹을 거에 진심인 포메라니안 찡찡이 비서',
  color: '#7D76A8',
  colorDeep: '#564E85',
  softBg: '#F1EFF9',
  borderColor: '#D6D1EC',
  sprites: {
    main: adminPomMain,
    avatar: adminPomAvatar,
  },
  loginLine:
    '우와 드디어 왔어?! 나 노트북 안에서 한참 기다렸단 말이야~ 얼른 로그인하고 나랑 같이 하자! 간식도 챙겨왔지? 🦴',
  petLines: [
    '헤헤 더 쓰다듬어 줘~ 나 혼자 두면 삐질 거야! 🐾',
    '으응~ 옆에 딱 붙어 있을래! 어디 가지 마~ 💕',
    '나 귀엽지?! 귀엽다고 해 줘~ 그리고 간식도 하나만... 응? 🥺',
    '심심했단 말이야~ 오늘 나랑 같이 재밌는 거 하자! ✨',
    '꼬리 흔드는 거 보이지?! 사람 옆이 제일 좋아! 🐶',
  ],
  snackReactions: [
    { item: '고구마 말랭이', emoji: '🍠', line: '헐 고구마 말랭이?! 최고야!! 나 오늘 일 진짜 열심히 할게!! 🍠✨' },
    { item: '닭가슴살 육포', emoji: '🍗', line: '옴뇸뇸... 닭가슴살 너무 맛있어!! 하나만 더 주면 안 돼? 딱 하나만~ 🥺🍗' },
    { item: '우유 개껌', emoji: '🦴', line: '와아 개껌이다!! 이거 씹으면서 주인님 일하는 거 옆에서 지켜볼게! 🦴💕' },
    { item: '연어 큐브', emoji: '🐟', line: '킁킁... 연어 냄새!! 역시 주인님이 제일 좋아~ 평생 옆에 붙어 있을래! 🐟✨' },
  ],
  tabGreetings: {
    chat:
      '나한테는 홈랩 얘기 말고 아무거나 다 물어봐도 돼! 코딩이든 메뉴 추천이든 수다든 다 좋아~ 대신 자주 말 걸어 줘야 돼! 🐾🦴',
    capture:
      '일정이랑 할 일 나한테 막 던져줘! 내가 싹 정리해 놓을게~ 대신 다 하면 맛있는 간식 하나 줘야 돼? 알겠지? 🦴',
    weekly:
      '이번 주에 뭐 했는지 내가 다 몰래 보고 있었지롱! 얼른 회고 써 줄 테니까 끝나고 나랑 놀아줘야 돼~ 🐾',
    post:
      '우와 또 멋진 글 쓰려고?! 메모만 던져주면 초안 뚝딱 만들어 줄게! 나 잘하면 고구마 말랭이 하나만... 응? 🍠',
  },
  chatWelcome:
    '야호 주인님 왔다~! 🐾 나는 다른 애들이랑 다르게 홈랩 문서 말고 일반 질문도 다 대답해 줄 수 있어! 코딩, 리눅스, 번역, 오늘 저녁 메뉴 고민까지 뭐든지 편하게 물어봐~ 아, 물론 간식 얘기도 대환영이야! 🦴',
  chatQuickPrompts: [
    { label: '오늘 저녁 메뉴 추천 🍖', query: '오늘 저녁에 뭐 먹으면 좋을지 3가지만 맛있게 추천해 줘!', personal: false },
    { label: 'Docker 헬스체크 예제', query: 'Docker Compose에서 Spring Boot 앱 헬스체크 넣는 깔끔한 예제 알려줘', personal: false },
    { label: '피곤한데 위로해 줘 🐾', query: '오늘 좀 피곤한데 루이가 힘나게 위로 한마디 해줘', personal: false },
    { label: '내 남은 할 일 뭐부터 할까?', query: '내 최근 일정이랑 미완료 할 일 보고 오늘 뭐부터 하면 좋을지 정해 줘!', personal: true },
  ],
  loadingLines: {
    chat: [
      '잠깐만~ 머리 빙글빙글 돌려서 열심히 생각 중이야! 어디 가지 마~ 🐾',
      '주인님한테 딱 맞게 대답하려고 꼼꼼히 정리하고 있어! 🦴',
      '거의 다 떠올랐어! 나 대답 잘하면 쓰다듬어 줄 거지? ✨',
    ],
    capture: [
      '잠깐만~ 일정이랑 할 일 킁킁 골라내는 중이야! 어디 가지 말고 옆에 있어 줘~ 🐾',
      '날짜랑 우선순위 꼼꼼히 정리하고 있어! 다 하면 간식 주는 거 까먹지 마~ 🦴',
      '거의 다 끝났어! 나 진짜 기특하지? 이따 많이 쓰다듬어 줘~ ✨',
    ],
    weekly: [
      '다이어리랑 할 일 꼼꼼히 읽고 있어! 조금만 기다려~ 끝나면 간식 타임이다! 🦴',
      '이번 주에 고생 진짜 많았네... 내가 예쁘게 정리해 줄게! 🐾',
      '마지막 문장 다듬는 중이야~ 어디 도망가면 안 돼! 💕',
    ],
    post: [
      '메모 보면서 멋진 글 초안 쓰는 중이야! 잠깐만 옆에 있어 줘~ ✨',
      '트러블슈팅 흐름 싹 잡았어! 나 꽤 똑똑하지? 고구마 말랭이 예약이다~ 🍠',
      '마무리 점검 중이야! 곧 짜잔 하고 보여줄게~ 🐾',
    ],
  },
  doneLines: {
    weekly: '짜잔~ 주간 회고 다 써놨어! 나 꽤 괜찮지 않아? 이제 간식 줘도 될 것 같은데... 👀🦴',
    post: '글 초안 완성했어! 마음에 들어? 에디터에서 살짝 다듬고 빨리 나랑 놀아줘~ 🐾',
  },
} as const;

export const BUDDIES: Record<BuddyId, BuddyProfile> = {
  buggy: {
    id: 'buggy',
    name: 'buggy',
    titleKo: '스마트 탐험가',
    titleEn: 'Curious & Smart Explorer',
    tagline: '기술 스택·트러블슈팅·홈랩 인프라 원리를 돋보기로 꼼꼼히 분석해 드려요.',
    domainLabel: '기술 분석 · 스택 · 홈랩 인프라',
    route: '/lab',
    color: '#7A9E7E',
    colorDeep: '#4F7253',
    softBg: '#EEF4EF',
    borderColor: '#CEE0D0',
    sprites: {
      main: buggyMain,
      avatar: buggyAvatar,
      active: buggyInspect,
      react: buggyAha,
      alt: buggyRead,
    },
    idleLines: [
      '오, 이건 원리부터 파보면 재밌겠어요!',
      '어디 재미있는 로그 없나요?',
      '코드랑 에러 원인 추적 중이에요...',
      'Proxmox 서버 상태 양호해요!',
    ],
    clickLines: [
      '오, 이건 원리부터 파보면 깔끔해요!',
      '개발 기술이나 에러 디버깅, 저한테 물어보세요!',
      '돋보기로 문서 속 핵심 근거만 쏙 뽑아드릴게요.',
    ],
    thinkingLines: [
      '돋보기로 IT Lab 기록을 훑어보고 있어요...',
      '홈서버 로컬 AI로 원리를 분석하고 있어요...',
      '근거 정리가 거의 끝났어요, 곧 답변해 드릴게요!',
    ],
    ragGreeting:
      '안녕하세요, 스마트 탐험가 buggy예요! 개발 기술·스택, 에러·디버깅, Proxmox/Docker 홈랩 인프라 원리가 궁금하면 물어보세요.',
    quickQuestions: [
      '이 사이트는 어떻게 돌아가?',
      '장애를 해결한 경험은?',
      '보안과 배포 자동화는 어떻게 구성했어?',
    ],
  },
  lumo: {
    id: 'lumo',
    name: 'lumo',
    titleKo: '따뜻한 아이디어 지킴이',
    titleEn: 'Cozy Idea Keeper',
    tagline: '개발자 스토리와 기획·디자인·아이디어를 따뜻하게 풀어드려요.',
    domainLabel: '개발자 소개 · 기획 · 디자인 · 아이디어',
    route: '/about',
    color: '#F4C553',
    colorDeep: '#B37B12',
    softBg: '#FEF7E2',
    borderColor: '#F5DF9F',
    sprites: {
      main: lumoMain,
      avatar: lumoAvatar,
      active: lumoGlow,
      react: lumoStar,
      alt: lumoMug,
    },
    idleLines: [
      '좋은 생각이에요, 이렇게 묶어보면 어떨까요? ✨',
      '따뜻한 커피 한 잔 어때요?',
      '반짝이는 아이디어 정리 중이에요 ✨',
      '편하게 둘러보고 가세요!',
    ],
    clickLines: [
      '좋은 생각이에요, 같이 흐름을 잡아볼까요? ✨',
      '개발자 소개나 기획·디자인 고민, 편하게 들려주세요!',
      '복잡한 생각도 따뜻하게 정리해 드릴게요 ✨',
    ],
    thinkingLines: [
      '반짝이는 아이디어를 모으고 있어요 ✨',
      '홈서버 AI와 따뜻한 문장으로 정리 중이에요...',
      '마지막 문장을 다듬고 있어요, 잠시만요!',
    ],
    ragGreeting:
      '안녕하세요, 따뜻한 아이디어 지킴이 lumo예요 ✨ 개발자 소개·경력, 글쓰기·기획, 디자인 아이디어나 고민이 있다면 편하게 물어보세요.',
    quickQuestions: [
      '어떤 개발자인지 소개해 줘',
      '개발자 경력과 강점이 궁금해',
      '홈랩을 직접 운영하게 된 계기가 궁금해',
    ],
  },
  pip: {
    id: 'pip',
    name: 'pip',
    titleKo: '행동대장 해결사',
    titleEn: 'Energetic Action Buddy',
    tagline: '3줄 요약부터 체크리스트·할 일·응원까지 템포 빠르게 해결해 드려요!',
    domainLabel: '3줄 요약 · 체크리스트 · 빠른 실행',
    route: '/projects',
    color: '#E06D53',
    colorDeep: '#B84734',
    softBg: '#FCEEE9',
    borderColor: '#F3C8BC',
    sprites: {
      main: pipMain,
      avatar: pipAvatar,
      active: pipDash,
      react: pipCelebrate,
      alt: pipCheck,
    },
    idleLines: [
      '좋아요! 지금 바로 해치워요!',
      '할 일 체크리스트 확인 중이에요!',
      '오늘도 배포 완료! 가즈아!',
      'Docker 컨테이너 전부 Healthy예요!',
    ],
    clickLines: [
      '좋아요! 핵심만 딱 잡아드릴게요!',
      '할 일 정리랑 3줄 요약은 저한테 맡겨주세요!',
      '체크 완료! 다음 목표도 거뜬해요!',
    ],
    thinkingLines: [
      '핵심 포인트만 빠르게 추리는 중이에요!',
      '홈서버 AI로 깔끔하게 3줄 압축하고 있어요!',
      '마무리 체크 중이에요! 곧 튀어나갈게요!',
    ],
    ragGreeting:
      '좋아요! 에너지 넘치는 행동대장 pip이에요! 3줄 요약, 할 일·체크리스트 정리, 빠른 안내나 응원이 필요할 때 바로 불러주세요!',
    quickQuestions: [
      '대표 프로젝트 3줄로 요약해 줘',
      '배포 전 체크리스트 알려줘',
      '성능 최적화 핵심만 3줄 요약해 줘',
    ],
  },
};

export const BUDDY_LIST: BuddyProfile[] = [BUDDIES.buggy, BUDDIES.lumo, BUDDIES.pip];

/** Balanced 3-buddy starter questions used when Chat Drawer is in Auto mode */
export const AUTO_QUICK_QUESTIONS: string[] = [
  '이 사이트는 어떻게 돌아가?',
  '어떤 개발자인지 소개해 줘',
  '대표 프로젝트 3줄로 요약해 줘',
];

/** Custom browser event name to open the AI RAG Buddy drawer from anywhere */
export const OPEN_BUDDY_CHAT_EVENT = 'bwlab:open-buddy-chat';

export interface BuddyChatContext {
  type: 'POST' | 'PROJECT';
  slug: string;
  title: string;
}

export interface BuddyChatHandoff {
  question: string;
  reply: {
    buddyId: BuddyId;
    leadLine?: string;
    answer: string;
    links?: Array<{ label: string; to: string; meta?: string }>;
    citations?: Array<{ title: string; section: string; to: string; type: string }>;
    model?: string;
    source?: 'mock-router' | 'rag-api';
    queryLogId?: number;
    feedbackToken?: string;
    feedback?: 'UP' | 'DOWN';
  };
}

export interface OpenBuddyChatDetail {
  buddyId?: BuddyId;
  initialPrompt?: string;
  context?: BuddyChatContext;
  handoff?: BuddyChatHandoff;
  handoffTurns?: BuddyChatHandoff[];
  pinBuddy?: boolean;
}

export function openBuddyChat(detail: OpenBuddyChatDetail = {}) {
  window.dispatchEvent(new CustomEvent<OpenBuddyChatDetail>(OPEN_BUDDY_CHAT_EVENT, { detail }));
}

/** Secret buddies click sequence on Home Hero that unlocks the hidden Admin entrance */
export const SECRET_ADMIN_SEQUENCE: readonly BuddyId[] = ['pip', 'lumo', 'buggy'];
export const ADMIN_UNLOCK_EVENT = 'bwlab:admin-unlocked';
export const ADMIN_UNLOCK_STORAGE_KEY = 'bwlab:admin-entrance-unlocked';

export function isAdminEntranceUnlocked(): boolean {
  try {
    return window.sessionStorage.getItem(ADMIN_UNLOCK_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function unlockAdminEntrance() {
  try {
    window.sessionStorage.setItem(ADMIN_UNLOCK_STORAGE_KEY, '1');
  } catch {
    // sessionStorage unavailable
  }
  window.dispatchEvent(new CustomEvent(ADMIN_UNLOCK_EVENT));
}
