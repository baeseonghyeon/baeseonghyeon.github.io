// PR 미리보기 정리 — 최근 것만 남기고 오래된 미리보기 채널을 지운다.
// 미리보기는 사이트마다 만들 수 있는 수가 정해져 있어, 쌓이면 새 PR 의 미리보기 배포가 실패한다(2026-12-24 50개에서 실패).
// 운영(live)과 pr<번호>- 로 시작하지 않는 채널은 건드리지 않는다.
//
//   node scripts/clean-previews.mjs --pr 151          새 미리보기를 올리기 전: 이 PR 것까지 5개가 되게 지운다
//   node scripts/clean-previews.mjs --pr 151 --dry    지우지 않고 대상만 적는다
// 인증: FIREBASE_SERVICE_ACCOUNT(서비스 계정 JSON) 또는 ACCESS_TOKEN
import { createSign } from "node:crypto";

const PROJECT = "my-portfolio-cb110";
const SITE = "baesh";
const KEEP = 5;

const arg = (name) => {
    const i = process.argv.indexOf(name);
    return i < 0 ? undefined : process.argv[i + 1];
};
const dry = process.argv.includes("--dry");
const current = arg("--pr");

const getToken = async () => {
    if (process.env.ACCESS_TOKEN) return process.env.ACCESS_TOKEN;
    const key = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT ?? "null");
    if (!key) throw new Error("인증 정보가 없습니다");
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const body = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
        iss: key.client_email,
        scope: "https://www.googleapis.com/auth/firebase.hosting",
        aud: "https://oauth2.googleapis.com/token",
        iat: now,
        exp: now + 600,
    })}`;
    const sign = createSign("RSA-SHA256").update(body).sign(key.private_key, "base64url");
    const res = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${body}.${sign}` }),
    });
    if (!res.ok) throw new Error(`토큰 발급 실패 ${res.status}`);
    return (await res.json()).access_token;
};

const base = `https://firebasehosting.googleapis.com/v1beta1/projects/${PROJECT}/sites/${SITE}/channels`;
const headers = { Authorization: `Bearer ${await getToken()}`, "x-goog-user-project": PROJECT };

const channels = [];
let pageToken = "";
do {
    const res = await fetch(`${base}?pageSize=100${pageToken && `&pageToken=${encodeURIComponent(pageToken)}`}`, { headers });
    if (!res.ok) throw new Error(`목록 조회 실패 ${res.status}`);
    const page = await res.json();
    channels.push(...(page.channels ?? []));
    pageToken = page.nextPageToken ?? "";
} while (pageToken);

const previews = channels
    .map((c) => ({ id: c.name.split("/").pop(), at: c.updateTime ?? c.createTime }))
    .map((c) => ({ ...c, pr: c.id.match(/^pr(\d+)-/)?.[1] }))
    .filter((c) => c.pr && c.pr !== current) // 지금 PR 것은 이어서 다시 올리니 남긴다
    .sort((a, b) => b.at.localeCompare(a.at));
const old = previews.slice(current ? KEEP - 1 : KEEP);

console.log(`미리보기 ${previews.length}개(지금 PR 제외) 중 ${old.length}개 정리${dry ? " — 시험이라 지우지 않음" : ""}`);
for (const { id } of old) {
    if (dry) {
        console.log(`  ${id}`);
        continue;
    }
    const res = await fetch(`${base}/${id}`, { method: "DELETE", headers });
    console.log(`  ${id} ${res.ok ? "삭제" : `실패 ${res.status}`}`);
}
