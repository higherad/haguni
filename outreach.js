// 카톡 발송(admin.html) 분류 로직 — 오픈채팅방 홍보글 → 업체별 분류·연락처. DOM 없음, node로 테스트
const HEADER = /^\[([^\]]+)\] \[(?:오전|오후) \d{1,2}:\d{2}\] ?/;
// 한 업체가 여러 분류에 들 수 있음. 어디에도 안 걸리면 '기타'
const CATS = {
  쇼핑: /스마트\s?스토어|[NC]\s?쇼핑|네이버\s?쇼핑|쇼핑\s?(?:순위|리워드|조회)|스토어[^\n]{0,10}(?:리워드|유입|순위|노출)|스토어\s?플러스|쿠팡|^[^\w\n가-힣]*쇼핑\s*$/im,
  플레이스: /플레이스|N\s?지도|영수증\s?리뷰|일키/i,
  블로그: /블로그|최블|준최|인블|기자단/,
};

function splitMessages(text) {
  const out = [];
  let cur = null;
  for (const line of text.replace(/\r/g, '').split('\n')) {
    const m = line.match(HEADER);
    if (m) { cur = { nick: m[1], body: line.slice(m[0].length) }; out.push(cur); }
    else if (cur) cur.body += '\n' + line;
  }
  return out;
}

function contacts(body) {
  const found = [];
  for (const m of body.matchAll(/https?:\/\/open\.kakao\.com\/(?:o|me)\/[A-Za-z0-9]+/g)) found.push({ kind: '오픈채팅', value: m[0].replace(/^http:/, 'https:') });
  for (const m of body.matchAll(/https?:\/\/pf\.kakao\.com\/_[A-Za-z0-9]+/g)) found.push({ kind: '채널', value: m[0].replace(/^http:/, 'https:') + '/chat' });
  // 한글은 \w가 아니라 [^\n\w]가 "문의", "->" 같은 사이 글자를 건너뜀. pf.kakao.com의 kakao는 앞의 '.'으로 제외
  for (const m of body.matchAll(/(?:카톡|카카오톡|개인톡|(?<![.\w])kakao)[^\n\w]{0,15}(?:ID\s*)?[:：]?\s*([A-Za-z][\w.-]{2,})/gi))
    if (!/^(?:https?|id)$/i.test(m[1])) found.push({ kind: 'ID', value: m[1] });
  const seen = new Set();
  return found.filter(c => !seen.has(c.value) && seen.add(c.value));
}

function classify(text) {
  const byKey = new Map();
  for (const { nick, body } of splitMessages(text)) {
    const cs = contacts(body);
    if (!cs.length) continue;
    const cats = Object.keys(CATS).filter(c => CATS[c].test(body));
    const links = cs.filter(x => x.kind !== 'ID').map(x => x.value);
    const ids = cs.filter(x => x.kind === 'ID').map(x => x.value);
    // 같은 업체 판단 키: 첫 링크, 없으면 첫 ID
    const key = links[0] || ids[0];
    const prev = byKey.get(key);
    if (prev) {
      const add = (a, vs) => vs.forEach(v => a.includes(v) || a.push(v));
      add(prev.nicks, [nick]); add(prev.cats, cats); add(prev.links, links); add(prev.ids, ids);
      prev.body = body.trim(); // 채팅은 아래가 최신 → 같은 업체 글이 여러 개면 마지막 글
    } else byKey.set(key, { key, nicks: [nick], cats, body: body.trim(), links, ids });
  }
  const rows = [...byKey.values()];
  for (const r of rows) if (!r.cats.length) r.cats.push('기타');
  return rows;
}

if (typeof module !== 'undefined') module.exports = { CATS, classify, contacts, splitMessages };
