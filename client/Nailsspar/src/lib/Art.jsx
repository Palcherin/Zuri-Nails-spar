import { useMemo } from 'react';
import { lookSvg } from '../../lib/artSvg';

// Draws one gallery look. The SVG string is generated from our own catalog data, never from user input.
export default function Art({ kind, look, className = '' }) {
  const svg = useMemo(() => lookSvg(kind, look, look.id), [kind, look]);
  return <div className={className} dangerouslySetInnerHTML={{ __html: svg }} />;
}