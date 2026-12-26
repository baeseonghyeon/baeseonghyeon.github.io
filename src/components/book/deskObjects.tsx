import cb from "classnames/bind";
import { safeUrl } from "libs/safeUrl";
import { useEffect, useRef } from "react";
import { Language } from "interface/enums";
import EngravedIcon, { iconKindOf } from "./engravedIcon";
import { t } from "./bookText";
import LaterImg from "./laterImg";
import { Season } from "libs/season";
import styles from "./book.module.scss";

const cn = cb.bind(styles);

// 책상 위 물건마다 하는 일: 커피 = 커피챗, 쪽지 = 연락처, 만년필 = 쓴 글(블로그), 안경 = 크게 보기, 열쇠고리(PC 만) = 호주 이야기
export type DeskCard = "coffee" | "note" | "pen" | "glasses" | "keyring";

interface Contact {
    label: string;
    url: string;
}

interface DeskObjectsProps {
    language: Language;
    isMobile: boolean;
    low: boolean; // 옆으로 눕힌 휴대폰 — 쪽지를 작게 놓고 연락처는 카드로
    tight: boolean; // 책상이 좁아 쪽지를 내려 둘 때
    hidden: boolean; // 크게 보기·모바일 자리 없음
    reading: boolean;
    onToggleReading: () => void;
    card: DeskCard | null;
    setCard: (c: DeskCard | null) => void;
    mail?: string;
    blog?: string;
    contacts: Contact[];
    season: Season | null;
    onCover: boolean; // 책이 덮여 있을 때
    imagesOn: boolean; // 물건 그림을 받아도 되는지
}

const CLOSE_DELAY = 180; // 물건에서 카드로 마우스를 옮기는 동안 닫히지 않게

/*
 * 물건의 뜻은 카드 한 장으로 말한다.
 * - PC: 물건에 올리면 바로 카드가 뜨고, 누르면 그 물건이 하는 일(블로그 열기·크게 보기)을 한다.
 * - 모바일: 누르면 카드가 뜨고, 카드 안 단추로 일을 한다.
 * 쪽지는 PC 에선 연락처가 이미 적혀 있어 카드가 없고, 모바일에선 카드에 연락처를 보여 준다.
 */
