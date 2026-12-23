import { tokenizeMessage } from "./chatUtils";

export default function LinkifiedText({ text }) {
  return tokenizeMessage(text).map((token, index) => {
    if (token.type === "text") return <span key={index}>{token.value}</span>;
    const isEmail = token.type === "email";
    return (
      <a
        key={index}
        href={token.href}
        target={isEmail ? undefined : "_blank"}
        rel={isEmail ? undefined : "noreferrer noopener"}
        className="chat-linkified"
      >
        {token.value}
      </a>
    );
  });
}
