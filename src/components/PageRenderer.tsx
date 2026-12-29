import type { RuntimePage } from '@/lib/runtime-pages';

interface PageRendererProps {
  page: RuntimePage;
}

export default function PageRenderer({ page }: PageRendererProps) {
  return (
    <>
      {page.stylesheets.map((href) => (
        <link key={href} rel="stylesheet" href={href} precedence="default" />
      ))}

      {page.inlineStyles.map((css, idx) => (
        <style key={idx} dangerouslySetInnerHTML={{ __html: css }} />
      ))}

      <div
        id="__page_shell__"
        key={page.route}
        data-route={page.route}
        dangerouslySetInnerHTML={{ __html: page.contentHtml }}
      />
    </>
  );
}
