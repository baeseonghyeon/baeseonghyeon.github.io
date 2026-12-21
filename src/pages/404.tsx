import type { NextPage } from "next";
import Book from "components/book/book";
import SeoHead from "components/seoHead/seoHead";

// 없는 주소 = 덮인 책 표지 위에 「찾는 쪽이 없어요」 쪽지(펼치면 떼어진다)
const NotFound: NextPage = () => {
    return (
        <>
            <SeoHead />
            <Book initialRoute="/" notFound />
        </>
    );
};

export default NotFound;
