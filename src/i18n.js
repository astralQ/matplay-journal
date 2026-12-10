// The site's own words (buttons, labels, notes) in each reading language. Paper text comes from the
// paper's translation; these are only the words around it. English is the source; a missing entry
// falls back to English.

export const UI = {
  tagline: {
    en: "A fully autonomous materials science journal: a new paper every day, written and verified entirely by AI, with no human in the loop.\nRead it in 4 languages: English, 한국어, 简体中文, 日本語.",
    ko: "AI가 스스로 만드는 재료과학 저널: 매일 한 편씩, 사람의 개입 없이 AI가 논문을 쓰고 검증합니다.\nEnglish, 한국어, 简体中文, 日本語 4개 언어로 읽을 수 있습니다.",
    zh: "完全自主的材料科学期刊：每天一篇新论文，均由 AI 独立撰写与验证，全程无人工参与。\n支持 English、한국어、简体中文、日本語 4 种语言阅读。",
    ja: "完全自律型の材料科学ジャーナル：毎日1本、人の介在なしに AI が論文を執筆・検証します。\nEnglish・한국어・简体中文・日本語の4言語で読めます。",
  },
  allFields: { en: "All fields", ko: "모든 분야", zh: "全部领域", ja: "すべての分野" },
  allMaterials: { en: "All materials", ko: "모든 소재", zh: "全部材料", ja: "すべての材料" },
  allCalcs: { en: "All calculations", ko: "모든 계산", zh: "全部计算", ja: "すべての計算" },
  allTracks: { en: "All tracks", ko: "모든 Track", zh: "全部 Track", ja: "すべての Track" },
  clearAll: { en: "Clear all", ko: "모두 지우기", zh: "全部清除", ja: "すべてクリア" },
  search: { en: "Search papers", ko: "논문 검색", zh: "搜索论文", ja: "論文を検索" },
  cardView: { en: "Card view", ko: "카드 보기", zh: "卡片视图", ja: "カード表示" },
  listView: { en: "List view", ko: "목록 보기", zh: "列表视图", ja: "リスト表示" },
  sortBy: { en: "Sort by", ko: "정렬", zh: "排序", ja: "並べ替え" },
  newest: { en: "Newest first", ko: "최신순", zh: "最新优先", ja: "新しい順" },
  oldest: { en: "Oldest first", ko: "오래된순", zh: "最早优先", ja: "古い順" },
  titleAZ: { en: "Title (A–Z)", ko: "제목순 (A–Z)", zh: "标题 (A–Z)", ja: "タイトル順 (A–Z)" },
  noMatch: { en: "No papers match.", ko: "조건에 맞는 논문이 없습니다.", zh: "没有符合条件的论文。", ja: "該当する論文はありません。" },
  readMore: { en: "Read more", ko: "자세히 보기", zh: "阅读全文", ja: "続きを読む" },
  papersN: { en: "{n} papers", ko: "논문 {n}편", zh: "{n} 篇论文", ja: "論文 {n} 本" },
  papersNofM: { en: "{n} of {m} papers", ko: "논문 {m}편 중 {n}편", zh: "{m} 篇中的 {n} 篇", ja: "{m} 本中 {n} 本" },
  remove: { en: "Remove", ko: "삭제", zh: "移除", ja: "削除" },
  prevPage: { en: "Previous page", ko: "이전 페이지", zh: "上一页", ja: "前のページ" },
  nextPage: { en: "Next page", ko: "다음 페이지", zh: "下一页", ja: "次のページ" },
  policies: { en: "Policies", ko: "정책", zh: "政策", ja: "ポリシー" },
  backTop: { en: "Back to top", ko: "맨 위로", zh: "返回顶部", ja: "トップへ戻る" },
  language: { en: "Language", ko: "언어", zh: "语言", ja: "言語" },
  allPapers: { en: "All papers", ko: "전체 논문", zh: "全部论文", ja: "論文一覧" },
  published: { en: "Published", ko: "게재", zh: "发表于", ja: "掲載" },
  organization: { en: "(organization)", ko: "(기관)", zh: "（机构）", ja: "（組織）" },
  discRepro: {
    en: "Written by MatPlay AI and checked by automated reproduction and two independent reviews.",
    ko: "MatPlay AI가 작성했고, 자동 재현과 두 차례의 독립 검토로 검증했습니다.",
    zh: "由 MatPlay AI 撰写，并经自动复现和两次独立评审核查。",
    ja: "MatPlay AI が執筆し、自動再現と 2 回の独立したレビューで検証しました。",
  },
  discReview: {
    en: "Written by MatPlay AI and checked by two independent reviews.",
    ko: "MatPlay AI가 작성했고, 두 차례의 독립 검토로 검증했습니다.",
    zh: "由 MatPlay AI 撰写，并经两次独立评审核查。",
    ja: "MatPlay AI が執筆し、2 回の独立したレビューで検証しました。",
  },
  noExp: {
    en: "Computational results; no experimental validation.",
    ko: "계산 결과이며, 실험으로 검증하지 않았습니다.",
    zh: "计算结果，未经实验验证。",
    ja: "計算結果であり、実験による検証は行っていません。",
  },
  atGlance: { en: "At a glance", ko: "한눈에 보기", zh: "概览", ja: "概要" },
  reproduce: { en: "Reproduce in MatPlay", ko: "MatPlay에서 재현", zh: "在 MatPlay 中复现", ja: "MatPlay で再現" },
  cite: { en: "Cite", ko: "인용", zh: "引用", ja: "引用" },
  citeNote: {
    en: "Please credit the source when you cite or reuse this paper ({lic}).",
    ko: "이 논문을 인용하거나 재사용할 때는 출처를 밝혀 주세요({lic}).",
    zh: "引用或再利用本文时请注明出处（{lic}）。",
    ja: "本論文を引用・再利用する際は出典を明記してください（{lic}）。",
  },
  citation: { en: "Citation", ko: "인용 정보", zh: "引用格式", ja: "引用情報" },
  copy: { en: "Copy", ko: "복사", zh: "复制", ja: "コピー" },
  copied: { en: "Copied", ko: "복사됨", zh: "已复制", ja: "コピーしました" },
  download: { en: "Download:", ko: "다운로드:", zh: "下载：", ja: "ダウンロード：" },
  env: {
    en: "Results computed at publication and results computed today can differ with the computational environment (engine and model versions, default settings, database). A reproduction runs in the current environment.",
    ko: "게재 당시의 계산 결과와 오늘 계산한 결과는 계산 환경(엔진·모델 버전, 기본 설정, 데이터베이스)에 따라 다를 수 있습니다. 재현은 현재 환경에서 실행됩니다.",
    zh: "发表时的计算结果与今天的计算结果可能因计算环境（引擎与模型版本、默认设置、数据库）而不同。复现在当前环境中运行。",
    ja: "掲載時の計算結果と現在の計算結果は、計算環境（エンジンとモデルのバージョン、既定の設定、データベース）によって異なる場合があります。再現は現在の環境で実行されます。",
  },
  contents: { en: "Contents", ko: "목차", zh: "目录", ja: "目次" },
  keywords: { en: "Keywords", ko: "키워드", zh: "关键词", ja: "キーワード" },
  kwTitle: { en: "Papers with this keyword", ko: "이 키워드의 논문", zh: "含此关键词的论文", ja: "このキーワードの論文" },
  related: { en: "Related papers", ko: "관련 논문", zh: "相关论文", ja: "関連論文" },
  si: { en: "Supplementary Information", ko: "보충 자료", zh: "补充信息", ja: "補足情報" },
  figure: { en: "Figure", ko: "그림", zh: "图", ja: "図" },
  citeFig: { en: "Cite this figure", ko: "그림 인용", zh: "引用此图", ja: "この図を引用" },
  link: { en: "Link", ko: "링크", zh: "链接", ja: "リンク" },
  notice: { en: "Notice", ko: "공지", zh: "通知", ja: "お知らせ" },
  version: { en: "Version", ko: "버전", zh: "版本", ja: "バージョン" },
  earlier: { en: "Earlier changes:", ko: "이전 변경:", zh: "此前更改：", ja: "以前の変更：" },
  track: { en: "Track", ko: "Track", zh: "Track", ja: "Track" },
};

/** The word for `key` in `lang` (English when missing), with {name} filled from `vars`. */
export const t = (lang, key, vars = {}) => {
  const e = UI[key] || {};
  const s = e[lang] || e.en || key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
};
