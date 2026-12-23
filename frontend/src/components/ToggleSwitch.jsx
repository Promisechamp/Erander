import Toggle from "@/components/Toggle";

/** Kept so existing imports work; renders the shared Toggle. */
export default function ToggleSwitch(props) {
  return <Toggle variant="inline" showState={false} {...props} />;
}
