import { GetStaticProps, NextPage } from "next";
import Book from "components/book/book";
import SeoHead from "components/seoHead/seoHead";
import { BookStaticProps, bookStaticProps } from "libs/bookStaticData";

// 작업물 = 책의 차례 쪽을 펼친 상태
const Works: NextPage<BookStaticProps> = ({ initialProfile, initialWorks }) => {
    return (
        <>
            <SeoHead
                title={{ ko: "작업물", en: "Works", jp: "制作実績" }}
                description={{
                    ko: "KURU 마트, 하루칠판, 네모마켓 등 배성현이 2018년부터 만든 웹·모바일 작업물을 연도별로 모았습니다.",
                    en: "Web and mobile projects by Bae Seonghyeon since 2018, listed by year, including KURU Mart, Haru Kokuban and NAEMO NFT Marketplace.",
                    jp: "KURUマート、はる黒板、NAEMOマーケットなど、ペ・ソンヒョンが2018年から手がけたWeb・モバイルの制作実績を年ごとにまとめました。",
                }}
            />
            <Book initialRoute="/works" initialProfile={initialProfile} initialWorks={initialWorks} />
        </>
    );
};

// 책 내용을 빌드 때 HTML 에 미리 그린다(처음 데이터 = 저장소 JSON)
export const getStaticProps: GetStaticProps<BookStaticProps> = async () => ({ props: bookStaticProps() });

export default Works;
