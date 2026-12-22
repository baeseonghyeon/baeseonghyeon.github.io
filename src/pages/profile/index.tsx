import { GetStaticProps, NextPage } from "next";
import Book from "components/book/book";
import SeoHead from "components/seoHead/seoHead";
import { BookStaticProps, bookStaticProps } from "libs/bookStaticData";

// 소개 = 책의 소개 쪽을 펼친 상태
const Profile: NextPage<BookStaticProps> = ({ initialProfile, initialWorks }) => {
    return (
        <>
            <SeoHead title={{ ko: "소개", en: "About", jp: "自己紹介" }} />
            <Book initialRoute="/profile" initialProfile={initialProfile} initialWorks={initialWorks} />
        </>
    );
};

// 책 내용을 빌드 때 HTML 에 미리 그린다(처음 데이터 = 저장소 JSON)
export const getStaticProps: GetStaticProps<BookStaticProps> = async () => ({ props: bookStaticProps() });

export default Profile;
