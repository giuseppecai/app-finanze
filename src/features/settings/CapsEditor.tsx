import { useState } from 'react';
import { db } from '../../db/database';
import { setEnvelopeCaps, setEnvelopeColor } from '../../db/repositories';
import { envelopeColors } from '../../domain/envelopeColor';
import { symbolFor } from '../../domain/symbols';
import type { Cents, Envelope } from '../../domain/types';
import { it } from '../../i18n/it';
import { EnvelopeEditor } from './EnvelopeEditor';

type Props = {
  envelopes: readonly Envelope[];
  /** stime di adesso: le tiene la pagina, che mostra il totale mentre muovi il cursore */
  caps: Record<string, Cents>;
  onCap: (id: string, cap: Cents) => void;
};

/** Buste nel Benvenuto: le stesse righe di Imposta. Il mese non è ancora aperto: si salva subito, senza barra. */
export function CapsEditor({ envelopes, caps, onCap }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  const colors = envelopeColors(envelopes);
  return (
    <section className="card tight caps" aria-labelledby="caps-title">
      <div className="card-head"><h2 id="caps-title">{it.settings.envelopesTitle}</h2><span>{it.settings.tapHint}</span></div>
      <ul>
        {envelopes.map((e) => (
          <EnvelopeEditor
            key={e.id}
            row={{ id: e.id, name: e.name, cap: caps[e.id] ?? e.cap, saved: e.cap, icon: symbolFor(e) }}
            detail=""
            warn={false}
            color={colors.get(e.id)!}
            open={open === e.id}
            subscriptions={0}
            onToggle={() => setOpen(open === e.id ? null : e.id)}
            onCap={(cap) => { onCap(e.id, cap); void setEnvelopeCaps(db, { [e.id]: cap }); }}
            onIcon={(icon) => void db.envelopes.update(e.id, { icon })}
            onColor={(color) => void setEnvelopeColor(db, e.id, color)}
          />
        ))}
      </ul>
    </section>
  );
}
