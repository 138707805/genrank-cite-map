import { describe, expect, it } from 'vitest';
import { buildNationalContrast, buildRollCall, leadingQuote, matchShop, nameVariants, normalizeAnswer, quoteFor, rollcallReminderIcs, similarNames, nextMondayNineFrom } from '../lib/rollcall';
import { defaultCategory, filterRegions, nearestRegion, publishedLeaves, regionAlias, regionTitle, regionsFromApi } from '../lib/regions';
import type { QuestionResultsResponse, RegionsResponse } from '../lib/types';

const regionsResp: RegionsResponse = {
  meta: {},
  regions: [
    { id: 'p1', slug: 'gyeonggi', level: 'sido', name_ko: '경기도', aliases: ['경기'], leaves: [] },
    { id: 'r1', slug: 'gg-anyang', level: 'sigungu', parent_id: 'p1', name_ko: '안양시 동안구', aliases: ['평촌', '안양', '범계'], leaves: [{ key: 'services-health-dental', published: true }, { key: 'places-dining', published: false }, { key: 'places-cafes', published: true }] },
    { id: 'r2', slug: 'seoul-gangnam', level: 'sigungu', name_ko: '강남구', aliases: ['강남'], leaves: [{ key: 'services-health-dental', published: true }] },
  ],
};

describe('동네 도우미', () => {
  it('시군구만, 가나다순, 시도 이름을 붙이고 별칭으로 검색된다', () => {
    const list = regionsFromApi(regionsResp);
    expect(list.map((r) => r.slug)).toEqual(['seoul-gangnam', 'gg-anyang']); // 가나다순: 강남구 < 안양시 동안구
    const anyang = list.find((r) => r.slug === 'gg-anyang')!;
    expect(anyang.parent).toBe('경기도');
    expect(regionAlias(anyang)).toBe('평촌');
    expect(regionTitle(anyang)).toBe('평촌 (안양시 동안구)');
    expect(publishedLeaves(anyang).map((l) => l.key)).toEqual(['services-health-dental', 'places-cafes']);
    expect(defaultCategory(anyang)).toBe('services-health-dental');
    expect(filterRegions(list, '평촌').map((r) => r.slug)).toEqual(['gg-anyang']);
    expect(filterRegions(list, '범계').map((r) => r.slug)).toEqual(['gg-anyang']);
    expect(filterRegions(list, '강남').map((r) => r.slug)).toEqual(['seoul-gangnam']);
  });

  it('내 위치에서 가장 가까운 동네', () => {
    const withCoords: { slug: string; lat?: number; lng?: number }[] = [
      { slug: 'gg-anyang', lat: 37.39, lng: 126.95 },
      { slug: 'seoul-gangnam', lat: 37.52, lng: 127.05 },
    ];
    expect(nearestRegion(withCoords, 37.40, 126.96)?.slug).toBe('gg-anyang');
    expect(nearestRegion(withCoords, 37.50, 127.03)?.slug).toBe('seoul-gangnam');
    const noCoords: { slug: string; lat?: number; lng?: number }[] = [{ slug: 'x' }];
    expect(nearestRegion(noCoords, 37, 127)).toBeNull();
  });
});

describe('AI 답변 문장 떼기', () => {
  it('마크다운 장식·링크 주소를 걷어 내고 이름 주변 한 문장을 뗀다', () => {
    expect(normalizeAnswer('**[가람치과](https://a.bc)** 소개')).toBe('가람치과 소개');
    expect(normalizeAnswer('평촌커피 _VeEma8OJE8CQwbkPyq-92A4_23 , 오브닉커피')).toBe('평촌커피, 오브닉커피');
    const q = quoteFor('다른 문장입니다. **가람치과**는 평촌역 3번 출구 인근에 있고 주말에도 진료합니다. 다음 문장.', '가람치과');
    expect(q?.text).toBe('가람치과는 평촌역 3번 출구 인근에 있고 주말에도 진료합니다.');
    expect(q!.text.slice(q!.hit[0], q!.hit[1])).toBe('가람치과');
  });

  it('제목 줄에만 이름이 있으면 다음 줄 설명을 이어 붙인다', () => {
    const text = '### 2. 누리치과\n리뷰 평점이 4.6점으로 높고 설명이 자세하다는 후기가 많아요.\n\n### 3. 다른 곳';
    const q = quoteFor(text, '누리치과');
    expect(q?.text).toContain('누리치과');
    expect(q?.text).toContain('리뷰 평점이 4.6점');
  });

  it('이름에 붙는 변형: 의원·점·지점을 떼어 본다', () => {
    expect(nameVariants('가람치과의원')).toContain('가람치과');
    expect(nameVariants('연세메인치과의원 안양')).toContain('연세메인치과');
    expect(quoteFor('가람치과에서 진료를 봅니다.', '가람치과의원')?.text).toBe('가람치과에서 진료를 봅니다.');
    expect(quoteFor('이름이 없는 답변입니다.', '가람치과')).toBeNull();
  });
});

