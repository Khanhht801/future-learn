export function SectionHeading({
  id,
  title,
  description,
  align = 'center',
  light = false,
}: {
  id?: string;
  title: string;
  description?: string;
  align?: 'center' | 'left';
  light?: boolean;
}) {
  return (
    <header className={`pub-section-heading pub-section-heading--${align}${light ? ' is-light' : ''}`}>
      <h2 id={id} className="pub-section-heading__title">{title}</h2>
      {description && <p className="pub-section-heading__description">{description}</p>}
    </header>
  );
}