const DeskObjects = (props: DeskObjectsProps) => {
    const { language, isMobile, low, tight, hidden, reading, onToggleReading, card, setCard, mail, blog, contacts, season, onCover, imagesOn } =
        props;
    const L = (k: Parameters<typeof t>[0]) => t(k, language);
    const cardRef = useRef<HTMLDivElement>(null);
    const objsRef = useRef<HTMLDivElement>(null);
    const closeTimer = useRef<number>();
    const skipOpen = useRef(false); // 카드를 닫으며 물건으로 초점을 돌릴 때는 다시 열지 않는다

    // 카드 안 링크·단추(키보드로 오갈 때 쓴다)
    const cardItems = () => Array.from(cardRef.current?.querySelectorAll<HTMLElement>("a[href], button") ?? []);
    const triggerOf = (kind: DeskCard) => objsRef.current?.querySelector<HTMLElement>(`[data-card="${kind}"]`);

    const keepOpen = () => window.clearTimeout(closeTimer.current);
    const closeSoon = () => {
        keepOpen();
        closeTimer.current = window.setTimeout(() => {
            // 키보드로 카드 안을 고르는 중이면 마우스가 벗어나도 닫지 않는다
            if (!cardRef.current?.querySelector(":focus-visible")) setCard(null);
        }, CLOSE_DELAY);
    };
    useEffect(() => () => window.clearTimeout(closeTimer.current), []);

    // 카드·물건 밖(책상 빈 곳 등)을 누르면 닫는다 — 아이패드처럼 PC 화면을 손가락으로 쓸 때도(올렸다 떼기가 없어 닫히지 않았다)
    useEffect(() => {
        if (!card) return;
        const onDown = (e: PointerEvent) => {
            const el = e.target as Element;
            if (cardRef.current?.contains(el) || el.closest?.("[data-card]") || el.closest?.(`.${cn("obj")}`)) return;
            setCard(null);
        };
        document.addEventListener("pointerdown", onDown);
        return () => document.removeEventListener("pointerdown", onDown);
    }, [card, setCard]);

    // PC 는 올리면·키보드로 고르면 뜨고, 모바일은 누르면 뜬다(다시 누르면 닫힘)
    const trigger = (kind: DeskCard) =>
        isMobile
            ? {
                  "data-card": kind,
                  onClick: (e: React.MouseEvent) => {
                      e.preventDefault();
                      setCard(card === kind ? null : kind);
                  },
              }
            : {
                  "data-card": kind,
                  onMouseEnter: () => {
                      keepOpen();
                      setCard(kind);
                  },
                  onMouseLeave: closeSoon,
                  onFocus: () => {
                      if (skipOpen.current) return;
                      keepOpen();
                      setCard(kind);
                  },
                  onBlur: (e: React.FocusEvent) => {
                      if (!cardRef.current?.contains(e.relatedTarget as Node)) closeSoon();
                  },
                  // 카드는 물건들 뒤에 그려져 있어 Tab 이 다음 물건으로 건너뛰고 카드가 닫혔다 — 열린 카드 안으로 먼저 들어간다
                  onKeyDown: (e: React.KeyboardEvent) => {
                      if (e.key !== "Tab" || e.shiftKey || card !== kind) return;
                      const first = cardItems()[0];
                      if (!first) return;
                      e.preventDefault();
                      first.focus();
                  },
              };

    const contactList = (
        <div className={cn("note")}>
            {contacts.map((c) => {
                const kind = iconKindOf(c.label, c.url);
                if (kind === "velog") return null; // 블로그는 만년필이 맡는다(마지막 연락 쪽에는 있다)
                return (
                    <a key={c.url} href={safeUrl(c.url)} target="_blank" rel="noreferrer">
                        {kind && <EngravedIcon kind={kind} size={20} />}
                        <span>{c.label}</span>
                    </a>
                );
            })}
        </div>
    );

    const cards: Record<DeskCard, { kicker: string; title: string; body: React.ReactNode; cta?: React.ReactNode }> = {
        coffee: {
            kicker: L("coffee"),
            title: L("coffeeTitle"),
            body: L("coffeeBody"),
            cta: mail && (
                <a className={cn("chat__cta")} href={`${mail}?subject=${encodeURIComponent(L("coffeeSubject"))}`}>
                    <EngravedIcon kind="mail" size={18} />
                    <span>{L("coffeeCta")}</span>
                </a>
            ),
        },
        pen: {
            kicker: L("pen"),
            title: L("penTitle"),
            body: L("penBody"),
            cta: blog && (
                <a className={cn("chat__cta")} href={safeUrl(blog)} target="_blank" rel="noreferrer">
                    <EngravedIcon kind="velog" size={18} />
                    <span>{L("penCta")}</span>
                </a>
            ),
        },
        glasses: {
            kicker: L("glasses"),
            title: L("glassesTitle"),
            body: L(isMobile ? "glassesBodyMobile" : "glassesBody"),
            cta: (
                <button
                    type="button"
                    className={cn("chat__cta")}
                    onClick={() => {
                        setCard(null);
                        onToggleReading();
                    }}
                >
                    <span>{L(reading ? "glassesOff" : "glassesCta")}</span>
                </button>
            ),
        },
        keyring: { kicker: L("keyring"), title: L("keyringTitle"), body: L("keyringBody") },
        note: {
            kicker: L("noteLabel"),
            title: L("noteTitle"),
            body: contactList,
        },
    };

    // 마지막으로 연 카드 내용은 닫히는 동안에도 남겨 둔다(사라지는 모습까지 그리기 위해)
    const shown = useRef<DeskCard>("coffee");
    if (card) shown.current = card;
    const c = cards[shown.current];

    // 카드 제목의 손글씨 글꼴을 미리 받아 둔다 — 닫힌 카드는 숨겨져 있어 처음 열 때에야 손글씨 글꼴을 받기 시작해,
    // 열린 뒤 글씨가 바뀌어 보였다. 첫 화면을 늦추지 않게 한가할 때, 카드 네 장에 쓰는 글자만
    useEffect(() => {
        const el = cardRef.current;
        if (!el || !document.fonts?.load) return;
        const load = () => {
            const node = el.querySelector(`.${cn("chat__title")}`);
            if (!node) return;
            const st = getComputedStyle(node);
            const text = Object.values(cards).map((x) => x.title).join("");
            // 대체 글꼴까지 적으면 안 쓰는 것도 받으므로 맨 앞 글꼴(손글씨)만
            document.fonts.load(`${st.fontWeight} ${st.fontSize} ${st.fontFamily.split(",")[0]}`, text).catch(() => undefined);
        };
        const id = window.setTimeout(load, 1200);
        return () => window.clearTimeout(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [language]);

    return (
        <div
            ref={objsRef}
            className={cn(
                "objs",
                tight && "objs--tight",
                hidden && "objs--reading",
                isMobile && "objs--mobile",
            )}
        >
            {/* 커피 = 커피챗 */}
            <button
                type="button"
                className={cn("obj", "obj--mug", card === "coffee" && "is-open")}
                aria-label={L("coffee")}
                aria-expanded={card === "coffee"}
                aria-controls="desk-card"
                {...trigger("coffee")}
            >
                <LaterImg on={imagesOn} name={season?.mug ?? "mug"} />
            </button>

            {/* 쪽지 = 연락처 */}
            {isMobile || low ? (
                <button
                    type="button"
                    className={cn("obj", "obj--note", card === "note" && "is-open")}
                    aria-label={L("noteLabel")}
                    aria-expanded={card === "note"}
                    aria-controls="desk-card"
                    {...trigger("note")}
                >
                    <LaterImg on={imagesOn} name="note" />
                </button>
            ) : (
                <div className={cn("noteSlot")}>
                    <div className={cn("obj", "obj--note", "obj--written")} aria-label={L("noteLabel")}>
                        <LaterImg on={imagesOn} name="note" />
                        {contactList}
                    </div>
                </div>
            )}

            {/* 만년필 = 쓴 글(블로그) — PC 는 누르면 블로그로 */}
            {blog && (
                <a
                    className={cn("obj", "obj--pen", card === "pen" && "is-open")}
                    href={safeUrl(blog)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={L("pen")}
                    aria-controls="desk-card"
                    {...trigger("pen")}
                >
                    <LaterImg on={imagesOn} name="pen" />
                </a>
            )}

            {/* 안경 = 크게 보기 — 누르면 카드를 거치지 않고 바로 켜고 끈다(PC 는 올렸을 때 설명 카드만 뜬다) */}
            <button
                type="button"
                className={cn("obj", "obj--glasses", card === "glasses" && "is-open")}
                aria-label={L("glasses")}
                aria-pressed={reading}
                aria-controls="desk-card"
                {...trigger("glasses")}
                onClick={() => {
                    setCard(null);
                    onToggleReading();
                }}
            >
                <LaterImg on={imagesOn} name="glasses" />
            </button>

            {/* 지게차 열쇠고리 = 호주 이야기 — 책상 배치에만 놓는다(모바일은 책 사이, tuckedKeyring). obj--ringAway 는 옆자리가 좁은 화면에서만 치운다 */}
            {!isMobile && !low && (
                <button
                    type="button"
                    className={cn("obj", "obj--keyring", !onCover && "obj--ringAway", card === "keyring" && "is-open")}
                    aria-label={L("keyring")}
                    aria-expanded={card === "keyring"}
                    aria-controls="desk-card"
                    {...trigger("keyring")}
                >
                    <img src="/img/book/keyring.webp?v=2" alt="" loading="lazy" />
                </button>
            )}

            {/* 특별한 날의 꾸밈 — 펼치면 책이 놓일 자리라 표지에서만 보인다 */}
            {!isMobile && !low && season?.object && (
                <div
                    className={cn("obj", "obj--season", !onCover && "obj--away")}
                    style={{ "--w": season.size ?? 260 } as React.CSSProperties}
                    aria-hidden
                >
                    <LaterImg on={imagesOn} name={season.object} />
                </div>
            )}

            {/* 카드는 늘 그려 두고 열고 닫을 때 모두 움직인다(닫힌 동안은 보이지도, 눌리지도 않는다) */}
            <div
                id="desk-card"
                ref={cardRef}
                className={cn("chat", `chat--${shown.current}`, card && "chat--open")}
                role="dialog"
                aria-label={c.title}
                aria-hidden={!card}
                onMouseEnter={isMobile ? undefined : keepOpen}
                onMouseLeave={isMobile ? undefined : closeSoon}
                onKeyDown={
                    isMobile
                        ? undefined
                        : (e) => {
                              if (e.key === "Escape") {
                                  // 카드만 닫고 초점은 물건으로 — 감춰진 링크에 초점이 남지 않게
                                  e.stopPropagation();
                                  skipOpen.current = true;
                                  triggerOf(shown.current)?.focus();
                                  skipOpen.current = false;
                                  setCard(null);
                                  return;
                              }
                              if (e.key !== "Tab") return;
                              const items = cardItems();
                              if (document.activeElement !== items[e.shiftKey ? 0 : items.length - 1]) return;
                              // 카드 끝에서는 물건으로 돌아간다. 앞으로 갈 땐 물건 다음 차례로 —
                              // 마지막 물건이면 카드가 바로 뒤에 있어 브라우저에 맡기면 카드에 갇힌다
                              const from = triggerOf(shown.current);
                              if (!from) return;
                              e.preventDefault();
                              if (e.shiftKey) {
                                  from.focus();
                                  return;
                              }
                              const all = Array.from(document.querySelectorAll<HTMLElement>("a[href], button, iframe, [tabindex]")).filter(
                                  (el) =>
                                      el.tabIndex >= 0 &&
                                      !cardRef.current?.contains(el) &&
                                      !el.closest("[inert]") &&
                                      el.getClientRects().length > 0 &&
                                      getComputedStyle(el).visibility === "visible",
                              );
                              (all[all.indexOf(from) + 1] ?? from).focus();
                          }
                }
                onBlur={(e) => {
                    if (!isMobile && !e.currentTarget.contains(e.relatedTarget as Node)) closeSoon();
                }}
            >
                <div className={cn("chat__kicker")}>{c.kicker}</div>
                <div className={cn("chat__title")}>{c.title}</div>
                <div className={cn("chat__body")}>{c.body}</div>
                {c.cta}
                {isMobile && (
                    <button
                        type="button"
                        className={cn("chat__close")}
                        onClick={() => setCard(null)}
                        aria-label={L("close")}
                    >
                        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                            <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                        </svg>
                    </button>
                )}
            </div>
        </div>
    );
};

export default DeskObjects;
