import { GetStaticProps, NextPage } from "next";
import Book from "components/book/book";
import SeoHead from "components/seoHead/seoHead";
import { BookStaticProps, bookStaticProps } from "libs/bookStaticData";

// 소개 = 책의 소개 쪽을 펼친 상태
const Profile: NextPage<BookStaticProps> = ({ initialProfile, initialWorks }) => {
    return (
        <>
            <SeoHead
                title={{ ko: "소개", en: "About", jp: "自己紹介" }}
                description={{
                    ko: "도쿄에서 식자재 발주 서비스를 이끄는 테크 리드 배성현의 소개와 경력, 기술입니다.",
                    en: "About Bae Seonghyeon, a tech lead in Tokyo running a food-ordering service for restaurants: background, career and skills.",
                    jp: "東京で飲食店向け食材発注サービスをリードするテックリード、ペ・ソンヒョンの自己紹介・経歴・スキルです。",
                }}
            />
            <Book initialRoute="/profile" initialProfile={initialProfile} initialWorks={initialWorks} />
        </>
    );
};

// 책 내용을 빌드 때 HTML 에 미리 그린다(처음 데이터 = 저장소 JSON)
export const getStaticProps: GetStaticProps<BookStaticProps> = async () => ({ props: bookStaticProps() });

export default Profile;
