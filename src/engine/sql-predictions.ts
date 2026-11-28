type SqlContext = {
  table: string
  columns: string[]
  key: string
  values: Record<string, string[]>
}

const starts = ['SELECT', 'UPDATE', 'INSERT', 'DELETE']
const lex = /'(?:''|[^'])*'|[\w$.]+|<=|>=|<>|!=|[^\s]/g
const comparisons = ['=', '<', '>', '<=', '>=', '<>', '!=']

// shortcut: common statement shapes only; use a SQL parser if complex expressions need completion.
export function predictSql(before: string, context?: SqlContext) {
  const columns = context?.columns ?? []
  const tables = context ? [context.table] : []
  const tokens = before.match(lex) ?? []
  function next(parts: string[]): string[] {
    const words = parts.map((part) => part.toUpperCase())
    const last = words.at(-1)
    const previous = words.at(-2)
    const command = words[0]
    const values = (column: string | undefined) => {
      const key = column?.toLowerCase() ?? ''
      return context && Object.hasOwn(context.values, key)
        ? context.values[key]
        : ['NULL']
    }
    if (!last) return starts
    if (last === ';') return []
    if (last === 'SELECT') return ['*', ...columns]
    if (last === 'INSERT') return ['INTO']
    if (last === 'UPDATE' || last === 'FROM' || last === 'INTO') return tables
    if (last === 'DELETE') return ['FROM']
    if (previous === 'UPDATE') return ['SET']
    if (previous === 'INTO') return ['(', 'VALUES']
    if (previous === 'FROM')
      return [
        'WHERE',
        ...(command === 'SELECT' ? ['ORDER BY', 'LIMIT'] : ['RETURNING']),
        ';',
      ]
    if (last === 'VALUES') return ['(']
    if (command === 'INSERT') {
      const valueIndex = words.indexOf('VALUES')
      if (last === ')') return valueIndex < 0 ? ['VALUES'] : ['RETURNING', ';']
      if (last !== 'RETURNING' && !words.includes('RETURNING')) {
        if (last !== '(' && last !== ',') return [',', ')']
        if (valueIndex < 0) return columns
        const columnIndex = words
          .slice(valueIndex)
          .filter((word) => word === ',').length
        const insertedColumns = words
          .slice(3, valueIndex)
          .filter((word) => !['(', ')', ','].includes(word))
        return values(insertedColumns[columnIndex])
      }
    }
    const clause = words.findLast((word) =>
      ['SELECT', 'SET', 'WHERE', 'RETURNING', 'BY'].includes(word),
    )
    if (last === 'SET' || (last === ',' && clause === 'SET'))
      return columns.filter((column) => column !== context?.key)
    if (['WHERE', 'AND', 'OR', 'BY'].includes(last)) return columns
    if (last === 'RETURNING') return ['*', ...columns]
    if (last === 'ORDER') return ['BY']
    if (last === 'LIMIT') return ['1', '10', '100']
    if (comparisons.includes(last)) return values(previous)
    if (last === ',') return columns
    if (clause === 'SELECT' && !words.includes('FROM')) return ['FROM', ',']
    if (clause === 'SET' || clause === 'WHERE') {
      if (
        columns.some((column) => column.toUpperCase() === last) &&
        !comparisons.includes(previous ?? '')
      )
        return clause === 'SET' ? ['='] : ['=', '<', '>']
      return clause === 'SET'
        ? ['WHERE', ',', 'RETURNING', ';']
        : [
            'AND',
            'OR',
            ...(command === 'SELECT' ? ['ORDER BY', 'LIMIT'] : ['RETURNING']),
            ';',
          ]
    }
    return [';']
  }
  const fragment = tokens.at(-1)
  if (fragment && before.endsWith(fragment) && /^[\w$.]+$/.test(fragment)) {
    const matches = next(tokens.slice(0, -1)).filter((token) =>
      token.toUpperCase().startsWith(fragment.toUpperCase()),
    )
    if (
      matches.length &&
      !matches.some((token) => token.toUpperCase() === fragment.toUpperCase())
    )
      return { tokens: matches, replace: fragment.length }
  }
  return { tokens: next(tokens), replace: 0 }
}
