// 프로그램 갈래는 제목에서 가른다.
// 첫 화면과 프로그램 목록이 함께 쓴다.
export const KINDS = ['장비교육', '아카데미', '강연', '청소년', '전시'];

export function kindOf(title = '') {
  if (/청소년/.test(title)) return '청소년';
  if (/장비교육/.test(title)) return '장비교육';
  if (/공유전|전시/.test(title)) return '전시';
  if (/아카데미/.test(title)) return '아카데미';
  if (/강연|렉쳐|lecture/i.test(title)) return '강연';
  return '';
}

// 제목 안의 < 나 〈 가 줄 끝에 혼자 남지 않게, 뒤 글자와 붙인다(보이지 않는 이음표 U+2060)
export const glueTitle = (title = '') => title.replace(/([<〈「])/g, '$1\u2060');

// 목록 순서: 최근 것이 위. 진행 날짜(startDate)를 적은 글은 그 날짜, 안 적은 글은 올린 날(_id 앞 여덟 자리)로 본다.
// 지난 프로그램을 나중에 올려도 제 날짜 자리에 놓이게 한다.
const when = (p) => {
  const t = p.startDate ? new Date(p.startDate).getTime() : NaN;
  return Number.isNaN(t) ? parseInt(String(p._id).slice(0, 8), 16) * 1000 || 0 : t;
};
export const byDate = (list) => [...list].sort((a, b) => when(b) - when(a));
