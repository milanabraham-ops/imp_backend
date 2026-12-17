// Minimal CSV parser for the phone sheet upload path, deliberately not a full RFC-4180 parser
// (no new dependency for a small, self-controlled template: header names and cell content are
// simple text, never multi-line quoted fields). Handles quoted cells and escaped quotes ("") since
// spreadsheet exports commonly quote every cell regardless of whether it needs it.
function parseCsvLine(line) {
  const cells = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cur += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      cells.push(cur)
      cur = ''
    } else {
      cur += ch
    }
  }
  cells.push(cur)
  return cells.map((c) => c.trim())
}

function normalizeHeader(h) {
  return (h || '').toString().trim().toLowerCase().replace(/\s+/g, ' ')
}

// Best (longest) matching keyword wins, so a more specific keyword (e.g. "agent name") beats a
// shorter, more generic one if a header happens to contain both. Substring rather than exact
// match on purpose, this is what lets "MAC Address", "Mac", "mac id" etc. all resolve to the
// same field without needing every real-world header spelled out.
function matchHeaderKeyword(normalizedHeader, fieldKeywords) {
  let best = null
  let bestLen = 0
  for (const [field, keywords] of Object.entries(fieldKeywords)) {
    for (const kw of keywords) {
      if (normalizedHeader.includes(kw) && kw.length > bestLen) {
        best = field
        bestLen = kw.length
      }
    }
  }
  return best
}

function countHeaderMatches(headerRow, fieldKeywords) {
  return headerRow.filter((h) => matchHeaderKeyword(normalizeHeader(h), fieldKeywords)).length
}

// Looks at up to `sampleSize` non-empty values in a column and returns the first sniffer (in
// order) whose pattern matches at least half of them. Catches a column no header keyword
// claimed, as long as its actual values look distinctive enough (a MAC address, an email).
// Deliberately only used for patterns unambiguous enough that a wrong guess is unlikely; anything
// looser isn't worth the false hits.
function sniffColumn(values, sniffers, sampleSize = 10) {
  const sample = values.filter((v) => v).slice(0, sampleSize)
  if (sample.length === 0) return null
  for (const { field, test } of sniffers) {
    if (sample.filter(test).length / sample.length >= 0.5) return field
  }
  return null
}

// Maps raw table rows (row[0] = header) into plain objects. Each header is fuzzy-matched against
// fieldKeywords (case/whitespace-insensitive substring match); any column that misses gets one
// more chance via content-sniffing (sniffers) before being dropped. A column nothing claims is
// just ignored, not an error. Tolerant of a sheet carrying columns this feature doesn't care
// about, or naming the ones it does care about differently than expected.
function mapTableRows(rows, fieldKeywords, sniffers = []) {
  if (rows.length < 2) return []
  const [headerRow, ...dataRows] = rows
  const keys = headerRow.map((h) => matchHeaderKeyword(normalizeHeader(h), fieldKeywords))

  const claimed = new Set(keys.filter(Boolean))
  keys.forEach((key, idx) => {
    if (key) return
    const columnValues = dataRows.map((r) => (r[idx] ?? '').toString().trim())
    const sniffed = sniffColumn(columnValues, sniffers)
    if (sniffed && !claimed.has(sniffed)) {
      keys[idx] = sniffed
      claimed.add(sniffed)
    }
  })

  const out = []
  for (const cells of dataRows) {
    const row = {}
    keys.forEach((key, idx) => {
      if (key) row[key] = (cells[idx] ?? '').toString().trim()
    })
    if (Object.values(row).some((v) => v !== '')) out.push(row)
  }
  return out
}

// Scores one table's header row against every candidate spec ({ type, fieldKeywords, sniffers })
// and maps it using whichever scores best (ties go to the first spec listed). This is what lets a
// table be recognized by its actual columns instead of needing an exact tab name or fixed
// position, a sheet can call its tab anything, or stack tables in any order. Returns null
// (table ignored) if nothing matched at all, rather than guessing.
function classifyAndMapTable(rows, specs) {
  if (rows.length < 2) return null
  const scores = specs.map((spec) => countHeaderMatches(rows[0], spec.fieldKeywords))
  const best = Math.max(...scores)
  if (best === 0) return null
  const spec = specs[scores.indexOf(best)]
  return { type: spec.type, rows: mapTableRows(rows, spec.fieldKeywords, spec.sniffers) }
}

// Common truthy spellings a person might type into a "Yes/No" style column, anything else
// (including blank) is false.
function parseCsvBoolean(value) {
  return ['yes', 'true', 'y', '1'].includes((value || '').trim().toLowerCase())
}

// Splits raw CSV text into blocks separated by one or more blank lines, for a template that
// stacks independent tables in one file (e.g. Devices, then Agents), each with its own header
// row, rather than interleaving both sets of columns into a single row. Each returned block still
// has its own header line at the top.
function splitCsvSections(text) {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split(/\n\s*\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

module.exports = { parseCsvLine, parseCsvBoolean, splitCsvSections, classifyAndMapTable }
