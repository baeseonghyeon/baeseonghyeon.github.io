import profileJson from "data/profile.json";
import workJson from "data/work.json";
import { ProfileDTO } from "interface/dto/profile";
import { WorkData, WorkDTO } from "interface/dto/work";

// 책 화면의 처음 데이터 — 빌드 때 저장소의 JSON 을 페이지 HTML 에 넣어, 자바스크립트 전에도(검색엔진 포함) 글이 보이게 한다.
// 브라우저에서는 Firestore 를 다시 읽어 바뀐 것만 반영한다(components/book/book.tsx)
export interface BookStaticProps {
    initialProfile: ProfileDTO;
    initialWorks: WorkData[];
}

// getStaticProps 에서만 부른다(클라이언트 번들에 JSON 이 들어가지 않게)
export const bookStaticProps = (): BookStaticProps => ({
    initialProfile: profileJson as unknown as ProfileDTO,
    initialWorks: (workJson as WorkDTO).data,
});
