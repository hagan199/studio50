import { parseMarks } from '../../utils/richText';

const TAGS = { b: 'strong', i: 'em', u: 'u' };
const show = (parts) => parts.map((part, i) => {
  if (typeof part === 'string') return part;
  const Tag = TAGS[part.tag];
  return <Tag key={i}>{show(part.parts)}</Tag>;
});

/** One line of CMS text with its bold, italic and underlined words. */
export default function InlineText({ text }) {
  return <>{show(parseMarks(text))}</>;
}
