// Render with browser fonts so note titles in any supported script survive export.
function renderPages({ data, stats, filters, plan, insights }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1190;
  canvas.height = 1684;
  const ctx = canvas.getContext('2d');
  const pages = [];
  let y;
  function startPage() {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#4338ca';
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText('StudyBuddy   /   Progress report', 72, 82);
    ctx.font = '24px sans-serif';
    ctx.fillText(new Date().toLocaleDateString() + '    ·    Page ' + (pages.length + 1), 795, 82);
    y = 155;
  }
  function finishPage() {
    const jpeg = canvas.toDataURL('image/jpeg', 0.91).split(',')[1];
    pages.push(Uint8Array.from(atob(jpeg), c => c.charCodeAt(0)));
  }
  function write(text, heading = false) {
    if (heading) y += 20;
    const font = heading ? 'bold 32px sans-serif' : '26px sans-serif';
    function draw(line) {
      if (y > (heading ? 1520 : 1600)) {
        finishPage();
        startPage();
      }
      ctx.font = font;
      ctx.fillStyle = heading ? '#4338ca' : '#1e293b';
      ctx.fillText(line, 72, y);
      y += heading ? 52 : 39;
    }
    ctx.font = font;
    let line = '';
    for (const word of text.split(/\s+/)) {
      if (line && ctx.measureText(line + ' ' + word).width > 1040) {
        draw(line);
        line = '';
      }
      if (line) line += ' ';
      if (ctx.measureText(word).width <= 1040) line += word;
      else for (const char of word) {
        if (ctx.measureText(line + char).width > 1040) {
          draw(line);
          line = '';
        }
        line += char;
      }
    }
    if (line) draw(line);
  }

  startPage();
  write([filters.title || 'All notes', filters.difficulty || 'All levels',
    filters.start || 'First attempt', filters.end || 'Today'].join('   /   '));
  write('Exam readiness   ' + stats.score + ' / 100', true);
  write(`${data.attempts.length} attempts · ${stats.correct}/${stats.total} correct · ${stats.accuracy.toFixed(1)}% accuracy`);
  write('Practice estimate using 70% accuracy and 30% share of topics at 60% or higher. Without topic data, only accuracy counts.');
  if (insights) {
    write('AI performance insights', true);
    write(insights.insight);
    write('Mistake patterns — ' + insights.pattern);
    write('Next exercise — ' + insights.action);
  }
  if (data.topics.length) {
    write('Topic scores', true);
    for (const t of data.topics) {
      write(`${t.topic || 'Uncategorized'} — ${t.correct}/${t.total} (${t.percent.toFixed(2)}%)${t.weak ? ' · Weak' : ''}`);
    }
    write('Revision timetable', true);
    for (const d of plan) write(`${d.date} · ${d.minutes} min · ${d.title} — ${d.task}`);
  }
  write('Score trend and history · oldest first', true);
  for (const a of data.attempts) {
    write(`#${a.id} · ${new Date(a.created_at).toLocaleString()} · ${a.note_title} — ${a.score}/${a.total} (${a.percent.toFixed(2)}%)`);
  }
  finishPage();
  return pages;
}

// Each A4 page references one JPEG and a short drawing command.
function pdfBlob(images) {
  const chunks = [];
  const offsets = [0];
  let size = 0;
  function append(value) {
    const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value;
    chunks.push(bytes);
    size += bytes.length;
  }
  function object(body, stream) {
    offsets.push(size);
    append(`${offsets.length - 1} 0 obj\n<< ${body} >>\n`);
    if (stream) {
      append('stream\n');
      append(stream);
      append('\nendstream\n');
    }
    append('endobj\n');
  }
  append('%PDF-1.4\n');
  object('/Type /Catalog /Pages 2 0 R');
  const kids = images.map((_, i) => (3 + i * 3) + ' 0 R').join(' ');
  object(`/Type /Pages /Kids [${kids}] /Count ${images.length}`);
  for (const image of images) {
    const id = offsets.length;
    object(`/Type /Page /Parent 2 0 R /MediaBox [0 0 595 842]
      /Resources << /XObject << /Photo ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R`);
    object(`/Type /XObject /Subtype /Image /Width 1190 /Height 1684
      /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length}`, image);
    const draw = 'q 595 0 0 842 0 0 cm /Photo Do Q';
    object('/Length ' + draw.length, draw);
  }
  const xref = size;
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) append(String(offset).padStart(10, '0') + ' 00000 n \n');
  append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
}

export function downloadReport(report) {
  const url = URL.createObjectURL(pdfBlob(renderPages(report)));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'StudyBuddy-progress.pdf';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
