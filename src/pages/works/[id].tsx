import { GetStaticPaths, GetStaticProps, NextPage } from "next";
import { WorkDTO } from "interface/dto/work";
import { Language } from "interface/enums";
import { lowerCaseParser } from "libs/textParser";
import workJson from "data/work.json";
import Book from "components/book/book";
import SeoHead from "components/seoHead/seoHead";
import { BookStaticProps, bookStaticProps } from "libs/bookStaticData";

// 제목·설명은 언어별({ ko, en, jp }) — 주소 언어(/en·/ja)와 화면 언어에 맞는 글을 SeoHead 가 고른다
type LangText = Partial<Record<Language, string>>;
interface WorkDetailProps extends BookStaticProps {
    work: { id: string; title?: LangText; content?: LangText; image?: string };
}
// 검색 설명: 줄바꿈 없이, 길면 문장 끝(없으면 띄어쓰기)에서 자른다. 영어는 글자 폭이 좁아 더 길게
const cut = (v: string, max: number) => {
    const s = v.replace(/\s+/g, " ").trim();
    if (s.length <= max) return s;
    const head = s.slice(0, max);
    const end = Math.max(head.lastIndexOf(". "), head.lastIndexOf("。"));
    if (end > max * 0.4) return head.slice(0, end + 1);
    const space = head.lastIndexOf(" ");
    return (space > max * 0.6 ? head.slice(0, space) : head) + "…";
};
const summary = (text?: LangText) =>
    text &&
    (Object.fromEntries(
        Object.entries(text).map(([k, v]) => [k, v && cut(v, k === Language.en ? 155 : 90)]),
    ) as LangText);

// 작업물 상세 = 책의 그 작업물 쪽을 펼친 상태 (주소·OG 정보는 빌드 때 만든다)
const WorkDetail: NextPage<WorkDetailProps> = ({ work, initialProfile, initialWorks }) => {
    return (
        <>
            <SeoHead
                title={work.title}
                description={summary(work.content)}
                image={work.image}
            />
            <Book initialRoute={`/works/${work.id}`} initialProfile={initialProfile} initialWorks={initialWorks} />
        </>
    );
};

export const getStaticPaths: GetStaticPaths = async () => {
    // 빌드 타임 경로 생성은 로컬 JSON 사용 (Firebase 클라이언트 SDK는 브라우저 전용)
    const works: WorkDTO = workJson;

    const getWorkPopupId = (title: string | undefined, category: string) => {
        return `${lowerCaseParser(title)}-${lowerCaseParser(category)}`;
    };

    const paths = works.data.map((item) => ({
        params: {
            id: getWorkPopupId(item.title.en, item.info.category[0]),
        },
    }));
    return { paths, fallback: false };
};

export const getStaticProps: GetStaticProps = async (context) => {
    // OG 메타데이터도 빌드 타임이므로 로컬 JSON 사용
    const works: WorkDTO = workJson;
    const workId: string = (context.params?.id as string) || "";
    let workDescription;
    let workTitle;
    let workImage;
    const splitedWorkId = workId.split("-");
    const category = splitedWorkId[splitedWorkId.length - 1];
    const title = workId.replace(`-${category}`, "");

    works.data
        .filter(
            (item) =>
                lowerCaseParser(item.title.en) === title &&
                item.info.category[0]?.toLowerCase() === category,
        )
        .map((item) => {
            // 빈 언어는 한국어로 — 값이 undefined 면 빌드가 멈춘다(props 는 JSON 이어야 한다)
            const langs = (t: { ko?: string; en?: string; jp?: string }) => ({
                ko: t.ko ?? "",
                en: t.en ?? t.ko ?? "",
                jp: t.jp ?? t.ko ?? "",
            });
            workDescription = langs(item.description);
            workTitle = langs(item.title);

            // 이미지가 있으면 사용, 없으면 생성된 OG 이미지
            if (item.thumbUrl) {
                workImage = item.thumbUrl;
            } else if (item.image && item.image.length > 0) {
                workImage = item.image[0].url;
            } else {
                // 빌드 타임에 생성된 OG 이미지 사용
                const fileName = `${
                    item.title.en?.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9\-]/g, "") ||
                    "project"
                }-${item.info.category[0]?.toLowerCase() || "work"}.png`;
                workImage = `/og/${fileName}`;
            }
        });

    const work = {
        id: workId,
        title: workTitle,
        content: workDescription,
        image: workImage,
    };

    // 책 내용도 빌드 때 HTML 에 미리 그린다(처음 데이터 = 저장소 JSON)
    return { props: { work, ...bookStaticProps() } };
};

export default WorkDetail;
