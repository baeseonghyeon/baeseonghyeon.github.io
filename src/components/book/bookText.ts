import { Language } from "interface/enums";

// 책 화면의 고정 문구 (한국어·영어·일본어)
const TEXT = {
    name: { ko: "배성현", en: "Bae Seonghyeon", jp: "ペ・ソンヒョン" },
    nameSub: { ko: "테크 리드 · 프로덕트 엔지니어", en: "Tech Lead · Product Engineer", jp: "テックリード／プロダクトエンジニア" },
    early: { ko: "대학 시절 작업", en: "University years", jp: "大学時代の作品" },
    cover: { ko: "표지", en: "Cover", jp: "表紙" },
    // 브라우저 탭 제목·검색 설명
    docPortfolio: { ko: "포트폴리오", en: "Portfolio", jp: "ポートフォリオ" },
    docDescription: {
        ko: "기획·브랜딩·개발·운영까지 맡아 서비스를 사업으로 키우는 엔지니어 배성현의 포트폴리오입니다.",
        en: "Portfolio of Bae Seonghyeon, an engineer who grows services into businesses, from planning and branding to development and operations.",
        jp: "企画・ブランディングから開発・運用まで担い、サービスを事業に育てるエンジニア、ペ・ソンヒョンのポートフォリオです。",
    },
    open: { ko: "펼치기", en: "Open", jp: "開く" },
    contents: { ko: "차례", en: "Contents", jp: "目次" },
    // 색인 탭 (펼침면 단위)
    tabIntro: { ko: "차례·소개", en: "About", jp: "目次・紹介" },
    tabCareer: { ko: "경력·기술", en: "Career", jp: "経歴・技術" },
    contentsHint: {
        ko: "누르면 그 쪽으로 넘어갑니다",
        en: "Tap a title to turn to its page",
        jp: "タイトルを押すと、そのページに移動します",
    },
    about: { ko: "소개", en: "About", jp: "自己紹介" },
    experience: { ko: "경력", en: "Experience", jp: "経歴" },
    skills: { ko: "기술", en: "Skills", jp: "スキル" },
    contact: { ko: "연락", en: "Contact", jp: "連絡先" },
    end: { ko: "— 끝 —", en: "— The End —", jp: "— 終わり —" },
    lostTitle: { ko: "찾는 쪽이 없어요", en: "That page isn't in this book", jp: "お探しのページはありません" },
    lostBody: {
        ko: "주소가 바뀌었거나, 아직 쓰지 않은 장이에요.",
        en: "The address may have changed, or the chapter isn't written yet.",
        jp: "アドレスが変わったか、まだ書いていない章です。",
    },
    lostGo: { ko: "책으로 돌아가기 →", en: "Back to the book →", jp: "本に戻る →" },
    nextChapter: { ko: "다음 장은 함께 써요", en: "Let's write the next chapter together", jp: "次の章は一緒に書きましょう" },
    inkCaption: { ko: "잉크병 — 다음 장을 쓸 잉크", en: "Inkwell — ink for the next chapter", jp: "インク瓶 — 次の章を書くインク" },
    role: { ko: "역할", en: "Role", jp: "役割" },
    team: { ko: "팀", en: "Team", jp: "チーム" },
    stack: { ko: "기술", en: "Stack", jp: "技術" },
    readOn: { ko: "(뒷장에 계속…)", en: "(continued overleaf…)", jp: "（後ろへつづく…）" },
    more: { ko: "도판 더 보기 →", en: "See the plates →", jp: "図版をもっと見る →" },
    figure: { ko: "그림", en: "Fig.", jp: "図" },
    video: { ko: "영상", en: "Video", jp: "動画" },
    prev: { ko: "← 앞 쪽", en: "← Prev", jp: "← 前へ" },
    next: { ko: "다음 쪽 →", en: "Next →", jp: "次へ →" },
    hint: {
        ko: "← → 키 · 탭 · 차례로 넘기기",
        en: "Turn with ← →, tabs or contents",
        jp: "← → キー・タブ・目次でめくる",
    },
    swipe: { ko: "밀어서 넘기기", en: "Swipe to turn", jp: "スワイプでめくる" },
    play: { ko: "영상 재생", en: "Play video", jp: "動画を再生" },
    links: { ko: "링크", en: "Links", jp: "リンク" },
    coffee: { ko: "커피챗", en: "Coffee chat", jp: "カジュアル面談" },
    coffeeTitle: { ko: "커피 한 잔 할까요?", en: "Coffee, maybe?", jp: "コーヒーでもいかがですか" },
    coffeeBody: {
        ko: "만드는 서비스, 함께 일하는 방식, 개발 이야기 — 어떤 주제든 좋아요. 커피 한잔하며 편하게 이야기 나눠요.",
        en: "Products, teams, engineering — any topic is welcome. Let's have a relaxed chat over coffee.",
        jp: "プロダクト、チームの働き方、開発の話 — どんなテーマでも歓迎です。コーヒーを片手に気軽にお話ししましょう。",
    },
    coffeeCta: { ko: "메일로 커피챗 요청하기 →", en: "Ask for a coffee chat →", jp: "カジュアル面談を申し込む →" },
    openHint: { ko: "눌러서 펼치기", en: "Tap to open", jp: "タップして開く" },
    resumeNote: {
        ko: "이력서·경력기술서는 요청하시면 보내 드립니다.",
        en: "Résumé available on request.",
        jp: "履歴書・職務経歴書は、ご希望の方にお送りします。",
    },
    coffeeSubject: { ko: "커피챗 요청", en: "Coffee chat", jp: "カジュアル面談のお願い" },
    close: { ko: "닫기", en: "Close", jp: "閉じる" },
    // 책상 물건 카드 — 물건이 무엇을 뜻하는지
    noteLabel: { ko: "연락처", en: "Contact", jp: "連絡先" },
    noteTitle: { ko: "편하게 연락 주세요", en: "Feel free to reach out", jp: "お気軽にご連絡ください" },
    penTitle: { ko: "배운 것을 글로 남깁니다", en: "I write things down", jp: "学んだことを書き残しています" },
    penBody: {
        ko: "일하며 배우고 고민한 것을 블로그에 정리합니다.",
        en: "I write about what I learn and work through on the job.",
        jp: "仕事で学んだことや考えたことをブログにまとめています。",
    },
    penCta: { ko: "블로그에서 읽기 ↗", en: "Read on my blog ↗", jp: "ブログで読む ↗" },
    glassesTitle: { ko: "크게 펼쳐 읽기", en: "Read it larger", jp: "大きく広げて読む" },
    glassesBody: {
        ko: "책상을 치우고 책을 화면 가득 펼칩니다. 안경을 누르면 켜지고, Esc 로 돌아옵니다.",
        en: "Clears the desk and opens the book to fill the screen. Click the glasses to turn it on; Esc to go back.",
        jp: "机を片づけて本を画面いっぱいに広げます。眼鏡を押すとオン、Esc で戻ります。",
    },
    glassesBodyMobile: {
        ko: "책상을 치우고 쪽을 화면 가득 키웁니다.",
        en: "Clears the desk and makes the page fill the screen.",
        jp: "机を片づけてページを画面いっぱいに広げます。",
    },
    keyring: { ko: "호주에서 온 열쇠고리", en: "A keyring from Australia", jp: "オーストラリアのキーホルダー" },
    keyringTitle: { ko: "지게차도 몰았습니다", en: "I used to drive a forklift", jp: "フォークリフトにも乗っていました" },
    keyringBody: {
        ko: "호주 워킹홀리데이 약 1년, 낮에는 지게차를 몰고 밤에는 코드를 짰습니다. 생각보다 잘 탔고, 적성에도 맞았어요.",
        en: "About a year on a working holiday in Australia: forklift by day, code by night. I was better at it than I expected, and it suited me.",
        jp: "オーストラリアでのワーキングホリデーの約1年間、昼はフォークリフト、夜はコード。思ったより上手で、性にも合っていました。",
    },
    glassesCta: { ko: "크게 보기 켜기", en: "Turn on", jp: "大きく表示する" },
    pen: { ko: "제가 쓴 글", en: "My writing", jp: "書いた記事" },
    glasses: { ko: "크게 보기", en: "Read larger", jp: "大きく表示" },
    glassesOff: { ko: "크게 보기 끄기", en: "Normal size", jp: "元の大きさ" },
    // 도판을 눌러 그 자리로 다가가 볼 때 아래 여백 안내
    zoomHint: {
        ko: "← → 다른 도판 · Esc·누르면 원래대로",
        en: "← → other figures · Esc or click to step back",
        jp: "← → ほかの図版 · Esc・押すと元に戻る",
    },
    zoomHintMobile: { ko: "누르면 원래대로", en: "Tap to step back", jp: "押すと元に戻る" },
    zoomHintFilm: { ko: "영상 바깥을 누르면 원래대로", en: "Click outside the video to step back", jp: "動画の外側を押すと元に戻る" },
    zoomIn: { ko: "가까이 보기", en: "Look closer", jp: "近くで見る" },
    role_Development: { ko: "개발", en: "Development", jp: "開発" },
    role_Planning: { ko: "기획", en: "Planning", jp: "企画" },
    role_Design: { ko: "디자인", en: "Design", jp: "デザイン" },
} as const;

