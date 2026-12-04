// Korean particles that agree with the word before them: jo('리스본', '으로') → '리스본으로', jo('라구사', '으로') → '라구사로'.
type P = '은' | '이' | '을' | '과' | '으로';
const PLAIN: Record<P, string> = { 은: '는', 이: '가', 을: '를', 과: '와', 으로: '로' };
// final consonant of each digit as read aloud (영 일 이 삼 사 오 육 칠 팔 구); 8 = ㄹ
const DIGIT = [21, 8, 0, 16, 0, 0, 1, 8, 8, 0];

function finalOf(word: string): number | null {
  for (let i = word.length - 1; i >= 0; i--) {
    const c = word.charCodeAt(i);
    if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28;
    if (c >= 48 && c <= 57) return DIGIT[c - 48];
    if (/[\s"'”’)\]」』.]/.test(word[i])) continue;
    return null;
  }
  return null;
}

export function jo(word: string, p: P): string {
  const f = finalOf(word);
  if (f === null) return `${word}${p}(${PLAIN[p]})`;
  if (p === '으로') return word + (f === 0 || f === 8 ? '로' : '으로');
  return word + (f ? p : PLAIN[p]);
}
