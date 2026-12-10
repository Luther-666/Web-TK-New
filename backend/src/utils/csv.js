const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

function sanitizeCsvCell(value) {
  if (value === null || value === undefined) {
    return '';
  }

  const str = String(value);
  if (FORMULA_PREFIX_RE.test(str) || FORMULA_PREFIX_RE.test(str.trimStart())) {
    return `'${str}`;
  }

  return str;
}

function escapeCsvCell(value) {
  const safe = sanitizeCsvCell(value);
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildCsv(headers, rows) {
  const lines = [];

  if (Array.isArray(headers) && headers.length > 0) {
    lines.push(headers.map(escapeCsvCell).join(','));
  }

  if (Array.isArray(rows)) {
    for (const row of rows) {
      lines.push(row.map(escapeCsvCell).join(','));
    }
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

module.exports = {
  sanitizeCsvCell,
  buildCsv
};
