import { fileName, pdfOf, type PdfPage } from './pdf.ts';

const MARGIN = 26; // a little of the blue around every page

const dataUrl = (blob: Blob) => new Promise<string>((done, fail) => {
  const reader = new FileReader();
  reader.onload = () => done(reader.result as string);
  reader.onerror = () => fail(reader.error);
  reader.readAsDataURL(blob);
});
async function load(url: string) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error('A part of the postcard could not be loaded.');
  return dataUrl(await answer.blob());
}

/** The page's own styles as text, with the letters inside, because a picture may not load anything from outside. */
async function styles() {
  let css = '';
  for (const sheet of document.styleSheets) {
    const base = sheet.href ?? location.href;
    for (const rule of sheet.cssRules) {
      let words = rule.cssText;
      if (rule instanceof CSSFontFaceRule) {
        for (const [whole, , url] of words.matchAll(/url\((["']?)(?!data:)([^"')]+)\1\)/g)) words = words.replace(whole, `url("${await load(new URL(url!, base).href)}")`);
      }
      css += `${words}\n`;
    }
  }
  return css;
}

/** Paper cannot scroll: words that need it on the screen get smaller here until all of them are seen. */
function showAllWords(page: HTMLElement) {
  page.querySelectorAll<HTMLElement>('p[data-long]').forEach((p) => {
    delete p.dataset.long;
    p.style.overflowWrap = 'anywhere';
    for (let size = 0.8; size >= 0.3 && p.scrollHeight > p.clientHeight + 1; size -= 0.05) p.style.setProperty('--fit', size.toFixed(2));
  });
  page.querySelectorAll<HTMLElement>('.sb-question').forEach((q) => { q.style.maxHeight = 'none'; });
}

async function picture(svg: string) {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  return image;
}

/** Every page of the open postcard as one PDF. It is made on this device, and nothing is sent anywhere. */
async function make(stage: HTMLElement, title: string): Promise<Blob> {
  await document.fonts.ready;
  const book = stage.querySelector<HTMLElement>('.sb-book')!, width = book.offsetWidth, height = book.offsetHeight;
  const drawn = [...stage.querySelectorAll<HTMLElement>('.sb-mini > .sb-spread')]; // the overview already draws every page
  const css = await styles(), body = getComputedStyle(document.body), photos = new Map<string, Promise<string>>();
  const w = width + MARGIN * 2, h = height + MARGIN * 2, scale = Math.min(3, 2100 / w);

  const table = document.createElement('div');
  table.className = 'sb sb-paper';
  table.dataset.wide = stage.dataset.wide;
  table.inert = true;
  table.style.cssText = `--stage: ${width}px; --book-w: ${width}px; --book-h: ${height}px; width: ${w}px; height: ${h}px; padding: ${MARGIN}px; font-family: ${body.fontFamily}; font-size: ${body.fontSize}; line-height: ${body.lineHeight};`;
  const away = document.createElement('div'); // on the page, so that it has sizes, but out of sight
  away.style.cssText = 'position: fixed; left: -99999px; top: 0;';
  away.append(table);
  document.body.append(away);
  try {
    const pages: PdfPage[] = [];
    for (const page of drawn) {
      const copy = page.cloneNode(true) as HTMLElement;
      const before = page.querySelectorAll<HTMLElement>('.sb-cover h3'); // its size follows the window, which a picture does not have
      copy.querySelectorAll<HTMLElement>('.sb-cover h3').forEach((el, i) => { el.style.fontSize = getComputedStyle(before[i]!).fontSize; });
      copy.querySelectorAll('.voice').forEach((v) => v.remove()); // paper has no sound
      await Promise.all([...copy.querySelectorAll('img')].map(async (img) => {
        const src = img.getAttribute('src')!;
        if (!photos.has(src)) photos.set(src, load(src));
        img.loading = 'eager';
        img.src = await photos.get(src)!;
      }));
      table.replaceChildren(copy);
      showAllWords(copy);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><style>${css.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</style><foreignObject width="${w}" height="${h}">${new XMLSerializer().serializeToString(table)}</foreignObject></svg>`;
      let image = await picture(svg);
      if (/^((?!chrome|chromium|android).)*safari/i.test(navigator.userAgent)) { // Safari shows the photos and letters only the second time
        await new Promise((r) => setTimeout(r, 250));
        image = await picture(svg);
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
      const jpeg = await new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error('No picture'))), 'image/jpeg', 0.9));
      pages.push({ jpeg: new Uint8Array(await jpeg.arrayBuffer()), width: canvas.width, height: canvas.height, points: w * 0.75 });
    }
    return new Blob([pdfOf(pages, title)], { type: 'application/pdf' });
  } finally { away.remove(); }
}

export async function downloadBook(stage: HTMLElement, title: string, name: string) {
  const url = URL.createObjectURL(await make(stage, `${title} - ${name}`)), link = document.createElement('a');
  link.href = url;
  link.download = fileName(title, name);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
