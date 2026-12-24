import type { MouseEvent } from "react";
import { WorkData, WorkMediaContent } from "interface/dto/work";
import { lowerCaseParser } from "libs/textParser";
import { Language } from "interface/enums";
import { withLang } from "libs/langRoute";

/**
 * 책의 쪽 목록.
 * - 0쪽 = 표지(첫 펼침면의 오른쪽). 이후 홀수 쪽 = 펼침면 왼쪽, 짝수 쪽 = 오른쪽.
 * - 작업물은 항상 왼쪽 쪽에서 시작한다(작업물 = 펼침면 단위). 도판 쪽 수를 짝수로 맞춰 빈 쪽을 줄이고,
 *   그래도 어긋나면(도판이 한 장뿐인 경우 등) 빈 쪽으로 맞춘다.
 * - 마지막 쪽(짝수) = 뒤표지.
 * - 데스크톱에서 작업 설명이 한 쪽에 다 담기지 않으면(textParts, book.tsx 가 잰 값) 이어지는 쪽을 바로 뒤에 끼운다 —
 *   글은 같은 펼침면 오른쪽 쪽으로 이어지고, 대표 도판·사실 쪽은 다음 펼침면으로 밀린다.
 */
export type BookPageKind =
    | "cover"
    | "contents"
    | "about"
    | "experience"
    | "skills"
    | "workLeft"
    | "workRight"
    | "plates"
    | "early"
    | "blank"
    | "contact"
    | "back";

export interface BookPage {
    key: string;
    kind: BookPageKind;
    route: string;
    work?: WorkData;
    workNo?: number;
    workId?: string;
    plates?: PlateItem[];
    layout?: PlateLayout;
    // 장의 첫 쪽: 그림 위에 싣는 설명 줄(처음, 끝 다음)
    intro?: [number, number];
    // 이어지는 글 쪽: 같은 글의 몇 번째 조각인지(0 = 첫 쪽)
    part?: number;
    // 초기 작업 쪽: 한 쪽에 묶은 작업물들(최신순)과, 그 작업물들의 옛 주소(들어오면 이 쪽을 펼친다)
    early?: WorkData[];
    alias?: string[];
}

// 이 해까지 시작한 작업물은 「초기 작업」 한 쪽에 묶는다
export const EARLY_UNTIL = 2020;
export const isEarlyWork = (work: WorkData) => parseInt(work.info.date.slice(0, 4), 10) <= EARLY_UNTIL;

// 도판 한 장(그림 또는 영상)
export interface PlateItem {
    type: "image" | "video";
    media: WorkMediaContent;
    figNo: number;
}
// 도판 쪽 배치: 넓은 화면 1장 / 넓은 화면 위아래 2장 / 좁은 화면(모바일) 나란히 2장 / 영상 위아래 2개
export type PlateLayout = "wide" | "stack" | "pair" | "videos";

// 유튜브 주소 → 영상 id (embed·watch·youtu.be 모두)
export const youtubeId = (url: string) => {
    const m = url.match(/(?:embed\/|watch\?v=|youtu\.be\/)([\w-]{6,})/);
    return m ? m[1] : null;
};
export const youtubePoster = (url: string) => {
    const id = youtubeId(url);
    return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
};

// 주소처럼 생긴 값만 그림으로 쓴다(옛 데이터의 드라이브 파일 id 등은 건너뜀)
const isImageUrl = (url?: string | null): url is string =>
    !!url && (/^https?:\/\//.test(url) || url.startsWith("/"));

// 작업물 대표 그림: 썸네일 → 첫 그림 → 첫 영상 표지
// 작업 첫 장(오른쪽 대표 도판)에 놓는 영상 — 영상이 있으면 첫 영상을 대표 그림 자리에서 재생한다(도판 쪽에서는 뺀다)
export const workMainVideo = (work: WorkData) => (work.video ?? []).find((m) => youtubeId(m.url));

export const workCover = (work: WorkData): { src: string; video: boolean } | null => {
    if (isImageUrl(work.thumbUrl)) return { src: work.thumbUrl, video: false };
    const img = work.image?.find((m) => isImageUrl(m.url));
    if (img) return { src: img.url, video: false };
    const poster = work.video?.[0] && youtubePoster(work.video[0].url);
    return poster ? { src: poster, video: true } : null;
};

// 작업물 주소: 기존 상세 주소 규칙 그대로 (제목 영문-첫 분류)
export const getWorkId = (work: WorkData) =>
    `${lowerCaseParser(work.title.en)}-${lowerCaseParser(
        work.info.category[0],
    )}`;

type PlateGroup = { layout: PlateLayout; plates: PlateItem[]; intro?: [number, number] };

export const subLine = /^(.{1,40}?) — (.+)$/; // 작업 설명의 「소제목 — 내용」 줄
export const textLines = (text = "") =>
    text
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean);

