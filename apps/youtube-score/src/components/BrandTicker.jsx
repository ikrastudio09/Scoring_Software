import { memo } from 'react';
import { IKRA_CONTACT, IKRA_CREDIT } from '../config/branding.js';

// Copies of the credit per half of the track. One half must be wider than the scorebar (~1766 px)
// so the loop never shows a gap: one item is ~300 px without a contact number, ~520 px with one.
const COPIES = IKRA_CONTACT ? 5 : 8;

function Item() {
  return (
    <span className="tk-item">
      <b>{IKRA_CREDIT}</b>
      {IKRA_CONTACT && (
        <>
          <i className="tk-sep">◆</i>
          <span className="tk-contact">CONTACT: <b>{IKRA_CONTACT}</b></span>
        </>
      )}
      <i className="tk-sep">◆</i>
    </span>
  );
}

/**
 * The iKRA Studio production-credit ticker under the scorebar. Pure CSS animation: the track holds
 * two identical halves and slides by exactly one half (-50%), so the loop is seamless. It takes no
 * props and is memoised, so live score updates never re-render it or restart the animation.
 */
function BrandTicker() {
  const half = Array.from({ length: COPIES }, (_, i) => <Item key={i} />);
  return (
    <div className="ticker" aria-label={IKRA_CONTACT ? `${IKRA_CREDIT}, contact ${IKRA_CONTACT}` : IKRA_CREDIT}>
      <div className="tk-track" aria-hidden="true">
        <div className="tk-half">{half}</div>
        <div className="tk-half">{half}</div>
      </div>
    </div>
  );
}

export default memo(BrandTicker);
