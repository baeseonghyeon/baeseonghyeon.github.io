import { GetStaticPaths, GetStaticProps, NextPage } from "next";
import { WorkDTO } from "interface/dto/work";
import { lowerCaseParser } from "libs/textParser";
import workJson from "data/work.json";
import Book from "components/book/book";
import SeoHead from "components/seoHead/seoHead";
import { BookStaticProps, bookStaticProps } from "libs/bookStaticData";

interface WorkDetailProps extends BookStaticProps {
    work: { id: string; title?: string; content?: string; image?: string };
}

// 작업물 상세 = 책의 그 작업물 쪽을 펼친 상태 (주소·OG 정보는 빌드 때 만든다)
const WorkDetail: NextPage<WorkDetailProps> = ({ work, initialProfile, initialWorks }) => {
    return (
        <>
            <SeoHead
                title={work.title}
                description={
                    work.content
                        ? work.content.substring(0, 80).trimEnd() + "..."
                        : undefined
                }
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
            workDescription = item.description.ko;
            workTitle = item.title.ko;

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
