// 공간 다섯 곳의 차례와 한 줄 소개. 첫 화면 공간 절(src/home/HomeSpaces.js)과 같은 말이다.
export const SPACE_ORDER = ['이메리얼룸01', '이메리얼룸02', '창작방앗간', '공존', '메이커스페이스'];

export const SPACE_TEXT = {
  이메리얼룸01: '상상(Imagine)이 현실(Real)이 되는 공간',
  이메리얼룸02: '상상(Imagine)이 현실(Real)이 되는 공간',
  창작방앗간: '창의성과 아이디어가 모여 작품이 흐르는 공간',
  공존: '다양한 분야의 사람들이 모여 서로 공존하는 공간',
  메이커스페이스: '3D프린터와 레이저각인기를 쓰는 공간',
};

// 사진을 모두 같은 칸(3:2)에 넣을 때 남길 자리. 안 적은 곳은 가운데
export const SPACE_FOCUS = {
  창작방앗간: '50% 62%',
  메이커스페이스: '0 50%',
};

// 본문이 아직 「작성중...」뿐인지(그 글은 화면에 내보이지 않는다)
export function isUnwritten(html = '') {
  if (/<img\b/i.test(html)) return false;
  const text = html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
  return text === '' || /^작성\s*중/.test(text);
}
