import { useEffect, useState } from "react";
import QuickReasons from "@/components/QuickReasons";
import { AlertTriangle, HelpCircle } from "lucide-react";
import Modal from "@/components/Modal";
import { Btn, Field, TextArea, TextInput } from "./ui";

/**
 * Confirmation dialog. Replaces window.confirm so the prompt matches the app.
 *
 *   <ConfirmDialog open={...} tone="danger" title="Delete template?" confirmLabel="Delete"
 *     loading={busy} onConfirm={...} onClose={...}>Optional body</ConfirmDialog>
 */
export function ConfirmDialog({
  open, onClose, onConfirm, title, description, children,
  confirmLabel = "Confirm", cancelLabel = "Cancel", tone = "default", loading = false, icon,
}) {
  const danger = tone === "danger";
  return (
    <Modal
      isOpen={open}
      onClose={() => !loading && onClose?.()}
      dismissible={!loading}
      loading={loading}
      icon={icon || (danger ? AlertTriangle : HelpCircle)}
      tone={danger ? "danger" : "default"}
      title={title}
      description={description}
      size="sm"
      position="bottom"
      resizable={false}
      showEscHint={false}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Btn variant="secondary" disabled={loading} onClick={onClose}>{cancelLabel}</Btn>
          <Btn variant={danger ? "danger" : "primary"} loading={loading} onClick={onConfirm}>{confirmLabel}</Btn>
        </div>
      }
    >
      {children ? <div className="text-sm leading-6 text-content-muted">{children}</div> : null}
    </Modal>
  );
}

/** Single-field prompt dialog. Replaces window.prompt. */
export function PromptDialog({
  open, onClose, onSubmit, title, description, label, placeholder, defaultValue = "",
  confirmLabel = "Save", multiline = false, required = false, loading = false, maxLength, quickReasons,
}) {
  const [value, setValue] = useState(defaultValue);

  useEffect(() => { if (open) setValue(defaultValue); }, [open, defaultValue]);

  const submit = (event) => {
    event.preventDefault();
    if (required && !value.trim()) return;
    onSubmit?.(value.trim());
  };

  return (
    <Modal
      isOpen={open}
      onClose={() => !loading && onClose?.()}
      dismissible={!loading}
      loading={loading}
      title={title}
      description={description}
      size="sm"
      position="center"
      resizable={false}
      showEscHint={false}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label={label} required={required}>
          {multiline
            ? <TextArea rows={3} autoFocus value={value} maxLength={maxLength} placeholder={placeholder} onChange={(event) => setValue(event.target.value)} />
            : <TextInput autoFocus value={value} maxLength={maxLength} placeholder={placeholder} onChange={(event) => setValue(event.target.value)} />}
        </Field>
        {quickReasons ? (
          <QuickReasons
            context={typeof quickReasons === "string" ? quickReasons : undefined}
            reasons={Array.isArray(quickReasons) ? quickReasons : undefined}
            value={value}
            onPick={setValue}
            disabled={loading}
          />
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Btn variant="secondary" disabled={loading} onClick={onClose}>Cancel</Btn>
          <Btn type="submit" loading={loading} disabled={required && !value.trim()}>{confirmLabel}</Btn>
        </div>
      </form>
    </Modal>
  );
}

export default ConfirmDialog; 