// 모바일 갈피 탭에 세로로 적는 짧은 이름(네 글자 안팎). 적지 않은 작업은 이름을 그대로 적어 넘치는 만큼 잘린다
const TAB_SHORT: Record<string, Partial<Record<Language, string>>> = {
    contents: { ko: "차례", en: "Index", jp: "目次" },
    experience: { ko: "경력", en: "Career", jp: "経歴" },
    early: { ko: "대학", en: "Univ.", jp: "大学" },
    "kuru-mart-mobile": { ko: "KURU", en: "KURU", jp: "KURU" },
    "haru-kokuban-web": { ko: "하루칠판", en: "Haru", jp: "はる黒板" },
    "naemo-nft-marketplace-web": { ko: "네모마켓", en: "NAEMO", jp: "NAEMO" },
    "nextera-mobile": { ko: "넥스테라", en: "Nextera", jp: "Nextera" },
    "haffn-mobile": { ko: "해픈", en: "HaFFn", jp: "HaFFn" },
    "kt-smart-message-quiz-event-web": { ko: "KT", en: "KT", jp: "KT" },
    "clubber-mobile": { ko: "클러버", en: "Clubber", jp: "Clubber" },
    "diesel-truck-mobile": { ko: "디젤트럭", en: "Diesel", jp: "Diesel" },
};
export const tabShort = (workId: string | undefined, label: string, language: Language): string =>
    (workId && TAB_SHORT[workId]?.[language]) || label;

export type BookTextKey = keyof typeof TEXT;

export const t = (key: BookTextKey, language: Language): string =>
    TEXT[key][language] ?? TEXT[key].en;

export const roleText = (role: string, language: Language): string => {
    const key = `role_${role}` as BookTextKey;
    return key in TEXT ? t(key, language) : role;
};
