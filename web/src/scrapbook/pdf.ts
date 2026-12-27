/** One finished page: a JPEG, its size in pixels, and how wide it is on paper (in points). */
export interface PdfPage { jpeg: Uint8Array; width: number; height: number; points: number }

/** Text in a PDF is written as UTF-16, so that a title in any script is kept. */
const text = (s: string) => `<FEFF${Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('')}>`;

/** A PDF with one picture on each page. */
export function pdfOf(pages: PdfPage[], title: string): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = [], starts: number[] = [], encoder = new TextEncoder();
  let size = 0;
  const add = (part: string | Uint8Array) => { const bytes = typeof part === 'string' ? encoder.encode(part) : part; parts.push(bytes); size += bytes.length; };
  const object = (body: string, stream?: Uint8Array) => {
    starts.push(size);
    add(`${starts.length} 0 obj\n${body}\n`);
    if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); }
    add('endobj\n');
  };
  add('%PDF-1.4\n');
  add(new Uint8Array([37, 226, 227, 207, 211, 10])); // says that the file holds more than plain text
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`);
  object(`<< /Title ${text(title)} >>`);
  pages.forEach(({ jpeg, width, height, points }, i) => {
    const id = 4 + i * 3, w = points.toFixed(2), h = (points * height / width).toFixed(2);
    const draw = encoder.encode(`q ${w} 0 0 ${h} 0 0 cm /P Do Q`);
    object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /P ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
    object(`<< /Length ${draw.length} >>`, draw);
    object(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  });
  const table = size;
  add(`xref\n0 ${starts.length + 1}\n0000000000 65535 f \n${starts.map((s) => `${String(s).padStart(10, '0')} 00000 n \n`).join('')}`);
  add(`trailer\n<< /Size ${starts.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  const file = new Uint8Array(size);
  let at = 0;
  for (const part of parts) { file.set(part, at); at += part.length; }
  return file;
}

/** A name that Windows, Android and iPhones accept, in any script. */
export const fileName = (...words: string[]) => `${words.join(' - ').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100).replace(/[. ]+$/, '') || 'Postcard'}.pdf`;
