import { useEffect, useState } from 'react';
import { api, messageOf } from '../api';
import { StartLink } from '../components/StartLink';
import { navigate, postcardsPath } from '../router';
import { Message, Page } from './Page';

/** One address for the example, whichever conversation it is. */
export function ExamplePage() {
  const [problem, setProblem] = useState('');
  useEffect(() => {
    api.example().then(({ id }) => (id ? navigate(postcardsPath(id), true) : setProblem('There is no example to look at right now.')), (e: unknown) => setProblem(messageOf(e)));
  }, []);
  return problem ? <Message title="The example is not here"><p>{problem}</p><StartLink /></Message> : <Page><main /></Page>;
}
