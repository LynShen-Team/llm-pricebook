// This project moved into https://github.com/LynShen-Team/ai-almanac. The site pages now redirect there; the v1 data
// files stay as their last copy so existing links keep working, but they are no longer updated.
import { writeFileSync, mkdirSync } from 'node:fs';
const to = 'https://lynshen-team.github.io/ai-almanac/prices/';
const page = (url, lang) => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>Moved</title><link rel="canonical" href="${url}"><meta http-equiv="refresh" content="0; url=${url}"><meta name="robots" content="noindex"></head><body><p>${lang === 'en' ? 'This page moved to' : '本页已迁移到'} <a href="${url}">${url}</a></p></body></html>`;
writeFileSync('dist/index.html', page(to, 'en'));
mkdirSync('dist/zh', { recursive: true });
writeFileSync('dist/zh/index.html', page(to + 'zh/', 'zh-CN'));
writeFileSync('dist/404.html', page(to, 'en'));
