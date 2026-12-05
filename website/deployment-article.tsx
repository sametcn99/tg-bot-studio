import Markdown from 'react-markdown';

const articles = import.meta.glob<string>('./deployment/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
});

export default function DeploymentArticle({ topic }: { topic: string }) {
  return (
    <div className="step deployment-prose">
      <Markdown
        components={{
          pre: ({ children }) => (
            <pre tabIndex={0} aria-label="Command or configuration example">
              {children}
            </pre>
          ),
        }}
      >
        {articles['./deployment/' + topic + '.md']}
      </Markdown>
    </div>
  );
}