// 그림이 딸린 소제목(image.section)이 시작하는 설명 줄 번호들. 줄 번호는 언어가 달라도 같다
export const chapterStarts = (work: WorkData) => {
    const names = new Set((work.image ?? []).flatMap((m) => (m.section ? [m.section] : [])));
    const starts = new Map<string, number>();
    if (names.size)
        textLines(work.description.ko).forEach((line, i) => {
            const sub = line.match(subLine)?.[1];
            if (sub && names.has(sub)) starts.set(sub, i);
        });
    return starts;
};

// 도판 쪽 수를 짝수로(이어지는 글 쪽이 홀수 장 끼면 홀수로) 맞춰 다음 작업물 앞에 빈 쪽이 생기지 않게 한다.
// 두 장짜리 쪽 하나를 한 장씩 둘로 나누고(넓은 그림 → 영상 → 좁은 그림 순), 없으면 같은 종류 한 장짜리 둘을 합친다
const evenGroups = (groups: PlateGroup[], odd = false) => {
    if (groups.length % 2 === (odd ? 1 : 0)) return;
    const chaptered = groups.some((g) => g.intro);
    for (const layout of ["stack", "videos", "pair"] as PlateLayout[]) {
        const fits = groups.flatMap((g, i) => (g.layout === layout && g.plates.length === 2 ? [i] : []));
        if (!fits.length) continue;
        const j = chaptered ? fits[fits.length - 1] : fits[0]; // 장으로 나눈 작업은 마지막 장에서 맞춘다
        const one: PlateLayout = layout === "stack" ? "wide" : layout;
        groups.splice(j, 1, ...groups[j].plates.map((p) => ({ layout: one, plates: [p] })));
        return;
    }
    for (let j = 0; j + 1 < groups.length; j++) {
        const [a, b] = [groups[j], groups[j + 1]];
        if (a.layout !== b.layout || a.intro || b.intro) continue;
        const two: PlateLayout = a.layout === "wide" ? "stack" : a.layout;
        groups.splice(j, 2, { layout: two, plates: [...a.plates, ...b.plates] });
        return;
    }
};

