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

      {page.jsonLd?.map((schema, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <div id="__page_shell__" dangerouslySetInnerHTML={{ __html: page.contentHtml }} />
    </>
  );
}