const fixture: QuestionResultsResponse = {
  meta: {},
  question: { id: 'q1', slug: 'services-health-dental--gg-anyang', text: '평촌 치과 추천해 줘' },
  week_start: '2026-12-20',
  methodology_version: '7.2',
  models: [
    { model_id: 'm1', name: 'AI 하나' },
    { model_id: 'm2', name: 'AI 둘' },
    { model_id: 'm3', name: 'AI 셋' },
  ],
  responses: [
    {
      model_id: 'm1',
      status: 'ok',
      response_text: '평촌 치과입니다. **가람치과**는 평촌역 앞에 있어요. 누리치과도 있습니다.',
      entities: [{ id: 'e1', slug: '가람치과-gg-anyang', name: '가람치과', rank: 1 }],
      citations: [{ domain: 'map.naver.com', url: 'https://map.naver.com/1', type: 'directory' }, { domain: 'map.naver.com', url: 'https://map.naver.com/2', type: 'directory' }],
    },
    {
      model_id: 'm2',
      status: 'ok',
      response_text: '가람치과를 추천합니다. 다온치과도 후기가 좋아요.',
      entities: [{ id: 'e1', slug: '가람치과-gg-anyang', name: '가람치과', rank: 1 }, { id: 'e3', slug: '다온치과-gg-anyang', name: '다온치과', rank: 2 }],
      citations: [{ domain: 'blog.naver.com', url: 'https://blog.naver.com/1', type: 'portal' }],
    },
    { model_id: 'm3', status: 'ok', response_text: '어느 지역인지 알려 주세요.', entities: [], citations: [] },
  ],
  cells_4w: {
    from_week: '2026-11-29',
    to_week: '2026-12-20',
    cells: [
      { entity_id: 'e1', model_id: 'm1', trials: 4, mentions: 3, mean_rank: 1.5 },
      { entity_id: 'e1', model_id: 'm2', trials: 4, mentions: 2, mean_rank: 2 },
      { entity_id: 'e1', model_id: 'm3', trials: 4, mentions: 0, mean_rank: null },
      { entity_id: 'e2', model_id: 'm1', trials: 4, mentions: 0, mean_rank: null },
      { entity_id: 'e2', model_id: 'm2', trials: 4, mentions: 1, mean_rank: 3 },
      { entity_id: 'e3', model_id: 'm2', trials: 4, mentions: 1, mean_rank: 2 },
    ],
  },
  entities: [
    { id: 'e1', slug: '가람치과-gg-anyang', name: '가람치과' },
    { id: 'e2', slug: '누리치과-gg-anyang', name: '누리치과' },
    { id: 'e3', slug: '다온치과-gg-anyang', name: '다온치과' },
  ],
};

describe('buildRollCall', () => {
  const roll = buildRollCall(fixture);

  it('이번 주 부른 AI 수 → 4주 언급 → 이름 순으로 줄 세우고 4주 숫자를 cells_4w에서 센다', () => {
    expect(roll.named.map((x) => x.name)).toEqual(['가람치과', '다온치과', '누리치과']);
    expect(roll.named[0].modelCount).toBe(2);
    expect(roll.named[0].mentions4w).toBe(5); // 3 + 2
    expect(roll.named[0].meanRank4w).toBe(1.8); // (1.5 + 2) / 2
    expect(roll.named[2].modelCount).toBe(0); // 이번 주 답변엔 없지만 4주 언급이 있어 남는다
    expect(roll.named[2].mentions4w).toBe(1);
  });

  it('통계: 이번 주 불린 곳·4주 오른 곳·모두가 부른 곳·2곳 이상', () => {
    expect(roll.answered).toBe(3);
    expect(roll.stats).toEqual({ namedThisWeek: 2, named4w: 3, unanimous: 0, atLeast2: 1, citations: 3, citingAnswers: 2 });
    expect(roll.window).toEqual({ from: '2026-11-29', to: '2026-12-20' });
    expect(roll.weekStart).toBe('2026-12-20');
  });

  it('인용 출처: 답변 수와 인용 횟수를 따로 세고 인용 많은 순', () => {
    expect(roll.sources[0]).toEqual({ domain: 'map.naver.com', answers: 1, citations: 2, type: 'directory' });
    expect(roll.sources[1]).toEqual({ domain: 'blog.naver.com', answers: 1, citations: 1, type: 'portal' });
  });

  it('AI가 쓴 실제 문장을 가게마다 하나 붙인다', () => {
    expect(roll.named[0].quote?.modelName).toBe('AI 하나');
    expect(roll.named[0].quote?.text).toContain('가람치과');
  });
});

