import { Link } from "react-router-dom";

/**
 * Turns a person's or business's name into a link to their public profile.
 * Pass `profileId` for a person or `businessId` for a business. When neither
 * is known the name is rendered as plain text, so it is safe to use anywhere.
 */
export default function ProfileLink({
  profileId,
  businessId,
  children,
  className = "",
  stopPropagation = true,
  title,
}) {
  const target = businessId
    ? `/businesses/${encodeURIComponent(businessId)}`
    : profileId
      ? `/profiles/${encodeURIComponent(profileId)}`
      : null;

  if (!target) return <>{children}</>;

  return (
    <Link
      to={target}
      title={title || "View public profile"}
      onClick={stopPropagation ? (event) => event.stopPropagation() : undefined}
      className={`font-bold underline-offset-2 hover:text-brand-navy hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand ${className}`}
    >
      {children}
    </Link>
  );
}
