import { PageHeader } from '../../components/PageHeader';
import { it } from '../../i18n/it';

/** Come funziona: il metodo in 5 passi e il glossario dei nomi (02-regole-e-calcoli.md § Nomi). */
export function HowItWorksPage() {
  return (
    <>
      <PageHeader full title={it.insights.howTitle} accent={it.insights.howAccent} chip={{ text: it.insights.howRow }} />
      <div className="stack">
        <ol className="card card--notte how">
          {it.insights.howSteps.map(([title, text], i) => (
            <li key={title}>
              <span className="how__n" aria-hidden="true">{i + 1}</span>
              <span><b>{title}</b>{text}</span>
            </li>
          ))}
        </ol>
        <section className="card tight" aria-labelledby="glossary-title">
          <div className="card-head"><h2 id="glossary-title">{it.insights.glossaryTitle}</h2></div>
          <dl className="names">
            {it.insights.glossary.map(([term, text]) => (
              <div key={term}><dt>{term}</dt><dd>{text}</dd></div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
