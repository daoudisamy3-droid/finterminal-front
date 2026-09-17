import { useEffect, useRef, useState } from 'react';

/**
 * Monte le contenu d'une section à son PREMIER affichage, et jamais avant.
 *
 * C'est le mécanisme qui tient le budget FRED. Les sept groupes de
 * `/macro/us/extended` coûtent 63 appels et 28,7 s d'attente de limiteur à
 * froid (mesuré côté back) contre 20 s de timeout côté front : la page ne peut
 * donc pas les demander au montage. Chaque section reçoit `visible`, le passe
 * en `enabled` à son hook, et la requête part quand le lecteur arrive dessus.
 *
 * UNE FOIS VISIBLE, ON NE REDEVIENT JAMAIS INVISIBLE (`once`). Une section qui
 * se démonterait en sortant de l'écran relancerait sa requête à chaque
 * aller-retour de défilement — c'est le contraire du but.
 *
 * `rootMargin` de 120 px et pas 600 : la marge sert à éviter que le squelette
 * clignote sous le doigt, pas à précharger des sections que personne ne
 * regarde. À 600 px, trois sections partiraient ensemble au premier affichage.
 *
 * Sans `IntersectionObserver` (très vieux navigateur, environnement de test),
 * on rend visible tout de suite : mieux vaut une page qui charge trop que des
 * sections définitivement vides.
 */
export default function LazySection({ id, rootMargin = '120px', children }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible) return undefined;
    const node = ref.current;
    if (!node) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold: 0 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [rootMargin, visible]);

  return (
    <div ref={ref} id={id} style={{ scrollMarginTop: '84px' }}>
      {children(visible)}
    </div>
  );
}
