import { ArrowRight, BookOpen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { EXAMPLE, NEW, Link } from '../router';

/** The one way to start a conversation. `plain` leaves out the arrow where space is tight. */
export function StartLink({ plain = false }: { plain?: boolean }) {
  return (
    <Link className={plain ? 'btn primary' : 'btn primary go'} href={NEW}>
      Start Conversation{!plain && <i><ArrowRight aria-hidden="true" /></i>}
    </Link>
  );
}

/** The way to the example. It shows nothing while the owner has chosen none. */
export function ExampleLink({ className = 'btn' }: { className?: string }) {
  const [there, setThere] = useState(false);
  useEffect(() => { api.example().then(({ id }) => setThere(!!id), () => {}); }, []);
  return there && <Link className={className} href={EXAMPLE}><BookOpen size={18} aria-hidden="true" /> Try an example</Link>;
}
