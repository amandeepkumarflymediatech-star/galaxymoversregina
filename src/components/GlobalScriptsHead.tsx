import { parseHeadSnippet } from '@/lib/global-scripts';

interface GlobalScriptsHeadProps {
  html: string;
}

export default function GlobalScriptsHead({ html }: GlobalScriptsHeadProps) {
  const tags = parseHeadSnippet(html);
  if (tags.length === 0) return null;

  return (
    <>
      {tags.map((item, index) => {
        const key = `head-custom-${index}`;
        const props: Record<string, string | boolean> = {};
        for (const [k, v] of Object.entries(item.attrs)) {
          if (k === 'crossorigin') props.crossOrigin = v === true ? 'anonymous' : String(v);
          else if (k === 'http-equiv') props.httpEquiv = String(v);
          else if (k === 'charset') props.charSet = String(v);
          else props[k] = v;
        }

        if (item.tag === 'meta') {
          return <meta key={key} {...(props as React.MetaHTMLAttributes<HTMLMetaElement>)} />;
        }
        if (item.tag === 'link') {
          return <link key={key} {...(props as React.LinkHTMLAttributes<HTMLLinkElement>)} />;
        }
        if (item.tag === 'style') {
          return (
            <style
              key={key}
              {...(props as React.StyleHTMLAttributes<HTMLStyleElement>)}
              dangerouslySetInnerHTML={{ __html: item.content }}
            />
          );
        }
        if (item.tag === 'noscript') {
          return (
            <noscript
              key={key}
              {...(props as React.HTMLAttributes<HTMLElement>)}
              dangerouslySetInnerHTML={{ __html: item.content }}
            />
          );
        }
        if (item.tag === 'script') {
          if (props.src) {
            return <script key={key} {...(props as React.ScriptHTMLAttributes<HTMLScriptElement>)} />;
          }
          return (
            <script
              key={key}
              {...(props as React.ScriptHTMLAttributes<HTMLScriptElement>)}
              dangerouslySetInnerHTML={{ __html: item.content }}
            />
          );
        }
        return null;
      })}
    </>
  );
}
