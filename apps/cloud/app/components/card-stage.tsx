'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '../../i18n/navigation';
import { Arrow } from './brand';

type Choice = { id: string; name: string };
function CardStage({
  styles,
  style,
  setStyle,
}: { styles: Choice[]; style: string; setStyle: (id: string) => void }) {
  const t = useTranslations('studio');
  return (
    <figure className="stage">
      <div className="stage-paper">
        <Link href={{ pathname: '/onboarding', query: { style } }} aria-label={t('useStyle')}>
          <img
            className="sample-card"
            width="800"
            height="330"
            src={`/cards/preview/${style}`}
            alt={t('sampleAlt')}
            fetchPriority="high"
          />
        </Link>
      </div>
      <figcaption className="row spread">
        <fieldset className="tabs" aria-label={t('styles')}>
          {styles.map((item) => (
            <button
              type="button"
              className="tab"
              key={item.id}
              aria-pressed={style === item.id}
              onClick={() => setStyle(item.id)}
            >
              {item.name}
            </button>
          ))}
        </fieldset>
        <span className="help">{t('sample')}</span>
      </figcaption>
    </figure>
  );
}

export function HomeIntro({ styles }: { styles: Choice[] }) {
  const t = useTranslations('studio');
  const [style, setStyle] = useState('classic');
  return (
    <section className="hero">
      <div className="intro">
        <p className="eyebrow">{t('category')}</p>
        <h1>
          {t('headline')}
          <br />
          <span>{t('highlight')}</span>
        </h1>
        <p className="lead">{t('description')}</p>
        <div className="row hero-actions">
          <Link className="button primary" href={{ pathname: '/onboarding', query: { style } }}>
            {t('create')} <Arrow />
          </Link>
          <Link className="quiet-link" href={{ pathname: '/u/tianpeng-dev', query: { style } }}>
            {t('liveExample')} <Arrow external />
          </Link>
        </div>
      </div>
      <CardStage styles={styles} style={style} setStyle={setStyle} />
    </section>
  );
}
