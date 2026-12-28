/** A private link is /join#<secret>, an invitation /start#<code>. Browsers never send what follows the # to a server, so no log on the
 *  way can hold it. Inside the app it is the screen /join/<secret>. Older links had it in the address itself; they still open. */
const SECRET = /^\/(join|start)(?:\/([^/]+))?\/*$/;

export function screenOf(pathname: string, hash: string): string {
  const [, screen, old] = SECRET.exec(pathname) ?? [];
  if (!screen) return pathname;
  const secret = hash.slice(1) || old;
  return secret ? `/${screen}/${secret}` : `/${screen}`;
}

/** What the address bar shows for a screen: never a secret in the part that is sent. */
export function addressOf(screen: string): string {
  const [, name, secret] = SECRET.exec(screen) ?? [];
  return name && secret ? `/${name}#${secret}` : screen;
}
