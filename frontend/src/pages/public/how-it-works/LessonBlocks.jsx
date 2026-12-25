import { AlertTriangle, ArrowRight, Info } from "lucide-react";

function Block({ block }) {
  switch (block.type) {
    case "h":
      return <h2>{block.text}</h2>;
    case "p":
      return <p>{block.text}</p>;
    case "list":
      return <ul>{block.items.map((item) => <li key={item}>{item}</li>)}</ul>;
    case "steps":
      return (
        <ol className="hiw-steps">
          {block.items.map(([title, text]) => (
            <li key={title}><h3>{title}</h3><p>{text}</p></li>
          ))}
        </ol>
      );
    case "table":
      return (
        <div className="hiw-table" tabIndex={0}>
          <table>
            <thead><tr>{block.head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr></thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row[0]}>{row.map((cell, i) => (i ? <td key={i}>{cell}</td> : <th key={i} scope="row">{cell}</th>))}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "flow":
      return (
        <ol className="hiw-flow" aria-label="Order of events">
          {block.items.map((item, i) => (
            <li key={item}>
              <span>{item}</span>
              {i < block.items.length - 1 ? <ArrowRight size={14} aria-hidden="true" /> : null}
            </li>
          ))}
        </ol>
      );
    case "note": {
      const Icon = block.tone === "warning" ? AlertTriangle : Info;
      return (
        <div className={`hiw-note hiw-note-${block.tone}`} role="note">
          <Icon size={18} aria-hidden="true" />
          <p>{block.text}</p>
        </div>
      );
    }
    default:
      return null;
  }
}

export default function LessonBlocks({ blocks }) {
  return blocks.map((block, i) => <Block key={i} block={block} />);
}
