// 바깥 데이터(Firestore)에서 온 링크는 웹·메일 주소만 쓴다 — javascript: 같은 주소가 들어와도 눌리지 않게
export const safeUrl = (url?: string) => (url && /^(https?:|mailto:)/i.test(url.trim()) ? url : undefined);
