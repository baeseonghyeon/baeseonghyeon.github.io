import { MultilingualContent } from "interface";

export interface ProfileDTO {
    text: textProfileType[];
    list: listProfileType[];
}

export interface textProfileType extends MultilingualContent {
    sort: number;
}
export interface listProfileType {
    title: string;
    sort: number;
    listData: ListContent[];
}

export interface ListContent {
    title: MultilingualContent;
    detail?: MultilingualContent; // 언어마다 다르게 적는 내용(없으면 title.common)
    icon?: boolean;
    url?: string;
}
