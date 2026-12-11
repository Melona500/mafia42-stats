(function () {
  "use strict";
  var M = window.M42, meta = M.meta, jobs = M.jobs, byId = {};
  jobs.forEach(function (j) { byId[j.id] = j; });
  var side = document.getElementById("side"), main = document.getElementById("main");
  var TABS = [["summary", "요약"], ["claims", "주장과 조결"], ["votes", "투표"], ["death", "죽음"], ["model", "추리 모형"], ["games", "판 기록"]];
  var KIND = { killed: "살해", executed: "처형", escaped_died: "도주 뒤 사망", assassinated: "암살", poisoned: "중독", night_raid: "야습", beast_attack: "짐승 습격", terror: "테러" };
  var CLAIM = { p: "경찰 계열", d: "의사", s: "특", n: "주장 없음", x: "첫 밤 사망" };
  var GROUPS = [["마피아", ["mafia"]], ["보조직업", ["support"]], ["경찰 계열", ["police"]], ["의사", ["doctor"]], ["특수직업", ["special"]]];
  var ui = { filter: "all", q: "", sort: 1, dir: -1 };
  var SPEC = meta.kind === "spectate";             // 랭크 관전 판 사이트 (site/spectate/). 리플레이 판과 따로 센다
  var SRC = SPEC ? "랭크 관전" : "랭크 8인 리플레이";

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pct(x, d) { return x == null ? "-" : (x * 100).toFixed(d == null ? 1 : d) + "%"; }
  function num(x) { return x == null ? "-" : Number(x).toLocaleString("ko-KR"); }
  function fix(x, d) { return x == null ? "-" : Number(x).toFixed(d == null ? 2 : d); }
  function pts(x) { return x == null ? "-" : (x > 0 ? "+" : "") + Number(x).toFixed(1); }
  function ptsCls(x) { return x == null ? '<span class="muted">-</span>' : '<span class="' + (x > 0 ? "win" : x < 0 ? "lose" : "muted") + '">' + pts(x) + "</span>"; }
  function sc(j, k) { return j.score && j.score[k] && j.score[k].n ? j.score[k].mean : null; }
  // 직업 아이콘 (icons/직업id.png, 흰 그림 + 투명 배경)을 분류 색 네모 위에 올린다. 그림이 없으면 직업 이름의 첫 글자
  function dot(j, cls) {
    return '<span class="dot ' + j.cat + (cls ? " " + cls : "") + '" title="' + esc(j.ko) + '"><img src="icons/' + j.id + '.png" alt="" loading="lazy" ' +
      'onerror="this.parentNode.textContent=this.parentNode.title.charAt(0)"></span>';
  }
  function dotOf(icon, cls) { return byId[icon] ? dot(byId[icon], cls) : ""; }
  function jobName(icon) { return byId[icon] ? byId[icon].ko : icon; }
  function isMafia(icon) { return byId[icon] && byId[icon].team === "mafia"; }
  function card(label, value) { return '<div class="card"><small>' + label + "</small><b>" + value + "</b></div>"; }
  function kv(pairs) { return '<div class="kv">' + pairs.map(function (p) { return "<div><small>" + p[0] + "</small><b>" + p[1] + "</b></div>"; }).join("") + "</div>"; }
  function bar(label, share, text, cls) {
    return '<div class="bar"><span class="lab">' + label + '</span><span class="track"><span class="fill ' + (cls || "") + '" style="width:' +
      Math.max(0, Math.min(100, (share || 0) * 100)).toFixed(1) + '%"></span></span><span class="val">' + text + "</span></div>";
  }
  function table(heads, rows, opt) {
    opt = opt || {};
    var th = heads.map(function (x, i) { return "<th" + (opt.sort ? ' class="sort" data-sort="' + i + '"' : "") + ">" + x + (opt.sort && ui.sort === i ? (ui.dir < 0 ? " ▼" : " ▲") : "") + "</th>"; }).join("");
    var body = rows.map(function (r) { return "<tr" + (r.go ? ' class="click" data-go="' + r.go + '"' : "") + ">" + r.cells.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>"; }).join("");
    return "<table><thead><tr>" + th + "</tr></thead><tbody>" + body + "</tbody></table>";
  }
  function loadScript(src, done) {
    var s = document.createElement("script");
    src += "?v=" + encodeURIComponent(meta.made);      // 다시 만든 사이트에서는 브라우저가 예전 파일을 쓰지 않게 한다
    s.src = src;
    s.onload = function () { done(true); };
    s.onerror = function () { done(false); };
    document.head.appendChild(s);
  }

  // ------------------------------------------------------------ 옆 목록
  function renderSide(route, jobId) {
    var html = '<div class="brand"><b>마피아42 ' + SRC + "</b><span>" + num(meta.games) + "판 · " + meta.first + " ~ " + meta.last + "</span></div>";
    html += '<div class="nav switch"><a class="' + (SPEC ? "" : "on") + '" href="' + (SPEC ? "../index.html" : "index.html") + '">리플레이</a><a class="' +
      (SPEC ? "on" : "") + '" href="' + (SPEC ? "index.html" : "spectate/index.html") + '">랭크 관전</a></div>';
    html += '<div class="nav">' + [["overview", "개요"], ["compare", "직업 비교"], ["about", "출처 및 안내"]].map(function (n) {
      return '<button data-go="#/' + n[0] + '"' + (route === n[0] ? ' class="on"' : "") + ">" + n[1] + "</button>";
    }).join("") + "</div>";
    GROUPS.forEach(function (g) {
      var list = jobs.filter(function (j) { return g[1].indexOf(j.cat) >= 0; });
      if (!list.length) { return; }
      html += '<div class="group">' + g[0] + "</div>";
      list.forEach(function (j) {
        html += '<button class="job' + (jobId === j.id ? " on" : "") + '" data-go="#/job/' + j.id + '/summary">' + dot(j) + "<span>" + esc(j.ko) +
          '</span><span class="rate">' + pct(j.win[0]) + "</span></button>";
      });
    });
    side.innerHTML = html;
  }

  // ------------------------------------------------------------ 개요
  function overview() {
    var w = meta.mafia_win;
    var html = '<div class="head"><h1>개요</h1><span class="sub">' + SRC + " " + num(meta.games) + "판, 만든 때 " + meta.made + "</span></div><div class=\"body\">";
    html += '<div class="cards">' + card("판 수", num(meta.games)) + card("마피아팀 승률", pct(w[0])) + card("95% 구간", pct(w[1]) + " – " + pct(w[2])) +
      card("시민팀 승률", pct(1 - w[0])) + (meta.model_n ? card("추리 모형 낮 1 1순위", pct(meta.model[0])) : "") + "</div>";
    if (meta.live) {
      // 관전 판: 모형 1순위 적중 (투표 시작 직전, 판을 배우기 전). 산 마피아팀이 없는 시점은 세지 않는다
      var rate = function (c) { return c && c[1] ? pct(c[0] / c[1]) + ' <span class="muted">(' + c[0] + "/" + c[1] + ")</span>" : "-"; };
      html += '<div class="sec"><h2>모형 1순위 적중 (투표 시작 직전, 판을 배우기 전)</h2>' + table(["", "전체", "낮 1", "낮 2", "낮 3 이상", "최근"], [
        { cells: ["실시간 (관전 중 그 순간)", rate(meta.live.all), rate(meta.live["1"]), rate(meta.live["2"]), rate(meta.live["3"]), rate(meta.live.recent) + ' <span class="muted">최근 40</span>'] },
        { cells: ["오프라인 (판이 끝난 뒤 같은 정보로)", rate(meta.off.all), rate(meta.off["1"]), rate(meta.off["2"]), rate(meta.off["3"]), rate(meta.off.recent) + ' <span class="muted">최근 100</span>'] }]) +
        '<p class="note">관전 패킷에는 개인 표가 없어 표를 준 사람 통계는 비어 있고 받은 표만 센다. 산 마피아팀이 없는 시점(마지막 마피아팀이 도주한 뒤 그 낮)은 세지 않는다.</p></div>';
    }
    html += '<div class="sec"><h2>직업별 지표</h2><p class="note">줄을 누르면 그 직업으로 간다. ' + (SPEC ? "관전 판은 평균 8,000 RP 안팎의 랭크 판을 시작 직후부터 끝까지 본 것이다. 판 수가 적어 구간이 넓다." :
      "올라온 리플레이는 올린 사람이 고른 판이라 승률이 실제 랭크와 다를 수 있다 (출처 및 안내).") + "</p>" +
      '<p class="note">마지막 칸은 정답률이 아니라, 낮 1 투표 직전에 추리 모형이 이 직업 좌석에 준 마피아팀 확률의 평균이다. 모형의 정답률(1순위가 마피아팀인 비율)은 위 카드의 \'추리 모형 낮 1 1순위\'다.</p>' +
      table(["직업", "판", "승률", "95% 구간", "끝까지 생존", "첫 밤에 죽음", "낮 1에 처형·도주", "낮 1 평균 득표", "이 직업에게 준 마피아팀 확률 (낮 1 평균)"], jobs.map(function (j) {
        return { go: "#/job/" + j.id + "/summary", cells: ['<span class="name">' + dot(j) + esc(j.ko) + "</span>", num(j.games || j.n), "<b>" + pct(j.win[0]) + "</b>", pct(j.win[1]) + " – " + pct(j.win[2]),
          pct(j.fate[6]), pct(j.fate[0]), pct(j.recv.ex), fix(j.recv.votes), j.model["1"] ? pct(j.model["1"].p) : "-"] };
      })) + "</div>";
    var days = meta.days, total = meta.games, d1 = meta.d1, d1n = (d1["마피아팀"] || 0) + (d1["시민팀"] || 0) + (d1["없음"] || 0);
    html += '<div class="grid2"><div class="sec"><h2>판 길이 (마지막으로 투표한 낮)</h2>' + Object.keys(days).map(function (k) {
      return bar("낮 " + (k === "7" ? "7 이상" : k), days[k] / total, num(days[k]) + "판 · " + pct(days[k] / total));
    }).join("") + '</div><div class="sec"><h2>낮 1의 처형</h2>' +
      bar("마피아팀을 처형·도주", (d1["마피아팀"] || 0) / d1n, pct((d1["마피아팀"] || 0) / d1n), "green") +
      bar("시민팀을 처형", (d1["시민팀"] || 0) / d1n, pct((d1["시민팀"] || 0) / d1n), "red") +
      bar("처형 없음 (동률·부결)", (d1["없음"] || 0) / d1n, pct((d1["없음"] || 0) / d1n), "gray") + "</div></div></div>";
    html = html.replace(/<\/div>$/, "") + crit1Table() + "</div>";
    main.innerHTML = html;
  }
  // 첫날 조크 [사용자: 첫날 조크가 가능한 직업은 한정되어 있다]: 낮 1 투표가 시작될 때까지 조크를 낸 좌석의 실제 직업
  function crit1Table() {
    var list = jobs.filter(function (j) { return j.crit1 && j.crit1.n; }), all = 0;
    if (!list.length) { return ""; }
    list.forEach(function (j) { all += j.crit1.n; });
    list.sort(function (a, b) { return b.crit1.n - a.crit1.n; });
    return '<div class="sec"><h2>첫날 조크를 낸 사람의 실제 직업</h2><p class="note">낮 1 투표가 시작될 때까지 직업을 숨기고 조사로 마피아를 찾았다고 한 좌석 ' + num(all) +
      "개를 실제 직업으로 나눴다. '그 직업 중'은 낮 1 투표 때 살아 있던 그 직업 좌석 중 조크를 낸 비율, '대상이 실제 마피아팀'은 조크로 지목한 좌석이 정말 마피아팀이었던 비율이다. " +
      "마피아팀의 거짓 조크는 대부분 시민을 지목한다.</p>" +
      table(["직업", "조크 낸 좌석", "조크 중 비율", "그 직업 중", "대상이 실제 마피아팀"], list.map(function (j) {
        return { go: "#/job/" + j.id + "/claims", cells: ['<span class="name">' + dot(j) + esc(j.ko) + "</span>", num(j.crit1.n), pct(j.crit1.n / all), pct(j.crit1.rate),
          j.crit1.m ? pct(j.crit1.true) + ' <span class="muted">' + num(j.crit1.m) + "명</span>" : "-"] };
      })) + "</div>";
  }

  // ------------------------------------------------------------ 직업 비교
  var COLS = [
    ["직업", function (j) { return j.ko; }, function (j) { return '<span class="name">' + dot(j) + esc(j.ko) + "</span>"; }],
    ["판", function (j) { return j.games || j.n; }, function (j) { return num(j.games || j.n); }],
    ["승률", function (j) { return j.win[0]; }, function (j) { return "<b>" + pct(j.win[0]) + "</b>"; }],
    ["끝까지 생존", function (j) { return j.fate[6]; }, function (j) { return pct(j.fate[6]); }],
    ["첫 밤에 죽음", function (j) { return j.fate[0]; }, function (j) { return pct(j.fate[0]); }],
    ["암살당함", function (j) { return j.fate[4]; }, function (j) { return pct(j.fate[4]); }],
    ["낮 1에 처형·도주", function (j) { return j.recv.ex; }, function (j) { return pct(j.recv.ex); }],
    ["첫날 경찰 주장", function (j) { return share(j, 0); }, function (j) { return pct(share(j, 0)); }],
    ["첫날 의사 주장", function (j) { return share(j, 1); }, function (j) { return pct(share(j, 1)); }],
    ["첫날 조크", function (j) { return j.crit1 ? j.crit1.rate : null; }, function (j) { return j.crit1 ? pct(j.crit1.rate) : "-"; }],
    ["낮 1 표가 마피아팀에게", function (j) { return v1(j, "maf"); }, function (j) { return pct(v1(j, "maf")); }],
    ["마피아팀 반론에 찬성", function (j) { return j.yes.m.yes; }, function (j) { return pct(j.yes.m.yes); }],
    ["시민팀 반론에 찬성", function (j) { return j.yes.c.yes; }, function (j) { return pct(j.yes.c.yes); }],
    ["준 마피아팀 확률 (낮 1 평균)", function (j) { return j.model["1"] ? j.model["1"].p : null; }, function (j) { return j.model["1"] ? pct(j.model["1"].p) : "-"; }],
    ["모형 1순위로 찍힘", function (j) { return j.model["1"] ? j.model["1"].top : null; }, function (j) { return j.model["1"] ? pct(j.model["1"].top) : "-"; }],
    ["판마다 벌어지는 폭", function (j) { return j.model["1"] ? j.model["1"].sd : null; }, function (j) { return j.model["1"] && j.model["1"].sd != null ? "±" + (j.model["1"].sd * 100).toFixed(1) + "%p" : "-"; }],
    ["첫 밤 확성기", function (j) { return j.mg ? j.mg[0] : null; }, function (j) { return j.mg ? pct(j.mg[0]) : "-"; }],
    ["둘째 밤 확성기", function (j) { return j.mg ? j.mg[1] : null; }, function (j) { return j.mg ? pct(j.mg[1]) : "-"; }],
    ["말하기 점수", function (j) { return sc(j, "sp"); }, function (j) { return pts(sc(j, "sp")); }],
    ["듣기 점수", function (j) { return sc(j, "li"); }, function (j) { return pts(sc(j, "li")); }],
    ["국면 점수", function (j) { return sc(j, "ph"); }, function (j) { return pts(sc(j, "ph")); }]
  ];
  function share(j, i) { var t = 0; j.claim.forEach(function (c) { t += c.n; }); return t ? j.claim[i].n / t : null; }
  function v1(j, k) { return j.vote["1"] ? j.vote["1"][k] : null; }
  function compare() {
    var f = COLS[ui.sort][1];
    var list = jobs.slice().sort(function (a, b) {
      var x = f(a), y = f(b);
      if (x == null) { return 1; }
      if (y == null) { return -1; }
      return (x < y ? -1 : x > y ? 1 : 0) * ui.dir;
    });
    main.innerHTML = '<div class="head"><h1>직업 비교</h1><span class="sub">머리글을 누르면 그 값으로 줄을 세운다</span></div><div class="body"><div class="sec" style="overflow-x:auto">' +
      table(COLS.map(function (c) { return c[0]; }), list.map(function (j) { return { go: "#/job/" + j.id + "/summary", cells: COLS.map(function (c) { return c[2](j); }) }; }), { sort: true }) + "</div></div>";
  }

  // ------------------------------------------------------------ 안내
  function verdictTable() {
    var v = meta.verdict;
    if (!v || !v.table) { return ""; }
    var rows = [["V1", "낮 1", "1"], ["V2", "낮 2", "2"], ["V3+", "낮 3 이상", "3"]].filter(function (k) { return v.table[k[0]]; }).map(function (k) {
      var e = v.table[k[0]], s = v.seen[k[2] + "s"], p = v.seen[k[2] + "p"];
      return { cells: [k[1], pct(e.top1), e.tau == null ? "단정하지 않음" : "1순위 확률 " + Math.round(e.tau * 100) + "% 이상",
        e.tau == null ? "-" : pct(e.sure_n / e.n), pct(e.sure_hit), pct(e.rest_two),
        s ? num(s[0]) + " / " + num(s[1]) + " (" + pct(s[0] / s[1]) + ")" : "-", p ? num(p[0]) + " / " + num(p[1]) + " (" + pct(p[0] / p[1]) + ")" : "-"] };
    });
    return '<div class="sec"><h2>모형의 판정</h2><p class="note">낮 1에 모든 판에서 1순위를 맞히는 비율은 70%쯤이다. 그래서 모형이 확신하는 시점에만 <b>단정</b>하고 (\"N번이 마피아팀\"), ' +
      '나머지 시점에는 <b>둘 중 하나</b>로 말한다 (\"N번·M번 중 하나 이상이 마피아팀\"). 기준은 단정이 90% 맞도록 평가용 판에서 정했고, 적중 비율은 기준을 정할 때 쓰지 않은 판에서 잰 값이다. ' +
      "투표가 시작되기 직전, 게임 중 보이는 정보만 쓴 값이다. 오른쪽 두 칸은 이 사이트에 실린 판 전체에서 실제로 맞은 횟수다.</p>" +
      table(["시점", "전체 1순위", "단정하는 기준", "단정하는 판", "단정 적중", "나머지 판의 둘 중 하나", "이 사이트: 단정", "이 사이트: 둘 중 하나"], rows) + "</div>";
  }

  function about() {
    main.innerHTML = '<div class="head"><h1>출처 및 안내</h1></div><div class="body"><div class="sec"><h2>자료</h2>' +
      "<p>마피아42 공식 리플레이 공유 링크로 받은 일반 랭크게임 8인 판 " + num(meta.games) + "개다 (" + meta.first + " ~ " + meta.last + "). 커뮤니티에 올라온 링크를 모은 것이라, " +
      "올린 사람이 고른 판이다. 마피아팀이 이긴 판과 올린 사람이 마피아팀이었던 판이 실제보다 많다. 승률과 주장 비율은 '올라온 판에서의 값'으로 읽어야 한다.</p>" +
      "<p>2026-06-30 16시 전에 끝난 판은 규칙이 달라서(경찰의 '용의자' 능력이 있던 때) 넣지 않았다. 평가용으로 따로 떼어 둔 판(blind 패널)도 넣지 않았다. 닉네임은 쓰지 않고 좌석 번호만 쓴다.</p>" +
      "<p>직업 아이콘은 공식 리플레이 페이지(mafia42.com)의 직업 그림이다.</p></div>" +
      '<div class="sec"><h2>값을 읽는 법</h2><p><b>첫날 주장</b>은 낮 1 투표가 시작될 때까지 공개 채팅과 확성기에서 읽은 직멘이다: 경찰 계열, 의사, 그 밖(특·직업 이름·티어만 말함), 주장 없음.</p>' +
      "<p><b>말한 결과</b>는 채팅에서 기계가 읽어 낸 조사 결과다. 경찰 계열 결과(ㄴㄱㅌ·노공탕·경크·N맢·N공작·N탕 노맢·쌍경크, 'N흰총' 같은 총 스킨), 조크, 'N시민'·'N확줌', 점쟁이 카드, 심리학자의 같팀·다팀, 사립탐정의 손, 공무원 감사직, 'N 직업' 꼴을 읽는다. 묻는 말과 가정은 빼지만 남의 결과를 옮긴 줄과 추측이 섞인다. 밤에 누가 누구에게 능력을 썼는지는 리플레이에 없어서, 결과가 사실인지는 판의 정답과 견줘서만 따진다.</p>" +
      "<p><b>표와 찬반</b>은 리플레이에만 나오는 개인 표다 (게임 중에는 득표 수만 보인다). 도주는 처형과 함께 센다.</p>" +
      "<p><b>추리 모형</b> 칸은 추리 모형 2가 그 판을 보지 않고 낸 확률이다 (교차검증의 겹 밖 확률" + (meta.probs ? ", " + esc(meta.probs) : "") + "). 투표가 시작되기 직전, 게임 중 보이는 정보만 쓴 값이다. 확률이 없는 판은 '-'로 나온다.</p>" +
      "<p><b>판 기록</b>은 직업마다 최근 " + num(meta.max_list) + "판까지 싣는다.</p></div>" +
      verdictTable() +
      (meta.scored ? '<div class="sec"><h2>점수</h2><p class="note">이기고 지는 것만으로는 어느 수가 좋았는지 알 수 없어서, 판 안의 말·표·처형마다 점수를 매겼다 (' + num(meta.scored) + "판). 판이 끝난 뒤 정답을 알고 매긴 값이고, 단위는 %p, 자기 팀에 이로운 쪽이 +다.</p>" +
        "<p><b>말하기</b>: 그 좌석이 그날 한 말을 모두 지우고 투표 시작 직전의 추리 모형 확률을 다시 낸다. '진짜 마피아팀의 평균 확률 − 진짜 시민팀의 평균 확률'이 그 말 때문에 얼마나 달라졌는지다. 시민팀은 이 차이를 키운 만큼 +, 마피아팀은 줄인 만큼 +다. 듣는 쪽이 사람이 아니라 추리 모형이라는 점을 감안해서 읽는다. 모형은 그 판을 보지 않고 맞춘 것이다.</p>" +
        "<p><b>듣기</b>: 시민팀 좌석의 표가 진짜 마피아팀을 향했는지다. 아무나 찍었을 때 맞을 비율을 뺀 값의 표 하나당 평균이라, 0이면 아무나 찍은 것과 같다. 마피아팀 좌석의 표는 매기지 않는다.</p>" +
        "<p><b>국면</b>: 살아 있는 구성으로 본 시민팀 승률이 처형 전후로 바뀐 양을 그 처형에 찬성한 좌석에게 준다 (반대한 좌석은 부호를 뒤집는다). 밤 사이에 바뀐 양은 살아 있는 마피아팀 좌석에게 주되 같은 밤 번호의 평균을 뺀다. 부결된 처형은 구성이 바뀌지 않아 점수가 없다.</p>" +
        "<p>판 기록의 '크게 움직인 말'에는 채팅 원문을 싣지 않고, 그 줄에서 기계가 읽은 내용(주장·결과·지목)만 적는다. 원문은 공식 리플레이에서 본다.</p></div>" : "") +
      '<div class="sec"><h2>만든 방법</h2><p><code>python -I -X utf8 -m m42.site</code>가 <code>site/</code>에 만든다. 틀은 슬레이 더 스파이어 2 통계 사이트(spirenet.dev/data, 한국어판 spirenet-kr.icepeng.com)를 본떴다.</p></div></div>';
  }

  // ------------------------------------------------------------ 직업
  function jobHead(j, tab) {
    return '<div class="head">' + dot(j) + "<h1>" + esc(j.ko) + '</h1><span class="sub">' + (j.team === "mafia" ? "마피아팀" : "시민팀") + " · " + esc(j.cat_ko) + '</span><div class="tabs">' + TABS.map(function (t) {
      return '<button data-go="#/job/' + j.id + "/" + t[0] + '"' + (tab === t[0] ? ' class="on"' : "") + ">" + t[1] + "</button>";
    }).join("") + "</div></div>";
  }
  function fateBars(j) {
    var cls = ["red", "red", "", "", "red", "gray", "green"];
    return meta.fates.map(function (name, i) { return bar(name, j.fate[i], pct(j.fate[i]), cls[i]); }).join("");
  }
  function claimTable(j) {
    var t = 0;
    j.claim.forEach(function (c) { t += c.n; });
    return table(["첫날 주장", "횟수", "비율", "그때 승률", "낮 1에 처형·도주", "모형이 본 확률"], j.claim.map(function (c) {
      return { cells: [c.k, num(c.n), pct(t ? c.n / t : null), pct(c.win), pct(c.ex), pct(c.p)] };
    }));
  }
  function summary(j) {
    var m1 = j.model["1"] || {};
    return '<div class="cards">' + card("승률", pct(j.win[0])) + card("95% 구간", pct(j.win[1]) + " – " + pct(j.win[2])) + card("승", num(j.wins)) + card("패", num((j.games || j.n) - j.wins)) + card("판", num(j.games || j.n)) +
      (j.games && j.n > j.games ? card("좌석 (한 판에 둘)", num(j.n)) : "") + "</div>" +
      '<div class="grid2"><div class="sec"><h2>생존</h2>' + kv([["끝까지 생존", pct(j.fate[6])], ["첫 밤에 죽음", pct(j.fate[0])], ["암살당함", pct(j.fate[4])],
        ["낮 1 투표 때 살아 있음", pct(j.alive["1"])], ["낮 2 투표 때", pct(j.alive["2"])], ["낮 3 투표 때", pct(j.alive["3"])]]) + "</div>" +
      '<div class="sec"><h2>낮 1에 받는 눈길</h2>' + kv([["평균 득표", fix(j.recv.votes)], ["최후의 반론에 오름", pct(j.recv.trial)], ["처형·도주", pct(j.recv.ex)],
        ["모형이 본 마피아팀 확률", pct(m1.p)], ["모형 1순위로 찍힘", pct(m1.top)], ["확성기로 경찰 주장", pct(j.mega)]]) + "</div></div>" +
      (j.mg ? '<div class="sec"><h2>확성기</h2><p class="note">확성기는 그 능력이 있는 사람만 쓸 수 있고, 한 밤에 한 명만 쓴다' +
        (meta.mega ? " (첫 밤에 확성기가 나온 판 " + pct(meta.mega.n1) + ", 둘째 밤 " + pct(meta.mega.n2) + ")" : "") +
        ". 둘째 밤은 그 밤에 살아 있던 좌석 중의 비율이다.</p>" + kv([["첫 밤에 확성기 사용", pct(j.mg[0])], ["둘째 밤에 확성기 사용", pct(j.mg[1])], ["확성기로 경찰 주장", pct(j.mega)]]) + "</div>" : "") +
      (j.score && j.score.sp.n ? '<div class="sec"><h2>점수 (한 판에서 얻는 평균)</h2><p class="note">판이 끝난 뒤 정답을 알고 매긴 값이다. 단위는 %p이고 자기 팀에 이로운 쪽이 +다 (출처 및 안내의 \'점수\').</p>' +
        kv([["말하기", pts(sc(j, "sp"))], ["말하기가 +인 판", pct(j.score.sp.pos)], ["듣기 (표 하나당)", pts(sc(j, "li"))], ["듣기가 +인 판", pct(j.score.li.pos)],
          ["국면", pts(sc(j, "ph"))], ["국면이 +인 판", pct(j.score.ph.pos)]]) + "</div>" : "") +
      '<div class="sec"><h2>어떻게 끝나나</h2>' + fateBars(j) + "</div>" +
      '<div class="sec"><h2>첫날 주장</h2><p class="note">낮 1 투표가 시작될 때 살아 있던 판만 센다.</p>' + claimTable(j) + "</div>";
  }
  function claims(j) {
    var names = { pol: "경찰 계열 결과 (ㄴㄱㅌ·노공탕·경크·N맢)", crit: "조크 (직업을 숨기고 'N 맢')", clear: "'N시민' (특직의 결과)" };
    var rows = ["pol", "crit", "clear"].map(function (k) {
      var s = j.said[k];
      return { cells: [names[k], num(s.games), num(s.n), num(s.m), pct(s.m_true), num(s.c), pct(s.c_true)] };
    });
    return '<div class="sec"><h2>첫날 주장</h2><p class="note">낮 1 투표가 시작될 때 살아 있던 판만 센다. \'그때 승률\'은 그 주장을 한 판에서 이 직업의 팀이 이긴 비율이다.</p>' + claimTable(j) + "</div>" +
      (j.crit1 ? '<div class="sec"><h2>첫날 조크</h2><p class="note">낮 1 투표가 시작될 때까지 직업을 숨기고 조사로 마피아를 찾았다고 한 비율이다 (그때 살아 있던 좌석 중).</p>' +
        kv([["조크를 냄", pct(j.crit1.rate) + ' <span class="muted">' + num(j.crit1.n) + " / " + num(j.crit1.alive) + "</span>"],
          ["지목한 대상이 실제 마피아팀", j.crit1.m ? pct(j.crit1.true) + ' <span class="muted">' + num(j.crit1.m) + "명</span>" : "-"]]) + "</div>" : "") +
      '<div class="sec"><h2>직멘에 쓴 직업 이름</h2><p class="note">특직으로 나오면서 직업 이름을 말한 경우다 (경찰 계열·의사 주장은 위 표에 있다).</p><div class="chips">' +
      (j.words.length ? j.words.map(function (w) { return '<span class="chip">' + esc(w[0]) + " " + num(w[1]) + "</span>"; }).join("") : '<span class="muted">없음</span>') + "</div></div>" +
      '<div class="sec"><h2>말한 결과 (조결)</h2><p class="note">채팅에서 읽어 낸 결과가 실제와 맞았는지다. \'맢이라 한 것\'은 대상이 실제 마피아팀이면 사실, \'시민이라 한 것\'은 대상이 실제 시민팀이면 사실로 센다. ' +
      "이 직업을 실제로 가진 사람이 낸 결과와, 그 직업을 사칭한 사람이 낸 결과의 사실 비율이 여기서 갈린다.</p>" +
      table(["결과의 종류", "나온 판", "결과 수", "맢이라 한 것", "그중 사실", "시민이라 한 것", "그중 사실"], rows) + "</div>" +
      '<div class="sec"><h2>특직의 결과</h2><p class="note">\'사실\'은 판 기록의 정답으로 따질 수 있는 결과 가운데 맞은 비율이다. 카드는 대상의 직업이 두 카드 중 하나인지, 같팀·다팀은 두 좌석의 팀, ' +
      "감사직은 그 직업이 판에 있는지, 'N 직업'은 그 좌석의 직업인지, 스킨 지목은 그 좌석이 마피아인지로 따진다. 손은 치료·조사로도 올라가서 사실 여부를 따지지 않는다. " +
      "묻는 말과 가정은 빼지만, 남의 결과를 옮겨 말한 줄과 추측이 섞여 있다.</p>" +
      table(["결과의 종류", "나온 판", "결과 수", "따질 수 있는 것", "그중 사실"], [["card", "점쟁이 카드 (N 직업/직업 알카 NM)"], ["pair", "같팀·다팀 (심리학자)"], ["hand", "N손 M (사립탐정)"],
        ["audit", "감사직 (공무원)"], ["job", "'N 직업' (기자·최면술사·영매·요원의 공작 등)"], ["skin", "스킨 지목 (N흰총: 경찰이 찾은 마피아의 총 스킨)"]].map(function (k) {
        var x = j.res[k[0]];
        return { cells: [k[1], num(x.games), num(x.n), num(x.chk), pct(x.true)] };
      })) + "</div>";
  }
  function votes(j) {
    var rows = Object.keys(j.vote).map(function (d) {
      var v = j.vote[d];
      return { cells: ["낮 " + (d === "4" ? "4 이상" : d), num(v.alive), pct(v.cast), pct(v.maf), pct(v.mate), pct(v.self)] };
    });
    return '<div class="sec"><h2>낮별 표</h2><p class="note">\'마피아팀을 찍음\'과 \'같은 팀을 찍음\'은 던진 표 가운데 비율이다 (자기 투표는 뺀다).</p>' +
      table(["낮", "투표 때 살아 있음", "표를 던짐", "마피아팀을 찍음", "같은 팀을 찍음", "자기 투표"], rows) + "</div>" +
      '<div class="grid2"><div class="sec"><h2>찬반</h2>' + bar("반론 대상이 마피아팀일 때 찬성", j.yes.m.yes, pct(j.yes.m.yes) + " · " + num(j.yes.m.n) + "번", "green") +
      bar("반론 대상이 시민팀일 때 찬성", j.yes.c.yes, pct(j.yes.c.yes) + " · " + num(j.yes.c.n) + "번", "red") + "</div>" +
      '<div class="sec"><h2>낮 1에 받은 표</h2>' + kv([["평균 득표", fix(j.recv.votes)], ["최후의 반론에 오름", pct(j.recv.trial)], ["처형·도주", pct(j.recv.ex)]]) + "</div></div>";
  }
  function death(j) {
    var rows = Object.keys(j.alive).map(function (d) { return { cells: ["낮 " + (d === "6" ? "6 이상" : d), num(j.reach[d]), pct(j.alive[d])] }; });
    return '<div class="sec"><h2>어떻게 끝나나</h2>' + fateBars(j) + "</div>" +
      '<div class="sec"><h2>낮별 생존</h2><p class="note">그 낮의 투표까지 간 판 가운데, 투표가 시작될 때 이 직업이 살아 있던 비율이다.</p>' + table(["낮", "그 낮까지 간 판", "살아 있음"], rows) + "</div>";
  }
  function model(j) {
    var keys = Object.keys(j.model);
    if (!keys.length) { return '<div class="sec"><p class="muted">겹 밖 확률이 없다. <code>deduce cv --cache</code>를 돌린 뒤 사이트를 다시 만든다.</p></div>'; }
    var rows = keys.map(function (d) {
      var m = j.model[d];
      return { cells: ["낮 " + (d === "3" ? "3 이상" : d), num(m.n), pct(m.p), m.sd == null ? "-" : "±" + (m.sd * 100).toFixed(1) + "%p", pct(m.hi), pct(m.top), fix(m.rank)] };
    });
    return '<div class="sec"><h2>추리 모형이 이 직업을 얼마나 의심하나</h2><p class="note">투표가 시작되기 직전에 모형이 낸 마피아팀 확률이다 (그 판을 보지 않고 낸 값). ' +
      (j.team === "mafia" ? "마피아팀 직업이므로 높을수록 모형이 잘 잡는 것이다." : "시민팀 직업이므로 높을수록 모형이 억울하게 의심하는 것이다.") + "</p>" +
      table(["낮", "시점 수", "평균 확률", "판마다 벌어지는 폭 (표준편차)", "50% 넘게 찍힌 판", "1순위로 찍힘", "평균 순위"], rows) + "</div>" +
      '<div class="sec"><h2>첫날 주장별 확률</h2>' + claimTable(j) + "</div>";
  }

  // ------------------------------------------------------------ 판 기록
  function gamesTab(j, gid) {
    if (!M.rows[j.id]) {
      main.querySelector(".body").innerHTML = '<div class="sec muted">판 기록을 읽는 중…</div>';
      loadScript("data/jobs/" + j.id + ".js", function (ok) {
        if (!ok) { main.querySelector(".body").innerHTML = '<div class="sec muted">판 기록 파일이 없다.</div>'; return; }
        route();
      });
      return;
    }
    var data = M.rows[j.id], q = ui.q.trim().toLowerCase();
    var listKey = j.id + "|" + ui.filter + "|" + q;
    if (ui.listKey === listKey && document.getElementById("detail") && gid) {       // 목록은 그대로 두고 고른 줄과 오른쪽만 바꾼다
      Array.prototype.forEach.call(main.querySelectorAll("tr.click"), function (tr) {
        tr.className = "click" + (tr.getAttribute("data-go").slice(-gid.length) === gid ? " sel" : "");
      });
      showGame(j, gid, data);
      return;
    }
    ui.listKey = listKey;
    var rows = data.rows.filter(function (r) {
      if (ui.filter === "win" && !r[2]) { return false; }
      if (ui.filter === "lose" && r[2]) { return false; }
      return !q || r[0].indexOf(q) === 0 || r[1].indexOf(q) >= 0;
    });
    var shown = rows.slice(0, 400);
    var html = '<div class="split"><div><div class="tools"><input id="q" placeholder="판 id 앞부분이나 날짜 (2026-11)" value="' + esc(ui.q) + '" /><div class="tabs">' +
      [["all", "전체"], ["win", "승리"], ["lose", "패배"]].map(function (f) { return '<button data-filter="' + f[0] + '"' + (ui.filter === f[0] ? ' class="on"' : "") + ">" + f[1] + "</button>"; }).join("") +
      '</div><span class="muted">' + num(rows.length) + "판" + (data.total > data.rows.length ? " (최근 " + num(data.rows.length) + "판 가운데)" : "") + '</span></div><div class="list">' +
      "<table><thead><tr><th>날짜</th><th>결과</th><th>좌석</th><th>첫날 주장</th><th>최후</th><th>모형 (낮 1)</th></tr></thead><tbody>" + shown.map(function (r) {
        var end = r[5] === 6 ? "생존" : meta.fates[r[5]].replace(/ \(.*\)/, "");
        return '<tr class="click' + (gid === r[0] ? " sel" : "") + '" data-go="#/job/' + j.id + "/games/" + r[0] + '"><td><b>' + r[1] + '</b><br><span class="muted">' + r[0].slice(0, 8) + "</span></td><td>" +
          (r[2] ? '<span class="win">승</span>' : '<span class="lose">패</span>') + "</td><td>" + r[4] + "번</td><td>" + CLAIM[r[7]] + "</td><td>" + end + "</td><td>" +
          (r[8] < 0 ? "-" : r[8] + "% · " + r[9] + "위") + "</td></tr>";
      }).join("") + "</tbody></table>" + (rows.length > shown.length ? '<div class="sec muted">앞의 400판만 보인다. 검색으로 좁힌다.</div>' : "") +
      '</div></div><div class="detail" id="detail"><span class="muted">왼쪽에서 판을 고른다.</span></div></div>';
    main.querySelector(".body").innerHTML = html;
    var input = document.getElementById("q");
    input.addEventListener("input", function () {
      ui.q = input.value;
      clearTimeout(input._t);
      input._t = setTimeout(function () { gamesTab(j, gid); var n = document.getElementById("q"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250);
    });
    if (gid) { showGame(j, gid, data); }
  }
  function showGame(j, gid, data) {
    var box = document.getElementById("detail"), key = gid.charAt(0);
    if (!M.games[key]) {
      box.innerHTML = '<span class="muted">판을 읽는 중…</span>';
      loadScript("data/games/" + key + ".js", function (ok) { if (ok) { showGame(j, gid, data); } else { box.innerHTML = '<span class="muted">판 파일이 없다.</span>'; } });
      return;
    }
    var g = M.games[key][gid];
    if (!g) { box.innerHTML = '<span class="muted">이 판은 기록에 없다.</span>'; return; }
    var row = null;
    data.rows.forEach(function (r) { if (r[0] === gid) { row = r; } });
    var me = row ? row[4] : 0;
    function who(s) { return s + "번(" + esc(jobName(g.jobs[s - 1])) + ")"; }
    var html = "<h2 style=\"margin:0 0 4px\">" + g.date + " · " + (g.win === "mafia" ? "마피아팀 승리" : "시민팀 승리") + '</h2><div class="muted" style="margin-bottom:12px">' + gid +
      (SPEC ? " · 관전 기록 (개인 표 없음)" : ' · <a href="https://mafia42.com/history/kr/' + gid + '" target="_blank" rel="noopener">공식 리플레이 열기</a>') + (g.old ? " · 예전 기록 형식" : "") + "</div>";
    html += '<div class="chips">' + g.jobs.map(function (icon, i) {
      return '<span class="chip' + (isMafia(icon) ? " m" : "") + (i + 1 === me ? " me" : "") + (g.end[i] ? "" : " dead") + '">' + dotOf(icon, "sm") + (i + 1) + " " + esc(jobName(icon)) + "</span>";
    }).join("") + '</div><div class="muted" style="margin:8px 0 0;font-size:12px">붉은 테두리는 마피아팀, 노란 바탕은 고른 좌석, 줄 그은 것은 끝날 때 죽어 있던 좌석이다.</div>';
    if (g.sc) {
      // 점수 (m42.score): 좌석별 말하기·듣기·국면, 승률 흐름, 가름을 크게 움직인 말 (원문 대신 읽은 내용만)
      html += '<div class="day"><h3>점수 <span class="muted" style="font-weight:400">(%p, 자기 팀에 이로운 쪽이 +)</span></h3>' +
        table(["좌석", "말하기", "듣기", "국면"], g.sc.t.map(function (t, i) {
          return { cells: [(i + 1 === me ? "<b>" : "") + who(i + 1) + (i + 1 === me ? "</b>" : "") + (isMafia(g.jobs[i]) ? ' <span class="lose" style="font-weight:400">마피아팀</span>' : ""), ptsCls(t[0]), ptsCls(t[1]), ptsCls(t[2])] };
        }));
      if (g.sc.w.length) {
        html += '<div class="row"><span class="muted">시민팀 승률 흐름</span> ' + g.sc.w.map(function (x) { return esc(x[0]) + " " + x[1] + "%"; }).join(" → ") + "</div>";
      }
      if (g.sc.top.length) {
        html += '<div class="row"><span class="muted">크게 움직인 말</span> <span class="muted">(모형이 본 진짜 마피아팀과 시민팀의 확률 차이를 얼마나 움직였나)</span>' + g.sc.top.map(function (x) {
          var maf = isMafia(g.jobs[x[1] - 1]), good = maf ? x[2] < 0 : x[2] > 0;
          return "<br>낮 " + x[0] + " · " + who(x[1]) + "의 말 " + x[3] + "줄: " + (x[2] > 0 ? "진실 쪽으로 " : "진실 반대쪽으로 ") +
            '<span class="' + (good ? "win" : "lose") + '">' + Math.abs(x[2]).toFixed(1) + "%p</span>" +
            ' <span class="muted">· 가장 큰 줄: ' + (x[5] ? esc(x[5]) : "읽은 주장·결과 없음") + " (" + pts(x[4]) + "%p)</span>";
        }).join("") + "</div>";
      }
      html += "</div>";
    }
    g.days.forEach(function (d) {
      var night = d.night.length ? d.night.map(function (n) { return who(n[0]) + " " + (KIND[n[1]] || n[1]); }).join(", ") : "아무도 죽지 않음";
      var by = { p: [], d: [], s: [], n: [] };
      d.alive.forEach(function (s) { var c = d.claim.charAt(s - 1); if (by[c]) { by[c].push(s); } });
      var cl = [["p", "경찰 계열"], ["d", "의사"], ["s", "특"], ["n", "주장 없음"]].filter(function (c) { return by[c[0]].length; }).map(function (c) {
        return c[1] + " " + by[c[0]].map(function (s) { return s + "번"; }).join("·");
      }).join(" / ");
      var probs = d.alive.filter(function (s) { return d.p[s - 1] >= 0; }).sort(function (a, b) { return d.p[b - 1] - d.p[a - 1]; });
      var tally = {}, cast = 0;
      d.alive.forEach(function (s) { var t = d.vote[s - 1]; if (t) { tally[t] = (tally[t] || 0) + 1; cast += 1; } });
      var tl = Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; }).map(function (t) { return who(Number(t)) + " " + tally[t] + "표"; }).join(", ");
      if (!cast && d.tally && d.tally.length) {    // 관전 판: 득표 합계만
        tl = d.tally.map(function (x) { return who(x[0]) + " " + x[1] + "표"; }).join(", ");
        cast = d.alive.length;
      }
      var mine = !SPEC && me && d.alive.indexOf(me) >= 0 ? (d.vote[me - 1] ? who(d.vote[me - 1]) + "에게 투표" : "표 없음") : "";
      var out = "처형 없음";
      if (d.out) { out = who(d.out[1]) + " " + ({ executed: "처형", escaped: "도주", rejected: "부결 (살아남음)" }[d.out[0]] || d.out[0]); }
      html += '<div class="day"><h3>낮 ' + d.d + '</h3><div class="row"><span class="muted">지난 밤</span> ' + night + '</div><div class="row"><span class="muted">주장</span> ' + (cl || "-") + "</div>";
      if (probs.length) {
        html += '<div class="row"><span class="muted">모형 (투표 시작 직전)</span><br>' + probs.map(function (s) {
          var m = isMafia(g.jobs[s - 1]);
          return '<span style="white-space:nowrap">' + (s === me ? "<b>" : "") + who(s) + (s === me ? "</b>" : "") + '<span class="pbar' + (m ? " m" : "") + '" style="width:' + Math.round(d.p[s - 1] * 0.9) + 'px"></span>' + d.p[s - 1] + "%</span>";
        }).join(" &nbsp; ") + "</div>";
        if (d.du && d.du.length) {
          // 대립: 조사 결과로 마피아라고 지목한 사람과 지목된 사람. 둘 중 적어도 하나가 마피아팀인 경우가 94%다
          html += '<div class="row"><span class="muted">대립</span> ' + d.du.map(function (x) {
            return who(x[0]) + " ↔ " + who(x[1]) + ' <span class="muted">(' + x[0] + "번이 " + x[1] + "번을 마피아로 " + (x[2] === "c" ? "조크" : "조결") + ")</span>";
          }).join(", ") + "</div>";
        }
        if (d.v && d.v.k !== "n") {
          // 판정: 확신하면 단정, 아니면 1·2순위 둘 중 하나 (출처 및 안내의 '모형의 판정')
          var sure = d.v.k === "s";
          html += '<div class="row"><span class="muted">판정</span> <span class="verdict' + (sure ? " sure" : "") + '">' + (sure ? "단정" : "둘 중 하나") + "</span> " +
            (sure ? who(d.v.s[0]) + "이 마피아팀" : who(d.v.s[0]) + "·" + who(d.v.s[1]) + " 중 하나 이상이 마피아팀") +
            ' <span class="muted">(이런 말이 맞았던 비율 ' + (d.v.r == null ? "-" : d.v.r + "%") + ")</span> " +
            (d.v.ok ? '<span class="win">맞음</span>' : '<span class="lose">틀림</span>') + "</div>";
        }
      }
      html += '<div class="row"><span class="muted">표</span> ' + (tl || "기록 없음") + (cast < d.alive.length && tl ? ' <span class="muted">(표 없음 ' + (d.alive.length - cast) + "명)</span>" : "") +
        (mine ? ' · <b>이 좌석: ' + mine + "</b>" : "") + '</div><div class="row"><span class="muted">결과</span> ' + (d.trial ? "반론 " + who(d.trial) + " → " : "") + out +
        (d.yes[1] ? ' <span class="muted">(찬성 ' + d.yes[0] + " / " + d.yes[1] + ")</span>" : "") + "</div></div>";
    });
    box.innerHTML = html;
  }


  // ------------------------------------------------------------ 길
  function route() {
    var parts = location.hash.replace(/^#\/?/, "").split("/");
    var r = parts[0] || "overview";
    if (r === "job" && byId[parts[1]]) {
      var j = byId[parts[1]], tab = parts[2] || "summary";
      if (tab === "games" && parts[3] && ui.listKey && ui.listKey.indexOf(j.id + "|") === 0 && document.getElementById("detail")) { gamesTab(j, parts[3]); return; }
      renderSide("job", j.id);
      main.innerHTML = jobHead(j, tab) + '<div class="body"></div>';
      var body = main.querySelector(".body");
      if (tab === "games") { gamesTab(j, parts[3]); }
      else { ui.listKey = null; body.innerHTML = ({ summary: summary, claims: claims, votes: votes, death: death, model: model }[tab] || summary)(j); }
      return;
    }
    ui.listKey = null;
    renderSide(r);
    if (r === "compare") { compare(); } else if (r === "about") { about(); } else { overview(); }
  }
  document.addEventListener("click", function (e) {
    var t = e.target;
    while (t && t !== document.body) {
      if (t.getAttribute) {
        if (t.getAttribute("data-go")) { location.hash = t.getAttribute("data-go"); return; }
        if (t.getAttribute("data-filter")) { ui.filter = t.getAttribute("data-filter"); route(); return; }
        if (t.getAttribute("data-sort") != null) {
          var i = Number(t.getAttribute("data-sort"));
          if (ui.sort === i) { ui.dir = -ui.dir; } else { ui.sort = i; ui.dir = i === 0 ? 1 : -1; }
          route();
          return;
        }
      }
      t = t.parentNode;
    }
  });
  window.addEventListener("hashchange", route);
  route();
})();
