import { WorkData, WorkMediaContent } from "interface/dto/work";
import { lowerCaseParser } from "libs/textParser";

/**
 * 책의 쪽 목록.
 * - 0쪽 = 표지(첫 펼침면의 오른쪽). 이후 홀수 쪽 = 펼침면 왼쪽, 짝수 쪽 = 오른쪽.
 * - 작업물은 항상 왼쪽 쪽에서 시작하도록 빈 쪽으로 맞춘다(작업물 = 펼침면 단위).
 * - 마지막 쪽(짝수) = 뒤표지.
 */
export type BookPageKind =
    | "cover"
    | "contents"
    | "about"
    | "experience"
    | "skills"
    | "workLeft"
    | "workRight"
    | "image"
    | "video"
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
    media?: WorkMediaContent;
    figNo?: number;
}

// 작업물 주소: 기존 상세 주소 규칙 그대로 (제목 영문-첫 분류)
export const getWorkId = (work: WorkData) =>
    `${lowerCaseParser(work.title.en)}-${lowerCaseParser(
        work.info.category[0],
    )}`;

export const buildPages = (works: WorkData[]): BookPage[] => {
    const pages: BookPage[] = [
        { key: "cover", kind: "cover", route: "/" },
        { key: "contents", kind: "contents", route: "/works" },
        { key: "about", kind: "about", route: "/profile" },
        { key: "experience", kind: "experience", route: "/profile" },
        { key: "skills", kind: "skills", route: "/profile" },
    ];

    // 최신 작업물부터
    const ordered = works.slice(0).reverse();
    ordered.forEach((work, i) => {
        const workNo = works.length - i;
        const workId = getWorkId(work);
        const route = `/works/${workId}`;
        const base = { work, workNo, workId, route };
        // 작업물은 왼쪽 쪽(홀수)에서 시작
        if (pages.length % 2 === 0) {
            pages.push({ key: `pad-${workId}`, kind: "blank", route });
        }
        pages.push({ ...base, key: `${workId}-l`, kind: "workLeft" });
        pages.push({ ...base, key: `${workId}-r`, kind: "workRight" });
        let fig = 0;
        (work.video ?? []).forEach((media, j) => {
            fig += 1;
            pages.push({
                ...base,
                key: `${workId}-v${j}`,
                kind: "video",
                media,
                figNo: fig,
            });
        });
        (work.image ?? []).forEach((media, j) => {
            fig += 1;
            pages.push({
                ...base,
                key: `${workId}-i${j}`,
                kind: "image",
                media,
                figNo: fig,
            });
        });
    });

    // 연락 = 왼쪽 쪽, 뒤표지 = 마지막 오른쪽 쪽
    if (pages.length % 2 === 0) {
        pages.push({ key: "pad-contact", kind: "blank", route: "/profile" });
    }
    pages.push({ key: "contact", kind: "contact", route: "/profile#contact" });
    pages.push({ key: "back", kind: "back", route: "/" });
    return pages;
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
    return pages.findIndex((p) => p.route === path && p.kind !== "blank");
};
