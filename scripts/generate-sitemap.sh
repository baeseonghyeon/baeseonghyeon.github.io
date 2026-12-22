# 저장소 루트에서 실행: sh scripts/generate-sitemap.sh
# (예전 gh-pages 용 gzip 사이트맵·구글 핑은 없앴다 — 사이트는 Firebase Hosting https://baesh.web.app)
set -e
cd "$(dirname "$0")"

# 작업물 OG 이미지 생성 (그림 없는 작업물용)
mkdir -p ../public/og
echo "OG 이미지 생성중.."
node ./generate-og-images.js
echo "OG 이미지 생성 완료!"

# sitemap.xml·robots.txt 생성
node ./generate-sitemap.js
