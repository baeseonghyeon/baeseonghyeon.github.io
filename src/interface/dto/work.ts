import { MultilingualContent } from "interface";
export interface WorkDTO {
    data: WorkData[];
}

export interface WorkData {
    title: MultilingualContent;
    info: WorkInfo;
    description: WorkDescription;
    link?: WorkLink[] | null;
    thumbUrl?: string | null;
    image?: WorkMediaContent[] | null;
    video?: WorkMediaContent[] | null;
}

export interface WorkInfo {
    date: string;
    category: string[];
    role: string[];
    stack: string[];
    team?: MultilingualContent | null;
}

export enum WorkCategoryEnums {
    Web = "Web",
    Mobile = "Mobile",
}

export enum WorkRoleEnums {
    Development = "Development",
    Planning = "Planning",
    Design = "Design",
}

export interface WorkDescription extends MultilingualContent {
    link?: WorkDescriptionLink[];
}

export interface WorkDescriptionLink extends MultilingualContent {
    url?: string;
}

export interface WorkLink {
    type: string;
    name?: MultilingualContent;
    url: string;
}

export type WorkLinkType = "Github Repository" | "Website";

export interface WorkMediaContent {
    url: string;
    fullSize?: boolean;
    // 이 그림이 속한 설명의 소제목(한국어 그대로) — 그 소제목부터 새 장이 되어 글 바로 아래에 그림이 놓인다. 다음 장이 나올 때까지 이어진다
    section?: string;
    // 도판 아래 설명(무슨 화면인지)
    caption?: MultilingualContent | null;
}
