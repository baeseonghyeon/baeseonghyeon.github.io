import cb from "classnames/bind";
import { memo, Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ProfileDTO } from "interface/dto/profile";
import { Language } from "interface/enums";
import { getLocalizedText } from "libs/languageHelper";
import { isMobileView } from "libs/mobileView";
import { safeUrl } from "libs/safeUrl";
import { BookPage, PlateItem, chapterStarts, followInBook, hrefOfRoute, subLine, textLines, workCover, workMainVideo, youtubeId, youtubePoster } from "./buildPages";
import { roleText, t } from "./bookText";
import EngravedIcon, { iconKindOf } from "./engravedIcon";
import { useSeason } from "libs/season";
import ObjImg from "./objImg";
import styles from "./book.module.scss";

const cn = cb.bind(styles);

interface Props {
    page: BookPage;
    pages: BookPage[];
    profile: ProfileDTO | null;
    language: Language;
    // 화면 근처 쪽만 그림·영상을 불러온다
    isNear: boolean;
    // 지금 화면에 펼쳐진 쪽인지 — 넘기면 재생 중인 영상을 멈춘다
    isShown?: boolean;
    onGo: (pageIndex: number) => void;
    // 모바일: 한 쪽에 다 담기지 않는 글 쪽을 이어지는 쪽으로 나눌 때 몇 번째 조각인지(0부터)
    part?: number;
    // 화면에 적는 쪽 번호(모바일은 나눈 쪽까지 세어 번호가 달라진다)
    num?: (pageIndex: number) => number;
    // 도판을 누르면 그 자리로 다가가 본다
    onZoom?: (el: HTMLElement) => void;
    // 다가가 보는 중인 도판의 영상 주소 — 그 도판 자리에서 재생한다(대학 시절 작업)
    film?: string;
}


// imgur 원본(수 MB PNG) 대신 긴 변 1024px JPEG 를 받는다(h = huge thumbnail)
const imageSrc = (url: string) => {
    const m = url.match(/^https?:\/\/(?:www\.)?imgur\.com\/(?:gallery\/|a\/)?([a-zA-Z0-9]+)$/);
    return m ? `https://i.imgur.com/${m[1]}h.jpg` : url;
};

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * 글이 쪽 안에 다 들어가도록 글자 크기를 조금씩 줄인다(언어마다 글 길이가 달라서).
 * 담는 상자는 높이가 정해져 있어야 하고, 안쪽 글 크기는 em 으로 잡는다.
 */
