import { useId, useState } from 'react';

export interface FaqItem {
  question: string;
  answer: string;
}

export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number>(0);
  const baseId = useId();

  return (
    <div className="pub-faq">
      {items.map((item, index) => {
        const isOpen = openIndex === index;
        const buttonId = `${baseId}-btn-${index}`;
        const panelId = `${baseId}-panel-${index}`;
        return (
          <div key={item.question} className={`pub-faq__item${isOpen ? ' is-open' : ''}`}>
            <h3 className="pub-faq__heading">
              <button
                id={buttonId}
                type="button"
                className="pub-faq__trigger"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(current => (current === index ? -1 : index))}
              >
                <span>{item.question}</span>
                <span className="pub-faq__icon" aria-hidden="true">
                  <i className={`fa-solid ${isOpen ? 'fa-minus' : 'fa-plus'}`} />
                </span>
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              className="pub-faq__panel"
              hidden={!isOpen}
            >
              <p>{item.answer}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