// single = 한 쪽씩 보는 모바일 — 펼침면을 맞추려고 나누거나 끼우는 쪽(대학 시절 3·2 나눔, 빈 쪽)을 두지 않는다
export const buildPages = (works: WorkData[], textParts: Record<string, number> = {}, single = false): BookPage[] => {
    const pages: BookPage[] = [
        { key: "cover", kind: "cover", route: "/" },
        { key: "contents", kind: "contents", route: "/works" },
        { key: "about", kind: "about", route: "/profile" },
        { key: "experience", kind: "experience", route: "/profile" },
        { key: "skills", kind: "skills", route: "/profile" },
    ];

    // 최신 작업물부터. 초기 작업은 따로 모아 마지막에 한 쪽으로
    const ordered = works.slice(0).reverse();
    const early = ordered.filter(isEarlyWork);
    ordered.forEach((work, i) => {
        if (isEarlyWork(work)) return;
        const workNo = works.length - i;
        const workId = getWorkId(work);
        const route = `/works/${workId}`;
        const base = { work, workNo, workId, route };
        // 작업물은 왼쪽 쪽(홀수)에서 시작
        if (pages.length % 2 === 0) {
            pages.push({ key: `pad-${workId}`, kind: "blank", route });
        }
        pages.push({ ...base, key: `${workId}-l`, kind: "workLeft" });
        // 글이 길어도 첫 펼침면에서 대표 그림·기술이 보이게, 이어지는 글은 그 뒤에
        pages.push({ ...base, key: `${workId}-r`, kind: "workRight" });
        for (let k = 1; k < (textParts[workId] ?? 1); k++) {
            pages.push({ ...base, key: `${workId}-l${k}`, kind: "workLeft", part: k });
        }
        // 도판 쪽: 영상은 두 개씩, 넓은 그림은 한 장씩, 좁은 그림은 두 장씩 나란히
        let fig = 0;
        const groups: PlateGroup[] = [];
        // 대표 자리에 놓인 첫 영상·대표 그림은 도판 쪽에 다시 싣지 않는다
        // (대표 그림이 따로 없으면 첫 그림이 대표가 된다 — 그 그림도 뺀다)
        const coverSrc = workCover(work)?.src;
        const videos = (work.video ?? []).filter((m) => youtubeId(m.url)).slice(1);
        for (let j = 0; j < videos.length; j += 2) {
            groups.push({
                layout: "videos",
                plates: videos.slice(j, j + 2).map((media) => ({ type: "video" as const, media, figNo: ++fig })),
            });
        }
        let narrow: PlateItem[] = [];
        let wide: PlateItem[] = [];
        const flush = () => {
            if (narrow.length) groups.push({ layout: "pair", plates: narrow });
            if (wide.length) groups.push({ layout: wide.length > 1 ? "stack" : "wide", plates: wide });
            narrow = [];
            wide = [];
        };
        const starts = chapterStarts(work);
        const lineCount = textLines(work.description.ko).length;
        const opened = new Set<string>();
        (work.image ?? [])
            .filter((m) => isImageUrl(m.url) && m.url !== coverSrc)
            .forEach((media) => {
                const item = { type: "image" as const, media, figNo: ++fig };
                const from = media.section === undefined ? undefined : starts.get(media.section);
                if (media.section !== undefined && from !== undefined && !opened.has(media.section)) {
                    // 새 장: 소제목과 글, 그 아래 첫 그림(넓은 것만)
                    opened.add(media.section);
                    flush();
                    const to = Math.min(lineCount, ...Array.from(starts.values()).filter((n) => n > from));
                    groups.push({ layout: "wide", plates: media.fullSize ? [item] : [], intro: [from, to] });
                    if (media.fullSize) return;
                }
                if (media.fullSize) {
                    if (narrow.length) flush();
                    wide.push(item);
                    if (wide.length === 2) flush();
                } else {
                    if (wide.length) flush();
                    narrow.push(item);
                    if (narrow.length === 2) flush();
                }
            });
        flush();
        evenGroups(groups, (textParts[workId] ?? 1) % 2 === 0);
        groups.forEach((g, j) =>
            pages.push({ ...base, key: `${workId}-m${j}`, kind: "plates", ...g }),
        );
    });

    if (early.length) {
        const ids = early.map(getWorkId);
        // 작업물처럼 왼쪽 쪽에서 시작(펼침면 왼쪽 쪽 키로 위치를 옮겨 잡기 때문에, 오른쪽에 두면 옛 주소로 들어올 때 엉뚱한 펼침면이 열렸다)
        if (!single && pages.length % 2 === 0) {
            pages.push({ key: "pad-early", kind: "blank", route: `/works/${ids[0]}` });
        }
        // 펼침면 하나에 왼쪽 3개·오른쪽 나머지(빈 쪽 없이). 모바일은 한 흐름으로 이어 넘치는 줄부터 다음 쪽에
        pages.push({
            key: "early",
            kind: "early",
            route: `/works/${ids[0]}`,
            alias: ids.map((id) => `/works/${id}`),
            early: single ? early : early.slice(0, 3),
        });
        if (!single && early.length > 3) {
            pages.push({ key: "early-2", kind: "early", route: `/works/${ids[0]}`, early: early.slice(3) });
        }
    }

    // 마지막 펼침면: 왼쪽은 잉크병 그림(contact), 오른쪽은 맺음말·연락처(back). 모바일은 contact 한 쪽에 모두 담는다
    if (!single && pages.length % 2 === 0) {
        pages.push({ key: "pad-contact", kind: "blank", route: "/profile" });
    }
    pages.push({ key: "contact", kind: "contact", route: "/profile#contact" });
    if (!single) pages.push({ key: "back", kind: "back", route: "/" });
    return pages;
};

// 쪽 주소 → 링크 주소. Firebase Hosting(trailingSlash)의 대표 주소처럼 끝에 / 를 붙인다 (/profile#contact → /profile/#contact)
// 언어를 주면 그 언어 주소로(/en/…, /ja/…)
export const hrefOfRoute = (route: string, lang: Language = Language.ko) => {
    const [path, hash] = route.split("#");
    const withSlash = withLang(path.endsWith("/") ? path : `${path}/`, lang);
    return hash ? `${withSlash}#${hash}` : withSlash;
};

// 책 안 링크(색인 탭·차례): 검색엔진이 따라가도록 <a href> 로 두되, 누르면 주소 이동 없이 책을 넘긴다.
// Ctrl·Cmd·Shift·가운데 버튼 클릭은 브라우저 기본 동작(새 탭 등)에 맡긴다
export const followInBook = (e: MouseEvent, go: () => void) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go();
};

// 쪽 → 펼침면 번호 (0쪽은 0번 펼침면의 오른쪽)
export const spreadOfPage = (page: number) =>
    page <= 0 ? 0 : Math.floor((page + 1) / 2);

// 주소 → 처음 보여 줄 쪽
export const pageOfRoute = (pages: BookPage[], route: string) => {
    // #contact 처럼 쪽을 가리키는 꼬리가 있으면 그것까지 맞는 쪽을 먼저 찾는다
    const [beforeHash, hash] = route.split("#");
    const path = beforeHash.split("?")[0].replace(/\/$/, "") || "/";
    if (hash) {
        const withHash = pages.findIndex(
            (p) => p.route === `${path}#${hash}` && p.kind !== "blank",
        );
        if (withHash >= 0) return withHash;
    }
    return pages.findIndex(
        (p) => (p.route === path || p.alias?.includes(path)) && p.kind !== "blank",
    );
};