// skipMobile: 모바일에서는 줄이지 않는다(넘치는 글은 다음 쪽으로 이어진다 — book.tsx 쪽 나누기)
const useFitText = (base: number, min: number, active: boolean, deps: unknown[], skipMobile = false) => {
    const ref = useRef<HTMLDivElement>(null);
    useIsoLayoutEffect(() => {
        const el = ref.current;
        if (!el || !active) return; // 화면 근처 쪽만 맞춘다
        const fit = () => {
            if (skipMobile && isMobileView()) {
                el.style.fontSize = "";
                el.removeAttribute("data-more");
                return;
            }
            // 데스크톱 작업 설명은 단으로 흘러 넘치면 옆 단(이어지는 쪽)으로 간다 — 조금 넘치는 글만 13.5px 까지 줄여
            // 한 쪽에 담고, 그래도 넘치면 이어지는 쪽으로(book.tsx 가 단 수를 잰다). 상자 안 스크롤은 없다
            const flow = skipMobile ? el.closest<HTMLElement>("[data-work-flow]") : null;
            const over = () => (flow ? flow.scrollWidth > flow.clientWidth + 1 : el.scrollHeight > el.clientHeight + 1);
            const floor = flow ? Math.max(min, 13.5) : min;
            let size = base;
            el.style.fontSize = `${size}px`;
            while (over() && size > floor) {
                size -= 0.5;
                el.style.fontSize = `${size}px`;
            }
            if (flow) {
                el.removeAttribute("data-more");
                return;
            }
            more();
        };
        // 가장 작게 줄여도 넘치면(긴 작업 설명) 상자 안에서 위아래로 밀어 읽는다 — 아래에 글이 더 있는 동안만 끝자락을 흐린다
        const more = () => el.toggleAttribute("data-more", el.scrollHeight - el.clientHeight - el.scrollTop > 2);
        fit();
        document.fonts?.ready.then(fit);
        document.fonts?.addEventListener?.("loadingdone", fit); // 늦게 온 글꼴로 글 폭이 바뀌면 다시
        window.addEventListener("resize", fit);
        el.addEventListener("scroll", more, { passive: true });
        return () => {
            document.fonts?.removeEventListener?.("loadingdone", fit);
            window.removeEventListener("resize", fit);
            el.removeEventListener("scroll", more);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
    return ref;
};

// 영상 도판: 표지 그림을 먼저 보이고, 누르면 그 자리에서 재생
// main: 작업 첫 장 대표 자리(표지 그림 = 대표 그림, 판 크기는 대표 도판 그대로)
const VideoPlate = ({ url, title, isNear, isShown, language, poster: cover, main }: { url: string; title: string; isNear: boolean; isShown: boolean; language: Language; poster?: string; main?: boolean }) => {
    const [playing, setPlaying] = useState(false);
    // 쪽을 넘기면(화면에서 벗어나면) 재생을 끝내고 표지 그림으로 되돌린다 — 넘긴 뒤에도 소리가 이어지지 않게
    useEffect(() => {
        if (!isShown) setPlaying(false);
    }, [isShown]);
    const id = youtubeId(url);
    const poster = cover ?? youtubePoster(url);
    const frame = cn("plate__frame", main ? "plate__frame--main" : "plate__frame--video");
    if (!id || !isNear) return <div className={frame} />;
    return (
        <div className={frame}>
            {playing ? (
                <>
                    {/* 표지 그림을 자리 잡이로 남긴다 — 영상 창은 기본 크기(300px)라 그대로 두면 재생하는 순간 도판이 작아진다 */}
                    {poster && !main && <img className={cn("plate__sizer")} src={poster} alt="" aria-hidden />}
                <iframe
                    src={`https://www.youtube.com/embed/${id}?autoplay=1&rel=0`}
                    title={title}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                />
                </>
            ) : (
                <button type="button" className={cn("plate__play")} onClick={() => setPlaying(true)} aria-label={t("play", language)}>
                    {poster && <img src={main ? imageSrc(poster) : poster} alt="" decoding="async" />}
                    <span className={cn("plate__playIcon")} />
                </button>
            )}
        </div>
    );
};

// 작은 사진(대학 시절 작업)의 영상: 다가가 보는 동안만 사진 위에서 재생한다. 받는 동안은 사진이 그대로 보인다
const Film = ({ url, title }: { url: string; title: string }) => {
    const [loaded, setLoaded] = useState(false);
    return (
        <iframe
            className={cn("early__film", loaded && "early__film--on")}
            src={`https://www.youtube.com/embed/${youtubeId(url)}?autoplay=1&rel=0&playsinline=1`}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            onLoad={() => setLoaded(true)}
        />
    );
};

// 작업 설명의 줄들 — 「소제목 — 내용」 줄은 소제목을 한 줄로 떼어 훑어보기 쉽게 한다
const Lines = ({ lines, detail = -1 }: { lines: string[]; detail?: number }) => (
    <>
        {lines.map((line, i) => {
            const [, sub, body] = line.match(subLine) ?? [];
            return sub ? (
                <Fragment key={i}>
                    <h3 className={cn("work__sub", { "work__sub--detail": i === detail })}>{sub}</h3>
                    <p>{body}</p>
                </Fragment>
            ) : (
                <p key={i}>{line}</p>
            );
        })}
    </>
);

// 글 쪽의 내용 묶음 — 모바일에서는 단(column)으로 흘려 넘치는 글을 다음 조각(part)으로 잇는다(book.tsx 가 조각 수를 잰다)
// 작업 설명(workId)은 데스크톱에서도 단으로 흘려 이어지는 쪽 수를 잰다(data-work-flow)
const Flow = ({ part, pageIndex, workId, children }: { part: number; pageIndex: number; workId?: string; children: React.ReactNode }) => (
    <div className={cn("flow")} data-flow={pageIndex} data-work-flow={workId} data-part={part} style={{ ["--part" as string]: part } as React.CSSProperties}>
        {children}
    </div>
);

const BookPageContent = (props: Props) => {
    const { page, pages, profile, language, isNear, isShown = true, onGo, part = 0, onZoom, film } = props;
    const num = props.num ?? ((i: number) => i);
    const self = pages.indexOf(page);
    const L = (c: Parameters<typeof getLocalizedText>[0]) =>
        getLocalizedText(c, language);
    const indexOf = (key: string) => pages.findIndex((p) => p.key === key);
    const profileText = (key: string) =>
        profile?.text.find((x) => x.common === key);
    const profileList = (key: string) =>
        profile?.list.find((x) => x.title.toLowerCase() === key.toLowerCase());

    // 누르거나 Enter·Space 면 그 자리로 다가가 보는 그림 액자
    const zoomable = (name: string, video = false) => ({
        "data-zoom": true,
        ...(onZoom && {
            role: "button",
            tabIndex: 0,
            "aria-label": `${t(video ? "play" : "zoomIn", language)} — ${name}`,
            onClick: (e: React.MouseEvent<HTMLElement>) => onZoom(e.currentTarget),
            onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                onZoom(e.currentTarget);
            },
        }),
    });

    // 쪽마다 길이가 바뀌는 글 상자 (작업 설명·표지 소개)
    const fitRef = useFitText(
        page.kind === "cover" ? 14 : 15,
        11.5,
        // 작업 설명은 멀리 있는 쪽도 미리 맞춘다 — 줄이기 전 크기로 쪽 수를 세면, 다가가 줄어든 뒤 이어지는 쪽이 빈 채로 남는다
        isNear || page.kind === "workLeft",
        [page.key, language, profile, isNear],
        page.kind === "workLeft",
    );

    const season = useSeason();
    // 초기 작업 연도 범위 (예: 2018 — 2020)
    const earlyYears = (() => {
        const ys = pages.filter((p) => p.kind === "early").flatMap((p) => p.early ?? []).map((w) => w.info.date.slice(0, 4)).sort();
        return ys.length ? `${ys[0]} — ${ys[ys.length - 1]}` : "";
    })();

    switch (page.kind) {
        case "cover": {
            // 표지는 책 부제목처럼 짧게 — 긴 소개 문장은 소개 쪽 첫 줄에 그대로 둔다
            const lead = profileText("cover-subtitle") ?? profileText("bae-seonghyeon");
            return (
                <div className={cn("pg", "pg--cover")}>
                    <div className={cn("cover__rule")} aria-hidden />
                    <div className={cn("cover__portrait")}>
                        <ObjImg name="portrait" alt={t("name", language)} first />
                        {/* 특별한 날의 차림은 달라지는 부분만 초상 위에 얹는다 — 얼굴은 늘 같은 그림이다 */}
                        {season?.wear && <ObjImg name={season.wear} first />}
                    </div>
                    <h1 className={cn("cover__name")}>{t("name", language)}</h1>
                    <div className={cn("cover__sub")}>{t("nameSub", language)}</div>
                    <div className={cn("cover__orn")} aria-hidden />
                    <div className={cn("cover__lead")} ref={fitRef}>
                        {lead ? <p>{L(lead)}</p> : null}
                    </div>
                    <div className={cn("cover__years")}>2018 — 2026</div>
                    {/* 휴대폰에는 넘김 안내 줄이 없다 — 표지에서만 한 줄로 알린다(PC 는 scss 에서 숨긴다) */}
                    <div className={cn("cover__hint")} aria-hidden>{t("openHint", language)} →</div>
                </div>
            );
        }

        case "contents": {
            const earlyPage = pages.findIndex((p) => p.kind === "early");
            const workLefts = pages
                .map((p, i) => ({ p, i }))
                // 이어지는 글 쪽(part)은 같은 작업물이라 차례에 한 번만
                .filter(({ p }) => p.kind === "workLeft" && !p.part);
            let lastYear = "";
            return (
                <div className={cn("pg", "pg--flow")}>
                    <Flow part={part} pageIndex={self}>
                    <h2 className={cn("pg__title")}>{t("contents", language)}</h2>
                    <div className={cn("pg__hint")}>
                        {t("contentsHint", language)}
                    </div>
                    <div className={cn("toc")}>
                        {(["about", "experience", "skills"] as const).map(
                            (k) => (
                                <a
                                    href={hrefOfRoute(pages[indexOf(k)]?.route ?? "/profile", language)}
                                    className={cn("toc__row")}
                                    key={k}
                                    onClick={(e) => followInBook(e, () => onGo(indexOf(k)))}
                                >
                                    <span className={cn("toc__title")}>
                                        {t(k, language)}
                                    </span>
                                    <span className={cn("leader")} />
                                    <span className={cn("toc__page")}>
                                        {num(indexOf(k))}
                                    </span>
                                </a>
                            ),
                        )}
                        {workLefts.map(({ p, i }) => {
                            const year = p.work!.info.date.slice(0, 4);
                            const showYear = year !== lastYear;
                            lastYear = year;
                            return (
                                <Fragment key={p.key}>
                                    {showYear && (
                                        <div className={cn("toc__year")}>
                                            {year}
                                        </div>
                                    )}
                                    <a
                                        href={hrefOfRoute(p.route, language)}
                                        className={cn("toc__row")}
                                        onClick={(e) => followInBook(e, () => onGo(i))}
                                    >
                                        <span className={cn("toc__title")}>
                                            {L(p.work!.title)}
                                        </span>
                                        <span className={cn("leader")} />
                                        <span className={cn("toc__page")}>
                                            {num(i)}
                                        </span>
                                    </a>
                                </Fragment>
                            );
                        })}
                        {earlyPage >= 0 && (
                            <>
                                <div className={cn("toc__year")}>{earlyYears}</div>
                                <a
                                    href={hrefOfRoute(pages[earlyPage].route, language)}
                                    className={cn("toc__row")}
                                    onClick={(e) => followInBook(e, () => onGo(earlyPage))}
                                >
                                    <span className={cn("toc__title")}>{t("early", language)}</span>
                                    <span className={cn("leader")} />
                                    <span className={cn("toc__page")}>{num(earlyPage)}</span>
                                </a>
                            </>
                        )}
                    </div>
                    </Flow>
                </div>
            );
        }

        case "early": {
            // 초기 작업: 작업마다 이름·연도, 한 줄 설명, 쓴 기술만
            return (
                <div className={cn("pg", "pg--flow")}>
                    <Flow part={part} pageIndex={self}>
                        {/* 이어지는 오른쪽 쪽은 제목 없이 목록만 */}
                        {page.key === "early" && <h2 className={cn("pg__title")}>{t("early", language)}</h2>}
                        {page.key === "early" && <div className={cn("pg__hint")}>{earlyYears}</div>}
                        <div className={cn("early")}>
                            {page.early!.map((w) => {
                                const video = workMainVideo(w)?.url;
                                const playing = !!video && film === video;
                                // 세로 폰 화면(-tall)에 영상이 있으면 세로 사진 대신 영상 썸네일을 4:3 그대로 — 눌러도 액자 모양이 바뀌지 않는다
                                const tall = /-tall\./.test(workCover(w)?.src ?? "");
                                const thumb = tall && video ? `https://i.ytimg.com/vi/${youtubeId(video)}/sddefault.jpg` : workCover(w)?.src;
                                return (
                                <div className={cn("early__item")} key={w.title.en}>
                                    {/* 대표 사진(썸네일 → 첫 그림 → 영상 표지) — 누르면 다른 도판처럼 다가가 보고, 영상이 있으면 그 자리에서 재생한다 */}
                                    <figure className={cn("plate", "early__plate", tall && (video ? "early__plate--film" : "early__plate--tall"))}>
                                        <div className={cn("plate__frame", onZoom && "plate__frame--zoom")} data-film={video} {...zoomable(L(w.title), !!video)}>
                                            {isNear && thumb && (
                                                <img src={imageSrc(thumb)} alt={L(w.title)} decoding="async" />
                                            )}
                                            {video && !playing && <span className={cn("plate__playIcon")} />}
                                            {playing && <Film url={video} title={L(w.title)} />}
                                        </div>
                                    </figure>
                                    <div className={cn("early__body")}>
                                    <div className={cn("row")}>
                                        <span>{L(w.title)}</span>
                                        <span className={cn("leader")} />
                                        <span className={cn("row__meta")}>{w.info.date}</span>
                                    </div>
                                    <p className={cn("early__desc")}>{L(w.description).split("\n")[0]}</p>
                                    <div className={cn("early__stack")}>{w.info.stack.join(" · ")}</div>
                                    </div>
                                </div>
                                );
                            })}
                        </div>
                    </Flow>
                </div>
            );
        }

        case "about": {
            const lead = profileText("bae-seonghyeon");
            const about = profileText("about");
            const where = profileText("location");
            return (
                <div className={cn("pg", "pg--flow")}>
                    <Flow part={part} pageIndex={self}>
                        <h2 className={cn("pg__title")}>{t("about", language)}</h2>
                        {lead && <p className={cn("about__lead")}>{L(lead)}</p>}
                        {about && <p className={cn("body")}>{L(about)}</p>}
                        {/* 사는 곳 — 소개 글 아래 따로 작은 단락으로 */}
                        {where && <p className={cn("about__where")}>{L(where)}</p>}
                    </Flow>
                </div>
            );
        }

        case "experience": {
            const list = profileList("experience");
            return (
                <div className={cn("pg", "pg--flow")}>
                    <Flow part={part} pageIndex={self}>
                    <h2 className={cn("pg__title")}>
                        {t("experience", language)}
                    </h2>
                    <div className={cn("rows")}>
                        {list?.listData.map((item, i) => (
                            <div className={cn("row")} key={i}>
                                {item.url ? (
                                    <a
                                        href={safeUrl(item.url)}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        {L({ ...item.title, common: undefined })}
                                    </a>
                                ) : (
                                    <span>
                                        {L({ ...item.title, common: undefined })}
                                    </span>
                                )}
                                <span className={cn("leader")} />
                                <span className={cn("row__meta")}>
                                    {item.title.common}
                                </span>
                            </div>
                        ))}
                    </div>
                    </Flow>
                </div>
            );
        }

        case "skills": {
            const groups = ["Skills", "Additional Skills"]
                .map((k) => profileList(k))
                .filter(Boolean);
            return (
                <div className={cn("pg", "pg--flow")}>
                    <Flow part={part} pageIndex={self}>
                        <h2 className={cn("pg__title")}>{t("skills", language)}</h2>
                        {/* 항목마다 묶어 둔다 — 모바일에서 다음 쪽으로 넘어갈 때 이름과 내용이 갈라지지 않게 */}
                        <dl className={cn("skills")}>
                            {groups.flatMap((g) =>
                                g!.listData.map((item, i) => (
                                    <div className={cn("skill")} key={`${g!.title}-${i}`}>
                                        <dt>{L({ ...item.title, common: undefined })}</dt>
                                        <dd>{item.detail ? L(item.detail) : item.title.common}</dd>
                                    </div>
                                )),
                            )}
                        </dl>
                    </Flow>
                </div>
            );
        }

        // 작업물 왼쪽 = 번호·제목·설명(글)
        case "workLeft": {
            const work = page.work!;
            // 그림이 딸린 소제목부터는 뒤의 장(도판 쪽)에 글과 그림을 함께 싣는다
            const until = Math.min(...Array.from(chapterStarts(work).values()), Infinity);
            const [lead, ...rest] = textLines(L(work.description)).slice(0, until);
            // 소제목이 많은 긴 글은 셋째 소제목부터 상세 설명으로 다음 쪽에 잇는다(데스크톱)
            const subs = rest.flatMap((line, i) => (subLine.test(line) ? [i] : []));
            const detail = subs.length > 3 ? subs[2] : -1;
            return (
                <div className={cn("pg", "pg--workText", "pg--flow")}>
                    <Flow part={part} pageIndex={self} workId={page.workId}>
                    {/* 머리 = 프로젝트 이름(큰 제목) + 기간·분류 */}
                    <div className={cn("work__head")}>
                        <h2 className={cn("work__name")}>{L(work.title)}</h2>
                        <div className={cn("work__kicker")}>
                            <span>{work.info.date}</span>
                            <span>{work.info.category.join(" · ")}</span>
                        </div>
                    </div>
                    <div className={cn("work__body")} ref={fitRef}>
                        {lead && <p className={cn("work__lead")}>{lead}</p>}
                        <Lines lines={rest} detail={detail} />
                    </div>
                    </Flow>
                </div>
            );
        }

        // 작업물 오른쪽 = 대표 도판·사실(역할·팀·기술·링크)
        case "workRight": {
            const work = page.work!;
            const cover = workCover(work);
            const mainVideo = workMainVideo(work);
            const firstPlates = indexOf(`${page.workId}-m0`);
            return (
                <div className={cn("pg", "pg--workSide")}>
                    {mainVideo ? (
                        <figure className={cn("plate", "plate--main")}>
                            <VideoPlate
                                url={mainVideo.url}
                                title={L(work.title)}
                                isNear={isNear}
                                isShown={isShown}
                                language={language}
                                poster={cover && !cover.video ? cover.src : undefined}
                                main
                            />
                        </figure>
                    ) : cover && (
                        <figure className={cn("plate", "plate--main")}>
                            {firstPlates > -1 ? (
                                <button type="button" className={cn("plate__frame", "plate__frame--main")} onClick={() => onGo(firstPlates)}>
                                    {isNear && <img src={imageSrc(cover.src)} alt={L(work.title)} decoding="async" />}
                                    {cover.video && <span className={cn("plate__playIcon")} />}
                                </button>
                            ) : (
                                <div className={cn("plate__frame", "plate__frame--main")}>
                                    {isNear && <img src={imageSrc(cover.src)} alt={L(work.title)} decoding="async" />}
                                </div>
                            )}
                        </figure>
                    )}
                    <dl className={cn("facts")}>
                        <dt>{t("role", language)}</dt>
                        <dd>{work.info.role.map((r) => roleText(r, language)).join(" · ")}</dd>
                        {work.info.team && (
                            <>
                                <dt>{t("team", language)}</dt>
                                <dd>{L(work.info.team)}</dd>
                            </>
                        )}
                        <dt>{t("stack", language)}</dt>
                        <dd>{work.info.stack.join(" · ")}</dd>
                        {work.link && work.link.length > 0 && (
                            <>
                                <dt>{t("links", language)}</dt>
                                <dd className={cn("facts__links")}>
                                    {work.link.map((link) => (
                                        <a key={link.url} href={safeUrl(link.url)} target="_blank" rel="noreferrer">
                                            {link.name ? L(link.name) : link.type} ↗
                                        </a>
                                    ))}
                                </dd>
                            </>
                        )}
                    </dl>
                    {firstPlates > -1 && (
                        <button type="button" className={cn("link")} onClick={() => onGo(firstPlates)}>
                            {t("more", language)}
                        </button>
                    )}
                </div>
            );
        }

        case "plates": {
            const title = L(page.work!.title);
            // 무슨 화면인지 적은 설명, 없으면 「그림 N」
            const label = (p: PlateItem) =>
                p.media.caption
                    ? L(p.media.caption)
                    : `${t(p.type === "video" ? "video" : "figure", language)} ${p.figNo}`;
            const plates = (
                    <div className={cn("plates", `plates--${page.layout}`)}>
                        {page.plates!.map((p) => (
                            <figure key={p.figNo} className={cn("plate", "plate--item")}>
                                {p.type === "video" ? (
                                    <VideoPlate url={p.media.url} title={`${label(p)}. ${title}`} isNear={isNear} isShown={isShown} language={language} />
                                ) : (
                                    <div
                                        className={cn("plate__frame", onZoom && "plate__frame--zoom")}
                                        {...zoomable(label(p))}
                                    >
                                        {isNear && <img src={imageSrc(p.media.url)} alt={`${label(p)}. ${title}`} decoding="async" />}
                                    </div>
                                )}
                                <figcaption className={cn("plate__caption")}>{label(p)}</figcaption>
                            </figure>
                        ))}
                    </div>
            );
            const running = (
                <div className={cn("plates__running")}>
                    {title} · {page.work!.info.date}
                </div>
            );
            // 장의 첫 쪽: 소제목과 글, 그 아래 첫 그림. 작은 폰에서 넘치면 그림이 다음 쪽으로 이어진다
            if (page.intro)
                return (
                    <div className={cn("pg", "pg--plates", "pg--chapter", "pg--flow")}>
                        <Flow part={part} pageIndex={self}>
                            <div className={cn("work__body")}>
                                <Lines lines={textLines(L(page.work!.description)).slice(...page.intro)} />
                            </div>
                            {plates}
                        </Flow>
                        {running}
                    </div>
                );
            return (
                <div className={cn("pg", "pg--plates")}>
                    {plates}
                    {running}
                </div>
            );
        }

        // 마지막 장: 맺음말 + 커피챗 권유 + 연락처 + 만든 이(콜로폰)를 한 흐름으로.
        // PC 는 왼쪽 쪽(contact)에 잉크병 그림, 오른쪽 쪽(back)에 글. 모바일은 back 이 없어 contact 한 쪽에 모두
        case "contact":
        case "back": {
            // 아직 쓸 잉크가 남은 잉크병
            const art = (
                <figure className={cn("plate", "plate--item", "back__art")}>
                    <div className={cn("plate__frame", onZoom && "plate__frame--zoom")} {...zoomable(t("inkCaption", language))}>
                        {isNear && <img src="/img/book/ink.webp" alt="" decoding="async" />}
                    </div>
                    <figcaption className={cn("plate__caption")}>{t("inkCaption", language)}</figcaption>
                </figure>
            );
            const split = pages.some((p) => p.kind === "back");
            if (split && page.kind === "contact") return <div className={cn("pg", "pg--back", "pg--backArt")}>{art}</div>;
            const contacts = profileList("contact")?.listData ?? [];
            const mail = contacts.find((x) => x.url?.startsWith("mailto:"))?.url;
            const colophon = profileText("description");
            return (
                <div className={cn("pg", "pg--back")}>
                    {!split && art}
                    <h2 className={cn("back__line")}>{t("nextChapter", language)}</h2>
                    <p className={cn("back__body")}>{t("coffeeBody", language)}</p>
                    {mail && (
                        <a className={cn("back__cta")} href={`${mail}?subject=${encodeURIComponent(t("coffeeSubject", language))}`}>
                            {t("coffeeCta", language)}
                        </a>
                    )}
                    <div className={cn("contact")}>
                        {contacts.map((item, i) => {
                            const kind = iconKindOf(L(item.title), item.url ?? "");
                            return (
                                <a key={i} href={safeUrl(item.url)} target="_blank" rel="noreferrer">
                                    {kind && <EngravedIcon kind={kind} size={20} />}
                                    <span>{L(item.title)}</span>
                                </a>
                            );
                        })}
                    </div>
                    <p className={cn("back__note")}>{t("resumeNote", language)}</p>
                    <span className={cn("back__end")}>{t("end", language)}</span>
                    {colophon && <p className={cn("colophon")}>{L(colophon)}</p>}
                </div>
            );
        }

        default:
            return <div className={cn("pg")} />;
    }
};

// 책장을 끄는 동안(움직일 때마다) 60쪽 내용을 다시 그리지 않게 — 받는 값이 같으면 건너뛴다
export default memo(BookPageContent);
