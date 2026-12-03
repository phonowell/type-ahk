export function internationalization(): string {
  const locale = new Intl.Locale('zH-hAnt-tw')
  const english = new Intl.Locale('en-US')
  const supported = Intl.Segmenter.supportedLocalesOf([english, 'xx-YY', 'en-US', 'de-DE'])
  let invalid = false
  try { new Intl.Locale('en_US') } catch (error) { invalid = error instanceof RangeError }
  const word = new Intl.Segmenter([english], { granularity: 'word' })
  const grapheme = new Intl.Segmenter(english)
  const segments = word.segment('Hi 👋!')
  let parts = ''
  for (const part of segments) parts += `/${part.segment}:${part.index}:${part.isWordLike}`
  const cluster = grapheme.segment('a\u0301😀')
  const options = word.resolvedOptions()
  return `${new Intl.Locale(locale).toString()}|${locale.language}|${locale.script}|${locale.region}|${locale.baseName}|${supported}|${invalid}|` +
    `${options.granularity}|${parts}|${segments.containing(4)?.segment}|${cluster.containing(1)?.segment}|${cluster.containing(4)}`
}
