import type { GetStaticProps, NextPage } from "next";
import Book from "components/book/book";
import SeoHead from "components/seoHead/seoHead";
import { BookStaticProps, bookStaticProps } from "libs/bookStaticData";

// 없는 주소 = 덮인 책 표지 위에 「찾는 쪽이 없어요」 쪽지(펼치면 떼어진다)
const NotFound: NextPage<BookStaticProps> = ({ initialProfile, initialWorks }) => {
    return (
        <>
            <SeoHead />
            <Book initialRoute="/" notFound initialProfile={initialProfile} initialWorks={initialWorks} />
        </>
    );
};

// 책 내용을 빌드 때 HTML 에 미리 그린다(처음 데이터 = 저장소 JSON)
export const getStaticProps: GetStaticProps<BookStaticProps> = async () => ({ props: bookStaticProps() });

export default NotFound;
