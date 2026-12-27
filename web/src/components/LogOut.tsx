import { api } from '../api';

/** Logs everyone out on this device. The page is loaded again, so nothing private stays in its memory. */
export const LogOut = ({ to }: { to: string }) => <button type="button" className="btn small" onClick={() => void api.logout().then(() => location.assign(to))}>Log out</button>;