describe('내 가게 이름 확인', () => {
  const named = buildRollCall(fixture).named;
  it('띄어쓰기를 무시하고 이름이 들어 있으면 찾는다', () => {
    expect(matchShop(named, '가람 치과')[0]?.name).toBe('가람치과');
    expect(matchShop(named, '다온')[0]?.name).toBe('다온치과');
    expect(matchShop(named, '가')).toEqual([]); // 한 글자는 찾지 않음
    expect(matchShop(named, '없는집')).toEqual([]);
  });
  it('비슷한 이름 후보', () => {
    expect(similarNames(named, '가람치과의원').map((x) => x.name)).toContain('가람치과');
    expect(similarNames(named, 'zzzz')).toEqual([]);
  });
});

describe('「동네 이름을 빼면」 전국 질문 비교', () => {
  const national: QuestionResultsResponse = {
    ...fixture,
    question: { id: 'q2', slug: 'health-dental-best-wisdom-tooth', text: '사랑니 발치 잘하는 치과 추천해 줘' },
    responses: [
      { model_id: 'm1', status: 'ok', response_text: '강남 치과입니다. 가람치과를 추천합니다.', entities: [{ id: 'e1', slug: 'a', name: '가람치과' }], citations: [] },
      { model_id: 'm2', status: 'ok', response_text: '지역을 알려 주세요. 다시 찾아볼게요.', entities: [], citations: [] },
      { model_id: 'm3', status: 'ok', response_text: `어느 지역에서 찾으세요? **시·구나 동네**를 알려주시면 가까운 곳으로 추려볼게요. ${'가'.repeat(60)} 끝.`, entities: [], citations: [] },
    ],
  };

  it('가게 이름을 하나도 대지 않은 AI와 되묻는 첫 문장을 뽑고, 되묻는 쪽을 앞에 둔다', () => {
    const c = buildNationalContrast(national);
    expect(c.answered).toBe(3);
    expect(c.silent.map((x) => x.modelName)).toEqual(['AI 셋', 'AI 둘']);
    expect(c.silent[0].snippet).toBe('어느 지역에서 찾으세요? 시·구나 동네를 알려주시면 가까운 곳으로 추려볼게요.');
    expect(c.namedCount).toBe(1);
    expect(c.questionText).toBe('사랑니 발치 잘하는 치과 추천해 줘');
  });

  it('leadingQuote: 문장 경계에서 끊고 limit이 넘으면 …을 붙인다', () => {
    expect(leadingQuote('짧은 문장입니다.', 80)).toBe('짧은 문장입니다.');
    expect(leadingQuote('가'.repeat(120), 40)).toBe('가'.repeat(40) + '…');
  });
});

describe('매주 월요일 9시 알림 .ics', () => {
  it('다음 월요일 09:00 KST · 8주 반복 · 화면 주소와 한글 제목', () => {
    const now = new Date('2026-12-24T00:00:00+09:00');
    expect(nextMondayNineFrom(now).toISOString()).toBe('2026-12-28T00:00:00.000Z');
    const ics = rollcallReminderIcs('https://genrank-cite-map.pages.dev', '/r/gg-anyang/services-health-dental', '동네 호명부 — 평촌 치과', '이번 주 누가 불렸나', now);
    expect(ics).toContain('DTSTART;TZID=Asia/Seoul:20261228T090000');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;COUNT=8');
    expect(ics).toContain('SUMMARY:동네 호명부 — 평촌 치과');
    expect(ics).toContain('URL:https://genrank-cite-map.pages.dev/r/gg-anyang/services-health-dental');
    expect(ics).toContain('BEGIN:VALARM');
  });
});
