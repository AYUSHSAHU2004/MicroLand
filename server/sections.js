function getSections(content) {
  const lines = String(content || '').split(/\r?\n/);
  const sections = [];
  let current = null;

  for (const line of lines) {
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (heading) {
      if (current) sections.push({ title: current.title, text: current.lines.join('\n').trim() });
      current = { title: heading[2].trim(), lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }

  if (current) sections.push({ title: current.title, text: current.lines.join('\n').trim() });
  if (sections.length === 0 && String(content || '').trim()) {
    sections.push({ title: 'Notes', text: String(content).trim() });
  }
  // Headings with no text (like the note's main title) are not real sections.
  return sections.filter((section) => section.text);
}

module.exports = { getSections };
